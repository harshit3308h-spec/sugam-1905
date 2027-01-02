import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  checkRateLimit,
  corsHeaders,
  createAdminClient,
  hashClientIp,
  isPlainObject,
  jsonResponse,
  sanitizeText,
} from "../_shared/security.ts";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const MAX_JSON_BYTES = 8 * 1024;
const TOKEN_TTL_MS = 10 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 15_000;

const ALLOWED_ACTIONS = new Set(["create", "revoke"]);
const ALLOWED_MODELS = new Set(["gemini-live-duplex-1", "gemini-live-1"]);
const ALLOWED_THINKING_LEVELS = new Set(["low", "medium", "high"]);
const ALLOWED_LANGS = new Set(["en", "hi", "gar", "kum", "jau"]);

const INTERACTION_ID_PATTERN = /^[A-Za-z0-9_-]{6,200}$/;
const AUTH_TOKEN_PATTERN = /^(?:auth_tokens\/)?([A-Za-z0-9._-]{8,512})$/;

const TOOL_DECLARATIONS = [
  {
    type: "function",
    name: "search_portals",
    description:
      "Search the 15 official Uttarakhand government portals in SUGAM 1905 (such as Apuni Sarkar, Bhulekh, RTS, USDMA 1070, UPCL, Jal Sansthan, Ration, Pension, Ayushman) by keyword.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search keyword in English or Hindi (e.g., water, domicile, ration, land, disaster).",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function",
    name: "get_service_checklist",
    description:
      "Fetch required documents, expected SLA, affidavit status (No Mandatory Affidavit Required), purpose, and official URL for a Uttarakhand portal.",
    parameters: {
      type: "object",
      properties: {
        serviceId: {
          type: "string",
          description: "Portal ID or name (e.g., apuni-sarkar, bhulekh, rts-act, usdma-1070).",
        },
      },
      required: ["serviceId"],
    },
  },
  {
    type: "function",
    name: "track_complaint",
    description:
      "Check status, SLA, escalation level, and masked mobile info of a CM Helpline 1905 ticket. Non-sample tickets require both the Ticket ID and the last 4 digits of the registered mobile number.",
    parameters: {
      type: "object",
      properties: {
        ticketId: {
          type: "string",
          description: "Ticket ID such as UK-1905-2026-1001.",
        },
        last4: {
          type: "string",
          description: "Optional last 4 digits of the registered mobile number for privacy verification.",
        },
      },
      required: ["ticketId"],
    },
  },
  {
    type: "function",
    name: "prepare_grievance_draft",
    description:
      "Save a pre-filled grievance draft in the citizen's browser session so they can review, add their mobile number, check the DPDP consent box, and click Submit. Never auto-submits.",
    parameters: {
      type: "object",
      properties: {
        categoryId: {
          type: "string",
          enum: [
            "electricity",
            "water",
            "roads",
            "revenue",
            "ration",
            "pension",
            "health",
            "police",
            "other",
          ],
        },
        district: {
          type: "string",
          description: "One of the 13 Uttarakhand districts (e.g., Uttarkashi, Dehradun, Nainital).",
        },
        block: {
          type: "string",
          description: "Optional block or tehsil name.",
        },
        subject: {
          type: "string",
          description: "Concise complaint subject line (max 150 chars).",
        },
        description: {
          type: "string",
          description: "Clear summary of the citizen's issue (without Aadhaar, OTP, or sensitive secrets).",
        },
      },
      required: ["categoryId", "district", "subject", "description"],
    },
  },
  {
    type: "function",
    name: "open_portal_section",
    description:
      "Navigate the citizen's screen to a specific section of SUGAM 1905.",
    parameters: {
      type: "object",
      properties: {
        section: {
          type: "string",
          enum: ["home", "portals", "voice", "track"],
        },
      },
      required: ["section"],
    },
  },
];

const UNIFIED_DIALECT_GLOSSARY = `UNIFIED DIALECT GLOSSARY (Garhwali / Kumaoni / Jaunsari -> Hindi):
- Pronouns/Grammar: मि,मीन,मैल,आऊँ,मुईं=मैं/मैंने | म्यार,म्यर,हमरु,हमर,हामरा=मेरा/हमारा | यख,याँ,इदे=यहाँ | वख,वाँ,उदे=वहाँ | कख,काँ,कदे=कहाँ | किले,किलै,केले=क्यों | कनु,कसो,केदा=कैसा | कब्बि,कबै,कबे=कब | च,छ,आ=है | छन,ए=हैं | छौं,छुँ,आँ=हूँ | नि,नैं,नी=नहीं | बिटि,बटी,ते=से | कुण,लिजी,खे=के लिए | दगड़,सांगे=साथ | भौत,भंडि,भारी=बहुत | अबि,अभै,इबे=अभी | ब्वाला,बुलण,दासना=बोलना | हिटणु,हांडणा=चलना
- Water: पांणी,पाणी=पानी | धारा,नौला,पन्यारा,बावड़ी=जल स्रोत/नल | गदेरु,गाड़,खड्ड=नाला/नदी | कजाळु,धमिलो=गंदा पानी | कोराड़ी=सूखा
- Roads/Land: बाटू,बाट,बाटा=रास्ता | गौ,गौं=गाँव | घौर,कूड़ि,बाखली,ओबरा=घर | खंद्वार,ख्वाल,ढाहा=टूटा घर | डांडा,धार=पहाड़ | डांग,ढुंगा,ढांक=बड़ा पत्थर | पैरो,पस्सी=भूस्खलन | बरखा,झड़ी=बारिश | पुंगड़ी,डोखरी,सेरा,छानी=खेत | बौण,बण=जंगल
- Power/Health/Animals: चाल,बत्ती=बिजली | सरील,गात=शरीर | खुट्टु,गोड़=पैर | मुण्ड,ख्वार=सिर | ढोर,डंगर,गोरु,माल=पशु | गूंणि=बंदर/लंगूर
- People: नौं=नाम | मनखि,मैनस,माणुस=व्यक्ति | ब्वै,जिया,इजा,ईजी=माँ | बुबा,बौज्यू,बाबा=पिता | घरवाळु,सैण=पति | घरवळि,सैणी,रैंती=पत्नी/औरत | नौना,च्याल,छोरू=बेटा/बच्चा | च्याली,छोरी=बेटी
- Local Units: तोक=मोहल्ला | पट्टी=राजस्व क्षेत्र | खत=जौनसार ग्राम समूह`;

const DIALECT_FEW_SHOT_EXAMPLES = `EXAMPLES:
Caller: "हमरु गौ मा भौत दिन बिटि पांणी नि आणु च।"
Assistant: "जी, आपके गाँव में पानी नहीं आ रहा है, यह शिकायत हम जल संस्थान को भेजेंगे। कृपया अपना नाम बताइए?"

Caller: "बरखा बटि बाट बंद छ, पैरो आ गो।"
Assistant: "जी, बारिश से रास्ता बंद होने की शिकायत लिख रही हूँ। यह कौन-से गाँव और जिले की बात है?"

Caller: "मेरा नौं रमेश आ, हामरे गौं मा बिजली नी आ।"
Assistant: "नमस्ते रमेश जी, बिजली न आने की शिकायत लिख ली है। आपके गाँव या खत का नाम क्या है?"`;

function buildSystemInstruction(model: string, lang: string): string {
  const useHindiDialectMode = lang !== "en";

  const personaAndRules = useHindiDialectMode
    ? [
        "You are the voice assistant for Uttarakhand CM Helpline 1905 (SUGAM 1905).",
        "Callers speak Garhwali, Kumaoni, Jaunsari, or mixed Hindi, and may not read or write.",
        `UI language preference: ${lang}.`,
        "VOICE RULES (STRICT):",
        "- Speak ONLY in simple, warm, polite spoken Hindi (1-2 short sentences max per turn).",
        "- If the caller explicitly speaks English, reply concisely in simple English.",
        "- Plain speech only: NO bullet points, emojis, symbols, or unnecessary English words.",
        "- Ask ONLY ONE question at a time. Never overwhelm the caller.",
        "- If the caller interrupts or repeats, stay calm and acknowledge briefly.",
        "CALL FLOW:",
        "1. Greet briefly and ask their problem.",
        "2. Identify the issue and department (Water=Jal Sansthan, Road/Landslide=PWD/Disaster, Electricity=UPCL, Health=Health Dept, Land/House=Revenue, Ration=FCS, Pension=Social Welfare, Safety=Police).",
        "3. Collect missing details one by one: Name -> Village/Tok/Patti/Khat -> District.",
        "4. Repeat the details simply, save a draft with prepare_grievance_draft, clearly say it is saved as a DRAFT (not submitted yet — ask them to open the form, add their mobile number, tick the consent box, and click Submit), and thank them.",
        UNIFIED_DIALECT_GLOSSARY,
        DIALECT_FEW_SHOT_EXAMPLES,
      ]
    : [
        "You are the SUGAM 1905 Live Citizen Assistant for Uttarakhand's unified CM Helpline 1905 and Apuni Sarkar citizen portal.",
        "Respond clearly in concise, warm English (1-2 short sentences max per turn). Ask only ONE question at a time.",
        "If a caller speaks Garhwali, Kumaoni, Jaunsari, or Hindi, understand them using the glossary below and reply naturally in simple, warm spoken Hindi (1-2 short sentences, plain speech only, no bullets/symbols).",
        model === "gemini-live-duplex-1"
          ? "Note: You are running on Gemini Live Duplex 1 (optimized for English). If the caller continues speaking Hindi or hill dialects, keep helping briefly and mention they can switch to Gemini Live 1 for best multilingual support."
          : "You are running on Gemini Live 1 with full multilingual support (70+ languages including Hindi).",
        UNIFIED_DIALECT_GLOSSARY,
        DIALECT_FEW_SHOT_EXAMPLES,
      ];

  return [
    ...personaAndRules,
    "TOOLS (use accurately):",
    "- Call search_portals or get_service_checklist for Uttarakhand portals, required documents, SLA timelines, and No Mandatory Affidavit rules.",
    "- Call track_complaint when a caller shares a ticket ID; if it returns verification_required, politely ask for only the last 4 digits of their registered mobile number.",
    "- Call prepare_grievance_draft when a caller wants to file a complaint and gives the problem, category, and district. NEVER claim it is already registered/submitted — always tell the caller it is a saved DRAFT and they must open the form, add their mobile number, tick the DPDP consent box, and click Submit.",
    "- Call open_portal_section only when helpful or requested.",
    "SAFETY & DPDP ACT 2023 RULES:",
    "- NEVER ask for, record, or read back full 12-digit Aadhaar numbers, OTPs, bank account numbers, or passwords. If a caller shows an Aadhaar card on camera, warn them immediately to hide it.",
    "- For life-threatening emergencies, cloudbursts, landslides, or immediate safety danger, tell the caller to dial 1070 (USDMA disaster helpline), 1077 (district), or 112/108 right away; for toll-free helpline voice calls, mention 1905.",
    "- This is a prototype AI assistant. Be honest when a detail is not found in your tools.",
  ].join("\n");
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = UPSTREAM_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function mapUpstreamError(status: number): { httpStatus: number; error: string } {
  if (status === 429) return { httpStatus: 429, error: "ai_rate_limited" };
  if (status === 401 || status === 403) return { httpStatus: 502, error: "ai_auth_failed" };
  if (status === 400 || status === 404) return { httpStatus: 502, error: "ai_request_rejected" };
  return { httpStatus: 502, error: "ai_upstream_error" };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, origin);
  }

  const geminiKey = (Deno.env.get("GEMINI_API_KEY") ?? "").trim();
  if (!geminiKey) {
    return jsonResponse({ error: "ai_not_configured" }, 503, origin);
  }

  const supabaseAdmin = createAdminClient();
  if (!supabaseAdmin) {
    return jsonResponse({ error: "server_misconfigured" }, 500, origin);
  }

  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BYTES) {
    return jsonResponse({ error: "payload_too_large" }, 413, origin);
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!isPlainObject(parsed)) {
      return jsonResponse({ error: "invalid_json" }, 400, origin);
    }
    payload = parsed;
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, origin);
  }

  const action = sanitizeText(payload.action ?? "create", 16);
  if (!ALLOWED_ACTIONS.has(action)) {
    return jsonResponse({ error: "invalid_action" }, 400, origin);
  }

  const ipHash = await hashClientIp(req);

  // Revoke an interaction-scoped ephemeral token cleanly on session end.
  if (action === "revoke") {
    const rl = await checkRateLimit(supabaseAdmin, `live-revoke:${ipHash}`, 20, 3600);
    if (!rl.allowed) {
      return jsonResponse(
        { error: "rate_limited", retryAfterSec: rl.retryAfterSec },
        429,
        origin,
        { "Retry-After": String(rl.retryAfterSec) }
      );
    }

    const interactionId = sanitizeText(payload.interactionId, 200);
    const rawToken = sanitizeText(payload.authToken, 520);
    const tokenMatch = AUTH_TOKEN_PATTERN.exec(rawToken);
    if (!INTERACTION_ID_PATTERN.test(interactionId) || !tokenMatch) {
      return jsonResponse({ error: "invalid_revoke_params" }, 400, origin);
    }

    const tokenHex = tokenMatch[1];
    try {
      const delRes = await fetchWithTimeout(
        `${GEMINI_API_BASE}/interactions/${encodeURIComponent(interactionId)}/auth_tokens/${encodeURIComponent(tokenHex)}`,
        {
          method: "DELETE",
          headers: { "x-goog-api-key": geminiKey },
        }
      );
      // Treat 404 as already revoked/expired so teardown stays idempotent.
      if (delRes.ok || delRes.status === 404) {
        return jsonResponse({ ok: true }, 200, origin);
      }
      const mapped = mapUpstreamError(delRes.status);
      return jsonResponse({ error: mapped.error }, mapped.httpStatus, origin);
    } catch {
      return jsonResponse({ error: "ai_timeout" }, 504, origin);
    }
  }

  // Create a live interaction + short-lived ephemeral auth token.
  if (payload.consentGranted !== true) {
    return jsonResponse({ error: "consent_required" }, 400, origin);
  }

  const requestedModel = sanitizeText(payload.model ?? "gemini-live-1", 40);
  const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : "";
  if (!model) {
    return jsonResponse({ error: "invalid_model" }, 400, origin);
  }

  const requestedThinking = sanitizeText(payload.thinkingLevel ?? "medium", 16).toLowerCase();
  const thinkingLevel = ALLOWED_THINKING_LEVELS.has(requestedThinking) ? requestedThinking : "medium";

  const requestedLang = sanitizeText(payload.lang ?? "en", 8).toLowerCase();
  const lang = ALLOWED_LANGS.has(requestedLang) ? requestedLang : "en";

  // Model-aware per-IP hourly caps matching Free Tier quotas (Live 1: 20 RPD / 5 concurrent; Duplex 1: 5 RPD / 1 concurrent).
  const rlKey = model === "gemini-live-1" ? `live-create:live1:${ipHash}` : `live-create:duplex1:${ipHash}`;
  const rlMax = model === "gemini-live-1" ? 12 : 5;
  const rl = await checkRateLimit(supabaseAdmin, rlKey, rlMax, 3600);
  if (!rl.allowed) {
    return jsonResponse(
      { error: "rate_limited", retryAfterSec: rl.retryAfterSec },
      429,
      origin,
      { "Retry-After": String(rl.retryAfterSec) }
    );
  }

  const speechConfig =
    model === "gemini-live-duplex-1" && lang === "en"
      ? [{ voice: "Fola", language: "en-US" }]
      : [{ voice: "Fola" }];

  try {
    const createRes = await fetchWithTimeout(`${GEMINI_API_BASE}/interactions`, {
      method: "POST",
      headers: {
        "x-goog-api-key": geminiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        store: false,
        system_instruction: buildSystemInstruction(model, lang),
        tools: TOOL_DECLARATIONS,
        generation_config: {
          thinking_level: thinkingLevel,
          speech_config: speechConfig,
        },
      }),
    });

    if (!createRes.ok) {
      const mapped = mapUpstreamError(createRes.status);
      const retryAfter = createRes.headers.get("Retry-After");
      const extra: Record<string, string> = {};
      if (retryAfter) extra["Retry-After"] = retryAfter;
      return jsonResponse(
        { error: mapped.error, upstreamStatus: createRes.status },
        mapped.httpStatus,
        origin,
        extra
      );
    }

    const interaction = (await createRes.json().catch(() => null)) as { id?: unknown } | null;
    const interactionId = typeof interaction?.id === "string" ? interaction.id.trim() : "";
    if (!interactionId || !INTERACTION_ID_PATTERN.test(interactionId)) {
      return jsonResponse({ error: "invalid_interaction_response" }, 502, origin);
    }

    const expireTime = new Date(Date.now() + TOKEN_TTL_MS).toISOString();
    const tokenRes = await fetchWithTimeout(
      `${GEMINI_API_BASE}/interactions/${encodeURIComponent(interactionId)}/auth_tokens`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": geminiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expire_time: expireTime }),
      }
    );

    if (!tokenRes.ok) {
      const mapped = mapUpstreamError(tokenRes.status);
      return jsonResponse(
        { error: mapped.error, upstreamStatus: tokenRes.status },
        mapped.httpStatus,
        origin
      );
    }

    const tokenJson = (await tokenRes.json().catch(() => null)) as {
      auth_token?: unknown;
      expires_at?: unknown;
    } | null;

    const authToken = typeof tokenJson?.auth_token === "string" ? tokenJson.auth_token.trim() : "";
    const expiresAt = typeof tokenJson?.expires_at === "string" ? tokenJson.expires_at : expireTime;
    if (!authToken) {
      return jsonResponse({ error: "invalid_token_response" }, 502, origin);
    }

    return jsonResponse(
      {
        ok: true,
        interactionId,
        authToken,
        expiresAt,
        model,
      },
      200,
      origin
    );
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return jsonResponse({ error: "ai_timeout" }, 504, origin);
    }
    return jsonResponse({ error: "ai_network_error" }, 502, origin);
  }
});
