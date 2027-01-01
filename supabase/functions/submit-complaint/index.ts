import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  ALLOWED_MEDIA_MIMES,
  CATEGORY_META,
  CATEGORY_SLA_DAYS,
  DISTRICT_HINDI,
  MAX_UPLOAD_BYTES,
  MEDIA_BUCKET,
  VALID_DISTRICTS,
  VALID_URGENCIES,
  VALID_VOICE_LANGS,
  checkRateLimit,
  corsHeaders,
  createAdminClient,
  extFromMime,
  generateTicketId,
  hashClientIp,
  isPlainObject,
  jsonResponse,
  maskMobile,
  matchesMagicBytes,
  normalizeMime,
  sanitizeFilename,
  sanitizeText,
} from "../_shared/security.ts";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_PATTERN = /^[6-9]\d{9}$/;
const PINCODE_PATTERN = /^[1-9]\d{5}$/;
const MAX_MULTIPART_BYTES = 16 * 1024 * 1024;
const MAX_JSON_BYTES = 64 * 1024;
const ALLOWED_CONSENT_VERSIONS = new Set(["dpdp-v1"]);

interface UploadSpec {
  kind: "audio" | "photo" | "doc";
  file: File;
  bytes: Uint8Array;
  mime: string;
  fallbackExt: string;
}

function cleanText(raw: unknown, maxLen: number, allowNewlines = false): string {
  return sanitizeText(raw, maxLen, allowNewlines);
}

function formatDateEn(d: Date): string {
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatDateHi(d: Date): string {
  return d.toLocaleDateString("hi-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

async function validateUploadedFile(
  file: File,
  kind: "audio" | "photo" | "doc",
  claimedMimeHint?: string
): Promise<{ ok: true; spec: UploadSpec } | { ok: false; error: string }> {
  if (file.size === 0) {
    return { ok: false, error: `${kind}_empty` };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: `${kind}_too_large` };
  }
  const mime = normalizeMime(claimedMimeHint || file.type);
  const allowedByKind: Record<string, Set<string>> = {
    audio: new Set(["audio/webm", "audio/mp4", "audio/ogg", "audio/wav"]),
    photo: new Set(["image/jpeg", "image/png", "image/webp"]),
    doc: new Set(["application/pdf"]),
  };
  if (!ALLOWED_MEDIA_MIMES.has(mime) || !allowedByKind[kind].has(mime)) {
    return { ok: false, error: `${kind}_invalid_type` };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesMagicBytes(bytes, mime)) {
    return { ok: false, error: `${kind}_invalid_signature` };
  }
  const fallbackExt = kind === "audio" ? "webm" : kind === "photo" ? "jpg" : "pdf";
  return { ok: true, spec: { kind, file, bytes, mime, fallbackExt } };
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

  const ipHash = await hashClientIp(req);
  const rl = await checkRateLimit(supabaseAdmin, `submit:${ipHash}`, 15, 3600);
  if (!rl.allowed) {
    return jsonResponse(
      { error: "rate_limited", retryAfterSec: rl.retryAfterSec },
      429,
      origin,
      { "Retry-After": String(rl.retryAfterSec) }
    );
  }

  let metadata: Record<string, unknown> = {};
  let audioFile: File | null = null;
  let photoFile: File | null = null;
  let pdfFile: File | null = null;

  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (contentType.includes("multipart/form-data")) {
    if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BYTES) {
      return jsonResponse({ error: "payload_too_large" }, 413, origin);
    }
    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return jsonResponse({ error: "invalid_multipart" }, 400, origin);
    }
    const rawMeta = formData.get("metadata");
    if (typeof rawMeta !== "string") {
      return jsonResponse({ error: "missing_metadata" }, 400, origin);
    }
    try {
      const parsedMeta = JSON.parse(rawMeta);
      if (!isPlainObject(parsedMeta)) {
        return jsonResponse({ error: "invalid_metadata_json" }, 400, origin);
      }
      metadata = parsedMeta;
    } catch {
      return jsonResponse({ error: "invalid_metadata_json" }, 400, origin);
    }
    const a = formData.get("audio");
    const p = formData.get("photo");
    const d = formData.get("pdf");
    if (a instanceof File && a.size > 0) audioFile = a;
    if (p instanceof File && p.size > 0) photoFile = p;
    if (d instanceof File && d.size > 0) pdfFile = d;
  } else {
    if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BYTES) {
      return jsonResponse({ error: "payload_too_large" }, 413, origin);
    }
    try {
      const parsedJson = await req.json();
      if (!isPlainObject(parsedJson)) {
        return jsonResponse({ error: "invalid_json" }, 400, origin);
      }
      metadata = parsedJson;
    } catch {
      return jsonResponse({ error: "invalid_json" }, 400, origin);
    }
  }

  // DPDP affirmative consent check
  if (metadata.consentGranted !== true) {
    return jsonResponse({ error: "consent_required" }, 400, origin);
  }

  const source = metadata.source === "voice" ? "voice" : "web";
  const categoryId = cleanText(metadata.categoryId, 32);
  const catMeta = CATEGORY_META[categoryId];
  if (!catMeta) {
    return jsonResponse({ error: "invalid_category" }, 400, origin);
  }

  const district = cleanText(metadata.district, 60);
  if (source === "voice") {
    if (district !== "Confirm on Call" && !VALID_DISTRICTS.has(district)) {
      return jsonResponse({ error: "invalid_district" }, 400, origin);
    }
  } else if (!VALID_DISTRICTS.has(district)) {
    return jsonResponse({ error: "invalid_district" }, 400, origin);
  }

  const mobile = String(metadata.mobile ?? "").replace(/\D/g, "");
  if (!MOBILE_PATTERN.test(mobile)) {
    return jsonResponse({ error: "invalid_mobile" }, 400, origin);
  }

  const pincode = String(metadata.pincode ?? "").trim();
  if (pincode && !PINCODE_PATTERN.test(pincode)) {
    return jsonResponse({ error: "invalid_pincode" }, 400, origin);
  }

  const email = cleanText(metadata.email, 254);
  if (email && !EMAIL_PATTERN.test(email)) {
    return jsonResponse({ error: "invalid_email" }, 400, origin);
  }

  const block = cleanText(metadata.block, 80);
  const citizenName = cleanText(metadata.citizenName, 120) || "Citizen";
  const address = cleanText(metadata.address, 400) || (source === "voice" ? "To be confirmed during morning callback" : "");
  const subject = cleanText(metadata.subject, 200);
  const description = cleanText(metadata.description, 4000, true);

  if (!address || !subject || !description) {
    return jsonResponse({ error: "missing_required_fields" }, 400, origin);
  }

  const rawVoiceLang = metadata.voiceLang ? cleanText(metadata.voiceLang, 8) : null;
  if (rawVoiceLang && !VALID_VOICE_LANGS.has(rawVoiceLang)) {
    return jsonResponse({ error: "invalid_voice_lang" }, 400, origin);
  }
  const voiceLang = source === "voice" ? (rawVoiceLang ?? "hi") : null;

  const rawUrgency = cleanText(metadata.urgency, 16) || "one";
  const urgency = VALID_URGENCIES.has(rawUrgency) ? rawUrgency : "one";

  const rawAudioDuration = Number(metadata.audioDurationSec ?? 0);
  const audioDurationSec =
    source === "voice" && Number.isFinite(rawAudioDuration)
      ? Math.max(0, Math.min(120, Math.round(rawAudioDuration)))
      : null;

  // Validate optional GPS pin bounds
  let locationLat: number | null = null;
  let locationLng: number | null = null;
  let locationAccuracyM: number | null = null;
  let locationCapturedAt: string | null = null;
  if (metadata.location && typeof metadata.location === "object") {
    const loc = metadata.location as Record<string, unknown>;
    const lat = Number(loc.lat);
    const lng = Number(loc.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return jsonResponse({ error: "invalid_location" }, 400, origin);
    }
    locationLat = Number(lat.toFixed(6));
    locationLng = Number(lng.toFixed(6));
    const acc = Number(loc.accuracyM ?? 0);
    locationAccuracyM = Number.isFinite(acc) ? Math.max(0, Math.min(100000, Math.round(acc))) : 0;
    if (typeof loc.capturedAt === "string" && loc.capturedAt.trim()) {
      const parsedMs = Date.parse(loc.capturedAt);
      if (!Number.isFinite(parsedMs)) {
        return jsonResponse({ error: "invalid_location" }, 400, origin);
      }
      locationCapturedAt = new Date(parsedMs).toISOString();
    } else {
      locationCapturedAt = new Date().toISOString();
    }
  }

  // Validate uploaded files (MIME + binary magic bytes + 5MB limit) BEFORE writing anything
  const uploads: UploadSpec[] = [];
  if (audioFile) {
    const check = await validateUploadedFile(
      audioFile,
      "audio",
      typeof metadata.audioMimeType === "string" ? metadata.audioMimeType : undefined
    );
    if (!check.ok) return jsonResponse({ error: check.error }, 400, origin);
    uploads.push(check.spec);
  }
  if (photoFile) {
    const check = await validateUploadedFile(photoFile, "photo");
    if (!check.ok) return jsonResponse({ error: check.error }, 400, origin);
    uploads.push(check.spec);
  }
  if (pdfFile) {
    const check = await validateUploadedFile(pdfFile, "doc");
    if (!check.ok) return jsonResponse({ error: check.error }, 400, origin);
    uploads.push(check.spec);
  }

  // Generate collision-free CSPRNG ticket ID server-side
  const prefix = source === "voice" ? "V" : "";
  let ticketId = generateTicketId(prefix);
  for (let i = 0; i < 5; i += 1) {
    const { data: existing } = await supabaseAdmin
      .from("complaints")
      .select("id")
      .eq("id", ticketId)
      .maybeSingle();
    if (!existing) break;
    ticketId = generateTicketId(prefix);
  }

  const now = new Date();
  const filedDateEn = formatDateEn(now);
  const filedDateHi = formatDateHi(now);
  const slaDays = CATEGORY_SLA_DAYS[categoryId] ?? 7;
  const slaDueAt = new Date(now.getTime() + slaDays * 24 * 60 * 60 * 1000).toISOString();

  const noteEn =
    source === "voice"
      ? `Voice complaint queued for morning callback (9:00 AM – 12:00 PM). Registered contact: ${maskMobile(mobile)}.`
      : `Grievance registered on SUGAM 1905 and queued for automatic routing to ${catMeta.department} (${district}).`;
  const noteHi =
    source === "voice"
      ? `सुबह कॉलबैक (9:00 – 12:00) सूची में जोड़ा गया। पंजीकृत संपर्क: ${maskMobile(mobile)}।`
      : `शिकायत सुगम 1905 पर दर्ज कर ${catMeta.hindiDepartment} (${DISTRICT_HINDI[district] ?? district}) को स्वचालित रूटिंग हेतु भेजा गया।`;

  const statusHistory = [
    {
      stage: 1,
      status: "Registered",
      statusHi: "पंजीकृत",
      note: noteEn,
      noteHi,
      timestamp: now.toISOString(),
      actor: source === "voice" ? "Voice Portal" : "Citizen Portal",
    },
  ];

  const hiRaw = isPlainObject(metadata.hi) ? metadata.hi : null;
  const hiPayload = {
    subject: cleanText(hiRaw?.subject, 200) || subject,
    description: cleanText(hiRaw?.description, 4000, true) || description,
    filedDate: filedDateHi,
    officerNote: noteHi,
  };

  // Upload validated files and track paths for transactional rollback if DB insert fails
  const uploadedPaths: string[] = [];
  const mediaPaths: {
    audioPath?: string;
    audioMimeType?: string;
    photoPath?: string;
    photoSizeBytes?: number;
    pdfPath?: string;
    pdfSizeBytes?: number;
  } = {};
  const mediaErrors: string[] = [];

  for (const spec of uploads) {
    const ext = extFromMime(spec.mime, spec.fallbackExt);
    const storagePath = `${ticketId}/${spec.kind}-${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabaseAdmin.storage
      .from(MEDIA_BUCKET)
      .upload(storagePath, spec.bytes, {
        contentType: spec.mime,
        upsert: false,
      });

    if (uploadErr) {
      mediaErrors.push(`${spec.kind}_upload_failed`);
      if (uploadedPaths.length > 0) {
        await supabaseAdmin.storage.from(MEDIA_BUCKET).remove(uploadedPaths).catch(() => {});
      }
      return jsonResponse({ error: "media_upload_failed", mediaErrors }, 502, origin);
    }

    uploadedPaths.push(storagePath);
    if (spec.kind === "audio") {
      mediaPaths.audioPath = storagePath;
      mediaPaths.audioMimeType = spec.mime;
    } else if (spec.kind === "photo") {
      mediaPaths.photoPath = storagePath;
      mediaPaths.photoSizeBytes = spec.bytes.length;
    } else if (spec.kind === "doc") {
      mediaPaths.pdfPath = storagePath;
      mediaPaths.pdfSizeBytes = spec.bytes.length;
    }
  }

  const fallbackAttachmentName = mediaPaths.pdfPath
    ? `${ticketId}.pdf`
    : mediaPaths.photoPath
      ? `${ticketId}.jpg`
      : mediaPaths.audioPath
        ? `${ticketId}.audio`
        : null;
  const safeAttachmentName = fallbackAttachmentName
    ? sanitizeFilename(metadata.attachmentName, fallbackAttachmentName)
    : null;
  const requestedConsentVersion = cleanText(metadata.consentVersion, 32);
  const consentVersion = ALLOWED_CONSENT_VERSIONS.has(requestedConsentVersion)
    ? requestedConsentVersion
    : "dpdp-v1";

  const rowToInsert = {
    id: ticketId,
    source,
    is_demo_sample: false,
    district,
    block,
    pincode,
    category_id: categoryId,
    category: catMeta.label,
    department: catMeta.department,
    citizen_name: citizenName,
    mobile,
    email,
    address,
    subject,
    description,
    voice_lang: voiceLang,
    callback_status: source === "voice" ? "pending_morning_call" : null,
    urgency,
    stage: 1,
    escalation_level: "L1",
    reopened: false,
    sla_due_at: slaDueAt,
    filed_date: filedDateEn,
    filed_at: now.toISOString(),
    officer_note: noteEn,
    attachment_name: safeAttachmentName,
    audio_path: mediaPaths.audioPath ?? null,
    audio_duration_sec: audioDurationSec,
    audio_mime_type: mediaPaths.audioMimeType ?? (source === "voice" ? normalizeMime(String(metadata.audioMimeType ?? "")) || null : null),
    photo_path: mediaPaths.photoPath ?? null,
    photo_size_bytes: mediaPaths.photoSizeBytes ?? null,
    pdf_path: mediaPaths.pdfPath ?? null,
    pdf_size_bytes: mediaPaths.pdfSizeBytes ?? null,
    location_lat: locationLat,
    location_lng: locationLng,
    location_accuracy_m: locationAccuracyM,
    location_captured_at: locationCapturedAt,
    consent_granted_at: now.toISOString(),
    consent_version: consentVersion,
    status_history: statusHistory,
    hi: hiPayload,
  };

  const { error: insertErr } = await supabaseAdmin.from("complaints").insert(rowToInsert);
  if (insertErr) {
    // Roll back any uploaded media blobs so zero orphaned files remain in Storage
    if (uploadedPaths.length > 0) {
      await supabaseAdmin.storage.from(MEDIA_BUCKET).remove(uploadedPaths).catch(() => {});
    }
    return jsonResponse({ error: "insert_failed" }, 500, origin);
  }

  return jsonResponse(
    {
      ok: true,
      id: ticketId,
      mediaPaths,
      mediaErrors,
      complaint: {
        id: ticketId,
        filedDate: filedDateEn,
        filedAt: now.toISOString(),
        slaDueAt,
        officerNote: noteEn,
        statusHistory,
        hi: hiPayload,
        attachmentName: safeAttachmentName,
        ...mediaPaths,
      },
    },
    201,
    origin
  );
});
