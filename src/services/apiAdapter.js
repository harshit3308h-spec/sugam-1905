// Unified backend adapter for SUGAM 1905 (Supabase Mumbai ap-south-1).
// All anonymous writes go through rate-limited, magic-byte-validated Edge Functions
// (submit-complaint & track-complaint). Officers authenticate via Supabase Auth JWT + scoped RLS.

import { supabase, isSupabaseConfigured, SUPABASE_FUNCTIONS_URL } from './supabaseClient';

const MEDIA_BUCKET = 'complaint-media';

function extFromMime(mimeType = '', fallback = 'bin') {
  const lower = String(mimeType).toLowerCase();
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('mp4') || lower.includes('m4a')) return 'mp4';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('pdf')) return 'pdf';
  return fallback;
}

function mapDbRowToComplaint(row) {
  return {
    id: row.id,
    source: row.source,
    isDemoSample: Boolean(row.is_demo_sample),
    district: row.district,
    block: row.block || '',
    pincode: row.pincode || '',
    categoryId: row.category_id,
    category: row.category,
    department: row.department,
    citizenName: row.citizen_name,
    mobile: row.mobile,
    email: row.email || '',
    address: row.address,
    subject: row.subject,
    description: row.description,
    voiceLang: row.voice_lang || null,
    callbackStatus: row.callback_status || null,
    urgency: row.urgency || 'one',
    stage: Number(row.stage || 1),
    escalationLevel: row.escalation_level || 'L1',
    reopened: Boolean(row.reopened),
    slaDueAt: row.sla_due_at || null,
    filedDate: row.filed_date,
    filedAt: row.filed_at,
    officerNote: row.officer_note || '',
    attachmentName: row.attachment_name || null,
    audioPath: row.audio_path || null,
    audioDurationSec: row.audio_duration_sec || 0,
    audioMimeType: row.audio_mime_type || null,
    photoPath: row.photo_path || null,
    photoSizeBytes: row.photo_size_bytes || 0,
    pdfPath: row.pdf_path || null,
    pdfSizeBytes: row.pdf_size_bytes || 0,
    demoAudioVariant: row.demo_audio_variant || null,
    location:
      typeof row.location_lat === 'number' && typeof row.location_lng === 'number'
        ? {
            lat: row.location_lat,
            lng: row.location_lng,
            accuracyM: row.location_accuracy_m || 0,
            capturedAt: row.location_captured_at || null,
          }
        : null,
    consentGrantedAt: row.consent_granted_at || null,
    consentVersion: row.consent_version || 'dpdp-v1',
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    hi: row.hi || null,
    synced: true,
  };
}

function buildFunctionHeaders(isJson = true) {
  const headers = {
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
  if (isJson) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export async function submitComplaintRemote(record, media = {}) {
  if (!isSupabaseConfigured || !SUPABASE_FUNCTIONS_URL) {
    return { ok: false, reason: 'not_configured' };
  }

  const metadata = {
    source: record.source === 'voice' ? 'voice' : 'web',
    district: record.district,
    block: record.block || '',
    pincode: record.pincode || '',
    categoryId: record.categoryId || 'other',
    citizenName: record.citizenName || 'Citizen',
    mobile: record.mobile,
    email: record.email || '',
    address: record.address || '',
    subject: record.subject || '',
    description: record.description || '',
    voiceLang: record.voiceLang || null,
    urgency: record.urgency || 'one',
    audioDurationSec: record.audioDurationSec || null,
    audioMimeType: record.audioMimeType || media.audioBlob?.type || null,
    attachmentName: record.attachmentName || null,
    location: record.location || null,
    consentGranted: Boolean(record.consentGrantedAt),
    consentVersion: record.consentVersion || 'dpdp-v1',
    hi: record.hi
      ? {
          subject: record.hi.subject,
          description: record.hi.description,
        }
      : undefined,
  };

  const hasMedia = Boolean(media.audioBlob || media.photoBlob || media.pdfFile);
  let body;
  if (hasMedia) {
    const formData = new FormData();
    formData.append('metadata', JSON.stringify(metadata));
    if (media.audioBlob) {
      const ext = extFromMime(metadata.audioMimeType || media.audioBlob.type, 'webm');
      formData.append('audio', media.audioBlob, `audio.${ext}`);
    }
    if (media.photoBlob) {
      const ext = extFromMime(media.photoBlob.type || 'image/jpeg', 'jpg');
      formData.append('photo', media.photoBlob, `photo.${ext}`);
    }
    if (media.pdfFile) {
      formData.append('pdf', media.pdfFile, media.pdfFile.name || 'document.pdf');
    }
    body = formData;
  } else {
    body = JSON.stringify(metadata);
  }

  try {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/submit-complaint`, {
      method: 'POST',
      headers: buildFunctionHeaders(!hasMedia),
      body,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        httpStatus: res.status,
        reason: data?.error || `http_${res.status}`,
        retryAfterSec: data?.retryAfterSec || null,
      };
    }
    return {
      ok: true,
      id: data.id,
      mediaPaths: data.mediaPaths || {},
      mediaErrors: Array.isArray(data.mediaErrors) ? data.mediaErrors : [],
      complaint: data.complaint || null,
    };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

async function callTrackFunction(body) {
  if (!isSupabaseConfigured || !SUPABASE_FUNCTIONS_URL) {
    return { ok: false, status: 'not_configured' };
  }
  try {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/track-complaint`, {
      method: 'POST',
      headers: buildFunctionHeaders(true),
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ...data, ok: res.ok, httpStatus: res.status };
  } catch {
    return { ok: false, status: 'offline' };
  }
}

export async function submitSurveyRemote(entry) {
  const payload = {
    action: 'survey',
    complaintId: String(entry.complaintId || 'PORTAL-GENERAL').trim().toUpperCase(),
    rating: Number(entry.rating),
    comment: String(entry.comment || '').slice(0, 2000),
  };
  const cleanLast4 = String(entry.last4 || '').replace(/\D/g, '').slice(0, 4);
  if (cleanLast4) {
    payload.last4 = cleanLast4;
  }
  const res = await callTrackFunction(payload);
  if (!res.ok) {
    return {
      ok: false,
      httpStatus: res.httpStatus || null,
      reason: res.error || res.status || 'survey_failed',
    };
  }
  return { ok: true };
}

export async function verifyCertificateRemote(certId) {
  const res = await callTrackFunction({
    action: 'verify_certificate',
    certId: String(certId || '').trim().toUpperCase(),
  });
  if (res.ok && res.status === 'ok' && res.certificate) {
    return { status: 'ok', certificate: res.certificate };
  }
  if (res.httpStatus === 404 || res.status === 'not_found') {
    return { status: 'not_found' };
  }
  if (res.httpStatus === 429 || res.error === 'rate_limited') {
    return { status: 'rate_limited' };
  }
  return { status: res.status === 'not_configured' ? 'not_configured' : 'offline' };
}

export async function fetchPublicSamplesRemote() {
  const res = await callTrackFunction({ action: 'samples' });
  if (!res.ok || !Array.isArray(res.samples)) return null;
  return res.samples;
}

export async function trackComplaintRemote(ticketId, last4 = '') {
  return callTrackFunction({
    action: 'track',
    ticketId: String(ticketId || '').trim().toUpperCase(),
    last4: String(last4 || '').replace(/\D/g, ''),
  });
}

export async function reopenComplaintRemote(ticketId, last4 = '', reason = '') {
  return callTrackFunction({
    action: 'reopen',
    ticketId: String(ticketId || '').trim().toUpperCase(),
    last4: String(last4 || '').replace(/\D/g, ''),
    reason,
  });
}

export async function createLiveSessionRemote({
  model = 'gemini-live-duplex-1',
  lang = 'en',
  consentGranted = false,
  thinkingLevel = 'medium',
} = {}) {
  if (!isSupabaseConfigured || !SUPABASE_FUNCTIONS_URL) {
    return { ok: false, reason: 'not_configured', httpStatus: null };
  }
  try {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/live-session`, {
      method: 'POST',
      headers: buildFunctionHeaders(true),
      body: JSON.stringify({
        action: 'create',
        model,
        lang,
        consentGranted: Boolean(consentGranted),
        thinkingLevel,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok || !data?.interactionId || !data?.authToken) {
      return {
        ok: false,
        httpStatus: res.status,
        reason: data?.error || `http_${res.status}`,
        retryAfterSec: data?.retryAfterSec || null,
        upstreamStatus: data?.upstreamStatus || null,
      };
    }
    return {
      ok: true,
      interactionId: data.interactionId,
      authToken: data.authToken,
      expiresAt: data.expiresAt || null,
      model: data.model || model,
    };
  } catch {
    return { ok: false, reason: 'network_error', httpStatus: null };
  }
}

export async function revokeLiveSessionRemote(
  { interactionId, authToken } = {},
  { keepalive = false } = {}
) {
  if (!isSupabaseConfigured || !SUPABASE_FUNCTIONS_URL || !interactionId || !authToken) {
    return { ok: false, reason: 'invalid_request' };
  }
  try {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/live-session`, {
      method: 'POST',
      headers: buildFunctionHeaders(true),
      keepalive: Boolean(keepalive),
      body: JSON.stringify({
        action: 'revoke',
        interactionId,
        authToken,
      }),
    });
    return { ok: res.ok, httpStatus: res.status };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function getSignedMediaUrl(storagePath) {
  if (!isSupabaseConfigured || !supabase || !storagePath) return null;
  try {
    const { data, error } = await supabase.storage
      .from(MEDIA_BUCKET)
      .createSignedUrl(storagePath, 300);
    if (error) return null;
    return data?.signedUrl || null;
  } catch {
    return null;
  }
}

async function loadOfficerProfile(userId, email) {
  const { data: profile, error } = await supabase
    .from('officer_profiles')
    .select('display_name, officer_code, department_scope, district_scope, role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !profile) {
    return null;
  }
  return {
    role: 'officer',
    authMode: 'supabase',
    userId,
    name: profile.display_name,
    identifier: profile.officer_code,
    email: email || '',
    departmentScope: profile.department_scope || 'all',
    districtScope: profile.district_scope || 'all',
    officerLevel: profile.role || 'officer',
  };
}

export async function signInOfficerRemote(email, password) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, reason: 'not_configured' };
  }
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email || '').trim(),
      password: String(password || ''),
    });
    if (error || !data?.user) {
      return { ok: false, reason: 'invalid_credentials', message: error?.message || '' };
    }
    const officer = await loadOfficerProfile(data.user.id, data.user.email);
    if (!officer) {
      await supabase.auth.signOut();
      return { ok: false, reason: 'not_officer' };
    }
    return { ok: true, user: officer };
  } catch (err) {
    return { ok: false, reason: 'network_error', message: err?.message || '' };
  }
}

export async function getCurrentOfficerSession() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const user = data?.session?.user;
    if (!user) return null;
    const officer = await loadOfficerProfile(user.id, user.email);
    if (!officer) {
      await supabase.auth.signOut();
      return null;
    }
    return officer;
  } catch {
    return null;
  }
}

export function subscribeToOfficerAuthChanges(onSignedOut) {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !session)) {
      onSignedOut();
    }
  });
  return () => {
    data?.subscription?.unsubscribe?.();
  };
}

export async function signOutOfficerRemote() {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // Ignore sign-out errors when offline
  }
}

export async function fetchOfficerComplaintsRemote() {
  if (!isSupabaseConfigured || !supabase) return { ok: false, rows: [] };
  try {
    const { data, error } = await supabase
      .from('complaints')
      .select('*')
      .order('filed_at', { ascending: false });
    if (error) return { ok: false, rows: [], reason: error.message };
    return { ok: true, rows: (data || []).map(mapDbRowToComplaint) };
  } catch (err) {
    return { ok: false, rows: [], reason: err?.message || 'network_error' };
  }
}

export async function fetchOfficerSurveysRemote() {
  if (!isSupabaseConfigured || !supabase) return { ok: false, rows: [] };
  try {
    const { data, error } = await supabase
      .from('surveys')
      .select('id, complaint_id, rating, comment, created_at')
      .order('created_at', { ascending: false });
    if (error) return { ok: false, rows: [], reason: error.message };
    return {
      ok: true,
      rows: (data || []).map((s) => ({
        id: s.id,
        complaintId: s.complaint_id,
        rating: s.rating,
        comment: s.comment || '',
        date: s.created_at,
      })),
    };
  } catch (err) {
    return { ok: false, rows: [], reason: err?.message || 'network_error' };
  }
}

export async function updateComplaintRemote(id, patch, statusHistory) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' };
  try {
    const dbPatch = {};
    if (patch.stage !== undefined) dbPatch.stage = patch.stage;
    if (patch.callbackStatus !== undefined) dbPatch.callback_status = patch.callbackStatus;
    if (patch.officerNote !== undefined) dbPatch.officer_note = patch.officerNote;
    if (patch.hi !== undefined) dbPatch.hi = patch.hi;
    if (patch.escalationLevel !== undefined) dbPatch.escalation_level = patch.escalationLevel;
    if (patch.reopened !== undefined) dbPatch.reopened = patch.reopened;
    if (patch.slaDueAt !== undefined) dbPatch.sla_due_at = patch.slaDueAt;
    if (statusHistory !== undefined) dbPatch.status_history = statusHistory;
    if (Object.keys(dbPatch).length === 0) return { ok: true };

    const { data, error } = await supabase
      .from('complaints')
      .update(dbPatch)
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (error) return { ok: false, reason: error.message };
    if (!data) return { ok: false, reason: 'update_denied_or_missing' };
    return { ok: true, id: data.id };
  } catch (err) {
    return { ok: false, reason: err?.message || 'network_error' };
  }
}

export async function deleteComplaintRemote(complaint) {
  if (!isSupabaseConfigured || !supabase || !complaint?.id) {
    return { ok: false, reason: 'invalid_request' };
  }
  try {
    // Always delete the DB record FIRST so a failed/denied DB delete never destroys evidence files.
    const { data, error } = await supabase
      .from('complaints')
      .delete()
      .eq('id', complaint.id)
      .select('id')
      .maybeSingle();
    if (error) return { ok: false, reason: error.message };
    if (!data) return { ok: false, reason: 'delete_denied_or_missing' };

    const paths = [complaint.audioPath, complaint.photoPath, complaint.pdfPath].filter(Boolean);
    let storageWarning = null;
    if (paths.length > 0) {
      const { error: removeErr } = await supabase.storage.from(MEDIA_BUCKET).remove(paths);
      if (removeErr) {
        storageWarning = removeErr.message || 'storage_cleanup_failed';
      }
    }
    return { ok: true, storageWarning };
  } catch (err) {
    return { ok: false, reason: err?.message || 'network_error' };
  }
}
