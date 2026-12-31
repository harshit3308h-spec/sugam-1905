import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://harshit3308h-spec.github.io",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:4173",
]);

const CATEGORY_SLA_DAYS: Record<string, number> = {
  electricity: 2,
  water: 2,
  roads: 7,
  revenue: 15,
  ration: 7,
  pension: 15,
  health: 3,
  police: 3,
  other: 7,
};

const ESCALATION_ORDER = ["L1", "L2", "L3", "L4"];
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const SIGNED_URL_TTL_SEC = 300;
const TICKET_PATTERN = /^UK-1905-\d{4}-V?[0-9A-Z]{4,8}$/;

function corsHeaders(origin: string | null) {
  const allowOrigin = origin && ALLOWED_ORIGINS.has(origin)
    ? origin
    : "https://harshit3308h-spec.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResponse(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json",
    },
  });
}

function maskMobile(raw = "") {
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length < 4) return "+91 ••••• ••••";
  return `+91 ••••• •${digits.slice(-4)}`;
}

function nextEscalationLevel(current = "L1") {
  const idx = ESCALATION_ORDER.indexOf(current);
  if (idx === -1) return "L2";
  return ESCALATION_ORDER[Math.min(ESCALATION_ORDER.length - 1, idx + 1)];
}

async function sanitizeComplaint(
  supabaseAdmin: ReturnType<typeof createClient>,
  row: Record<string, unknown>,
  includeSignedUrls: boolean
) {
  let audioSignedUrl: string | null = null;
  let photoSignedUrl: string | null = null;
  let pdfSignedUrl: string | null = null;

  if (includeSignedUrls) {
    if (typeof row.audio_path === "string" && row.audio_path) {
      const { data } = await supabaseAdmin.storage
        .from("complaint-media")
        .createSignedUrl(row.audio_path, SIGNED_URL_TTL_SEC);
      audioSignedUrl = data?.signedUrl ?? null;
    }
    if (typeof row.photo_path === "string" && row.photo_path) {
      const { data } = await supabaseAdmin.storage
        .from("complaint-media")
        .createSignedUrl(row.photo_path, SIGNED_URL_TTL_SEC);
      photoSignedUrl = data?.signedUrl ?? null;
    }
    if (typeof row.pdf_path === "string" && row.pdf_path) {
      const { data } = await supabaseAdmin.storage
        .from("complaint-media")
        .createSignedUrl(row.pdf_path, SIGNED_URL_TTL_SEC);
      pdfSignedUrl = data?.signedUrl ?? null;
    }
  }

  return {
    id: row.id,
    source: row.source,
    isDemoSample: Boolean(row.is_demo_sample),
    district: row.district,
    block: row.block ?? "",
    pincode: row.pincode ?? "",
    categoryId: row.category_id,
    category: row.category,
    department: row.department,
    maskedMobile: maskMobile(String(row.mobile ?? "")),
    subject: row.subject,
    description: row.description,
    voiceLang: row.voice_lang ?? null,
    callbackStatus: row.callback_status ?? null,
    urgency: row.urgency ?? "one",
    stage: Number(row.stage ?? 1),
    escalationLevel: row.escalation_level ?? "L1",
    reopened: Boolean(row.reopened),
    slaDueAt: row.sla_due_at ?? null,
    filedDate: row.filed_date,
    filedAt: row.filed_at,
    officerNote: row.officer_note ?? "",
    attachmentName: row.attachment_name ?? null,
    audioDurationSec: row.audio_duration_sec ?? 0,
    audioMimeType: row.audio_mime_type ?? null,
    audioSignedUrl,
    photoSizeBytes: row.photo_size_bytes ?? 0,
    photoSignedUrl,
    pdfSizeBytes: row.pdf_size_bytes ?? 0,
    pdfSignedUrl,
    demoAudioVariant: row.demo_audio_variant ?? null,
    location:
      typeof row.location_lat === "number" && typeof row.location_lng === "number"
        ? {
            lat: row.location_lat,
            lng: row.location_lng,
            accuracyM: row.location_accuracy_m ?? 0,
            capturedAt: row.location_captured_at ?? null,
          }
        : null,
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    hi: row.hi ?? null,
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "server_misconfigured" }, 500, origin);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, origin);
  }

  const action = String(payload.action ?? "track");

  if (action === "samples") {
    const { data, error } = await supabaseAdmin
      .from("complaints")
      .select("*")
      .eq("is_demo_sample", true)
      .order("filed_at", { ascending: false });
    if (error) return jsonResponse({ error: "query_failed" }, 500, origin);
    const items = await Promise.all((data ?? []).map((r) => sanitizeComplaint(supabaseAdmin, r, false)));
    return jsonResponse({ samples: items }, 200, origin);
  }

  const rawId = String(payload.ticketId ?? "").trim().toUpperCase();
  if (!TICKET_PATTERN.test(rawId)) {
    return jsonResponse({ status: "not_found" }, 404, origin);
  }

  const { data: attemptRow } = await supabaseAdmin
    .from("track_attempts")
    .select("failed_count, locked_until")
    .eq("ticket_id", rawId)
    .maybeSingle();

  if (attemptRow?.locked_until && new Date(attemptRow.locked_until).getTime() > Date.now()) {
    return jsonResponse({ status: "locked", lockedUntil: attemptRow.locked_until }, 429, origin);
  }

  const { data: row, error: fetchErr } = await supabaseAdmin
    .from("complaints")
    .select("*")
    .eq("id", rawId)
    .maybeSingle();

  if (fetchErr) return jsonResponse({ error: "query_failed" }, 500, origin);
  if (!row) return jsonResponse({ status: "not_found" }, 404, origin);

  const isSample = Boolean(row.is_demo_sample);
  const inputLast4 = String(payload.last4 ?? "").replace(/\D/g, "");
  const realLast4 = String(row.mobile ?? "").replace(/\D/g, "").slice(-4);

  if (!isSample) {
    if (inputLast4.length !== 4) {
      return jsonResponse(
        { status: "verification_required", id: row.id, isDemoSample: false },
        200,
        origin
      );
    }
    if (inputLast4 !== realLast4) {
      const nextCount = (attemptRow?.failed_count ?? 0) + 1;
      const lockUntil =
        nextCount >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
          : null;
      await supabaseAdmin.from("track_attempts").upsert({
        ticket_id: rawId,
        failed_count: nextCount >= MAX_FAILED_ATTEMPTS ? 0 : nextCount,
        locked_until: lockUntil,
        updated_at: new Date().toISOString(),
      });
      if (lockUntil) {
        return jsonResponse({ status: "locked", lockedUntil: lockUntil }, 429, origin);
      }
      return jsonResponse(
        { status: "invalid_last4", remainingAttempts: MAX_FAILED_ATTEMPTS - nextCount },
        403,
        origin
      );
    }

    if (attemptRow) {
      await supabaseAdmin.from("track_attempts").delete().eq("ticket_id", rawId);
    }
  }

  if (action === "reopen") {
    if (isSample) return jsonResponse({ error: "cannot_reopen_sample" }, 400, origin);
    if (Number(row.stage) !== 4) return jsonResponse({ error: "not_resolved" }, 400, origin);

    const cleanReason = String(payload.reason ?? "").trim().slice(0, 500)
      || "Citizen requested re-open and review.";
    const nextLevel = nextEscalationLevel(String(row.escalation_level ?? "L1"));
    const now = new Date();
    const slaDays = CATEGORY_SLA_DAYS[String(row.category_id ?? "other")] ?? 7;
    const nextDue = new Date(now.getTime() + slaDays * 24 * 60 * 60 * 1000).toISOString();
    const noteEn = `Re-opened & escalated to ${nextLevel}: ${cleanReason}`;
    const noteHi = `पुनः खोली गई एवं ${nextLevel} पर अग्रेषित: ${cleanReason}`;
    const existingHistory = Array.isArray(row.status_history) ? row.status_history : [];
    const nextHistory = [
      ...existingHistory,
      {
        stage: 2,
        status: `Re-opened (${nextLevel})`,
        statusHi: `पुनः खोली गई (${nextLevel})`,
        note: noteEn,
        noteHi,
        timestamp: now.toISOString(),
        actor: "Citizen Escalation",
      },
    ];
    const nextHi = row.hi && typeof row.hi === "object"
      ? { ...(row.hi as Record<string, unknown>), officerNote: noteHi }
      : { subject: row.subject, description: row.description, filedDate: row.filed_date, officerNote: noteHi };

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("complaints")
      .update({
        stage: 2,
        reopened: true,
        escalation_level: nextLevel,
        callback_status: row.source === "voice" ? "pending_morning_call" : row.callback_status,
        sla_due_at: nextDue,
        officer_note: noteEn,
        hi: nextHi,
        status_history: nextHistory,
      })
      .eq("id", rawId)
      .select("*")
      .single();

    if (updateErr || !updated) return jsonResponse({ error: "update_failed" }, 500, origin);
    const complaint = await sanitizeComplaint(supabaseAdmin, updated, true);
    return jsonResponse({ status: "ok", complaint }, 200, origin);
  }

  const complaint = await sanitizeComplaint(supabaseAdmin, row, true);
  return jsonResponse({ status: "ok", complaint }, 200, origin);
});
