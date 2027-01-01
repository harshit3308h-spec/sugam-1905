import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import {
  CATEGORY_SLA_DAYS,
  MEDIA_BUCKET,
  checkRateLimit,
  corsHeaders,
  createAdminClient,
  hashClientIp,
  isPlainObject,
  jsonResponse,
  maskMobile,
  sanitizeFilename,
  sanitizeText,
} from "../_shared/security.ts";

const ESCALATION_ORDER = ["L1", "L2", "L3", "L4"];
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const SIGNED_URL_TTL_SEC = 300;
const MAX_JSON_BYTES = 64 * 1024;
const ALLOWED_ACTIONS = new Set(["samples", "verify_certificate", "survey", "track", "reopen"]);
const TICKET_PATTERN = /^UK-1905-\d{4}-V?[0-9A-Z]{4,8}$/;
const CERT_PATTERN = /^UK-CERT-\d{4}-[0-9A-Z]{4,8}$/;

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
        .from(MEDIA_BUCKET)
        .createSignedUrl(row.audio_path, SIGNED_URL_TTL_SEC);
      audioSignedUrl = data?.signedUrl ?? null;
    }
    if (typeof row.photo_path === "string" && row.photo_path) {
      const { data } = await supabaseAdmin.storage
        .from(MEDIA_BUCKET)
        .createSignedUrl(row.photo_path, SIGNED_URL_TTL_SEC);
      photoSignedUrl = data?.signedUrl ?? null;
    }
    if (typeof row.pdf_path === "string" && row.pdf_path) {
      const safePdfName = sanitizeFilename(row.attachment_name, `${String(row.id ?? "document")}.pdf`);
      const { data } = await supabaseAdmin.storage
        .from(MEDIA_BUCKET)
        .createSignedUrl(row.pdf_path, SIGNED_URL_TTL_SEC, { download: safePdfName });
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

  const action = String(payload.action ?? "track");
  if (!ALLOWED_ACTIONS.has(action)) {
    return jsonResponse({ error: "invalid_action" }, 400, origin);
  }
  const ipHash = await hashClientIp(req);

  // 1. Public list of sanitized sample demo complaints ONLY (phones masked server-side)
  if (action === "samples") {
    const rl = await checkRateLimit(supabaseAdmin, `samples:${ipHash}`, 60, 60);
    if (!rl.allowed) {
      return jsonResponse({ error: "rate_limited", retryAfterSec: rl.retryAfterSec }, 429, origin);
    }
    const { data, error } = await supabaseAdmin
      .from("complaints")
      .select("*")
      .eq("is_demo_sample", true)
      .order("filed_at", { ascending: false });
    if (error) {
      return jsonResponse({ error: "query_failed" }, 500, origin);
    }
    const items = await Promise.all((data ?? []).map((r) => sanitizeComplaint(supabaseAdmin, r, false)));
    return jsonResponse({ samples: items }, 200, origin);
  }

  // 2. Database-backed e-Certificate verification (prototype sample certificates table)
  if (action === "verify_certificate") {
    const rl = await checkRateLimit(supabaseAdmin, `cert:${ipHash}`, 30, 60);
    if (!rl.allowed) {
      return jsonResponse({ error: "rate_limited", retryAfterSec: rl.retryAfterSec }, 429, origin);
    }
    const certId = String(payload.certId ?? "").trim().toUpperCase();
    if (!CERT_PATTERN.test(certId)) {
      return jsonResponse({ status: "not_found" }, 404, origin);
    }
    const { data: certRow, error: certErr } = await supabaseAdmin
      .from("certificates")
      .select(
        "id, type, hindi_type, holder_name, father_name, district, tehsil, issue_date, issuing_authority, status, portal, is_demo_sample, hi"
      )
      .eq("id", certId)
      .maybeSingle();
    if (certErr) {
      return jsonResponse({ error: "query_failed" }, 500, origin);
    }
    if (!certRow) {
      return jsonResponse({ status: "not_found" }, 404, origin);
    }
    return jsonResponse(
      {
        status: "ok",
        certificate: {
          id: certRow.id,
          type: certRow.type,
          hindiType: certRow.hindi_type,
          holderName: certRow.holder_name,
          fatherName: certRow.father_name,
          district: certRow.district,
          tehsil: certRow.tehsil,
          issueDate: certRow.issue_date,
          issuingAuthority: certRow.issuing_authority,
          status: certRow.status,
          portal: certRow.portal,
          isDemoSample: Boolean(certRow.is_demo_sample),
          hi: certRow.hi ?? null,
        },
      },
      200,
      origin
    );
  }

  // 3. Rate-limited citizen satisfaction survey submission (last4 required for non-sample tickets)
  if (action === "survey") {
    const rl = await checkRateLimit(supabaseAdmin, `survey:${ipHash}`, 15, 3600);
    if (!rl.allowed) {
      return jsonResponse({ error: "rate_limited", retryAfterSec: rl.retryAfterSec }, 429, origin);
    }
    const rawComplaintId = String(payload.complaintId ?? "PORTAL-GENERAL").trim().toUpperCase();
    const rating = Number(payload.rating);
    const comment = sanitizeText(payload.comment, 2000, true);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return jsonResponse({ error: "invalid_rating" }, 400, origin);
    }
    if (rawComplaintId !== "PORTAL-GENERAL") {
      if (!TICKET_PATTERN.test(rawComplaintId)) {
        return jsonResponse({ error: "invalid_ticket_id" }, 400, origin);
      }
      const attemptKey = `${rawComplaintId}:${ipHash}`;
      const inputLast4 = String(payload.last4 ?? "").replace(/\D/g, "");
      const { data: verifyRows, error: verifyErr } = await supabaseAdmin.rpc(
        "verify_ticket_last4_attempt",
        {
          p_attempt_key: attemptKey,
          p_ticket_id: rawComplaintId,
          p_ip_hash: ipHash,
          p_input_last4: inputLast4,
          p_max_attempts: MAX_FAILED_ATTEMPTS,
          p_lock_minutes: LOCK_MINUTES,
        }
      );
      if (verifyErr || !Array.isArray(verifyRows) || verifyRows.length === 0) {
        return jsonResponse({ error: "query_failed" }, 500, origin);
      }
      const vr = verifyRows[0] as {
        verified?: boolean;
        ticket_found?: boolean;
        locked?: boolean;
        remaining_attempts?: number;
        locked_until?: string | null;
      };
      if (vr.locked) {
        return jsonResponse({ status: "locked", error: "locked", lockedUntil: vr.locked_until }, 429, origin);
      }
      if (!vr.ticket_found) {
        return jsonResponse({ error: "ticket_not_found" }, 404, origin);
      }
      if (!vr.verified) {
        if (inputLast4.length !== 4) {
          return jsonResponse({ status: "verification_required", error: "verification_required" }, 403, origin);
        }
        return jsonResponse(
          { status: "invalid_last4", error: "invalid_last4", remainingAttempts: Number(vr.remaining_attempts ?? 0) },
          403,
          origin
        );
      }
    }
    const { error: surveyErr } = await supabaseAdmin.from("surveys").insert({
      complaint_id: rawComplaintId,
      rating,
      comment,
    });
    if (surveyErr) {
      return jsonResponse({ error: "insert_failed" }, 500, origin);
    }
    return jsonResponse({ ok: true }, 201, origin);
  }

  // 4. Ticket lookup / reopen (IP rate-limited + atomic FOR UPDATE per-(ticket, ip_hash) verification)
  const ipRl = await checkRateLimit(supabaseAdmin, `track-ip:${ipHash}`, 30, 60);
  if (!ipRl.allowed) {
    return jsonResponse({ status: "locked", error: "rate_limited", retryAfterSec: ipRl.retryAfterSec }, 429, origin);
  }

  const rawId = String(payload.ticketId ?? "").trim().toUpperCase();
  if (!TICKET_PATTERN.test(rawId)) {
    return jsonResponse({ status: "not_found" }, 404, origin);
  }

  const attemptKey = `${rawId}:${ipHash}`;
  const inputLast4 = String(payload.last4 ?? "").replace(/\D/g, "");
  const { data: verifyRows, error: verifyErr } = await supabaseAdmin.rpc(
    "verify_ticket_last4_attempt",
    {
      p_attempt_key: attemptKey,
      p_ticket_id: rawId,
      p_ip_hash: ipHash,
      p_input_last4: inputLast4,
      p_max_attempts: MAX_FAILED_ATTEMPTS,
      p_lock_minutes: LOCK_MINUTES,
    }
  );
  if (verifyErr || !Array.isArray(verifyRows) || verifyRows.length === 0) {
    return jsonResponse({ error: "query_failed" }, 500, origin);
  }
  const vr = verifyRows[0] as {
    verified?: boolean;
    is_demo_sample?: boolean;
    ticket_found?: boolean;
    locked?: boolean;
    remaining_attempts?: number;
    locked_until?: string | null;
  };
  if (vr.locked) {
    return jsonResponse({ status: "locked", lockedUntil: vr.locked_until }, 429, origin);
  }
  if (!vr.ticket_found) {
    return jsonResponse({ status: "not_found" }, 404, origin);
  }
  if (!vr.verified) {
    if (inputLast4.length !== 4) {
      return jsonResponse(
        { status: "verification_required", id: rawId, isDemoSample: false },
        200,
        origin
      );
    }
    return jsonResponse(
      { status: "invalid_last4", remainingAttempts: Number(vr.remaining_attempts ?? 0) },
      403,
      origin
    );
  }

  const { data: row, error: fetchErr } = await supabaseAdmin
    .from("complaints")
    .select("*")
    .eq("id", rawId)
    .maybeSingle();

  if (fetchErr) {
    return jsonResponse({ error: "query_failed" }, 500, origin);
  }
  if (!row) {
    return jsonResponse({ status: "not_found" }, 404, origin);
  }

  const isSample = Boolean(row.is_demo_sample);

  // 5. Citizen Re-open & Escalate (requires verified non-sample last4)
  if (action === "reopen") {
    if (isSample) {
      return jsonResponse({ error: "cannot_reopen_sample" }, 400, origin);
    }
    if (Number(row.stage) !== 4) {
      return jsonResponse({ error: "not_resolved" }, 400, origin);
    }
    const cleanReason = sanitizeText(payload.reason, 500, false)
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

    // Optimistic concurrency guard: only update if still in stage 4 (prevents double escalation).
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
      .eq("stage", 4)
      .select("*")
      .maybeSingle();

    if (updateErr) {
      return jsonResponse({ error: "update_failed" }, 500, origin);
    }
    if (!updated) {
      return jsonResponse({ error: "already_reopened" }, 409, origin);
    }
    const complaint = await sanitizeComplaint(supabaseAdmin, updated, true);
    return jsonResponse({ status: "ok", complaint }, 200, origin);
  }

  // 6. Track verified complaint (returns masked phone + 5-min signed media URLs)
  const complaint = await sanitizeComplaint(supabaseAdmin, row, true);
  return jsonResponse({ status: "ok", complaint }, 200, origin);
});
