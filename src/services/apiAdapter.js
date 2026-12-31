// Unified backend adapter for SUGAM 1905 (Supabase Mumbai ap-south-1).
// All remote calls degrade cleanly when offline or when env vars are absent.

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

function mapComplaintToDbInsert(record, mediaPaths = {}) {
  return {
    id: record.id,
    source: record.source === 'voice' ? 'voice' : 'web',
    is_demo_sample: false,
    district: record.district,
    block: record.block || '',
    pincode: record.pincode || '',
    category_id: record.categoryId || 'other',
    category: record.category || '',
    department: record.department || '',
    citizen_name: record.citizenName || 'Citizen',
    mobile: record.mobile,
    email: record.email || '',
    address: record.address || 'Not provided',
    subject: record.subject || '',
    description: record.description || '',
    voice_lang: record.voiceLang || null,
    callback_status: record.source === 'voice' ? 'pending_morning_call' : null,
    urgency: record.urgency || 'one',
    stage: 1,
    escalation_level: 'L1',
    reopened: false,
    sla_due_at: record.slaDueAt || null,
    filed_date: record.filedDate,
    filed_at: record.filedAt || new Date().toISOString(),
    officer_note: record.officerNote || '',
    attachment_name: record.attachmentName || null,
    audio_path: mediaPaths.audioPath || null,
    audio_duration_sec: record.audioDurationSec || null,
    audio_mime_type: record.audioMimeType || null,
    photo_path: mediaPaths.photoPath || null,
    photo_size_bytes: mediaPaths.photoSizeBytes || record.photoSizeBytes || null,
    pdf_path: mediaPaths.pdfPath || null,
    pdf_size_bytes: mediaPaths.pdfSizeBytes || record.pdfSizeBytes || null,
    location_lat: record.location?.lat ?? null,
    location_lng: record.location?.lng ?? null,
    location_accuracy_m: record.location?.accuracyM ?? null,
    location_captured_at: record.location?.capturedAt ?? null,
    consent_granted_at: record.consentGrantedAt || new Date().toISOString(),
    consent_version: record.consentVersion || 'dpdp-v1',
    status_history: Array.isArray(record.statusHistory) ? record.statusHistory : [],
    hi: record.hi || null,
  };
}

async function uploadMediaBlob(ticketId, kind, blob, contentType, fallbackExt) {
  if (!supabase || !blob) return null;
  const cleanType = String(contentType || blob.type || '').split(';')[0].trim() || 'application/octet-stream';
  const ext = extFromMime(cleanType, fallbackExt);
  const path = `${ticketId}/${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, blob, { contentType: cleanType, upsert: false });
  if (error) {
    return null;
  }
  return path;
}

export async function submitComplaintRemote(record, media = {}) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, reason: 'not_configured' };
  }
  try {
    const mediaPaths = {};
    if (media.audioBlob) {
      const audioPath = await uploadMediaBlob(
        record.id,
        'audio',
        media.audioBlob,
        record.audioMimeType || media.audioBlob.type,
        'webm'
      );
      if (audioPath) mediaPaths.audioPath = audioPath;
    }
    if (media.photoBlob) {
      const photoPath = await uploadMediaBlob(
        record.id,
        'photo',
        media.photoBlob,
        media.photoBlob.type || 'image/jpeg',
        'jpg'
      );
      if (photoPath) {
        mediaPaths.photoPath = photoPath;
        mediaPaths.photoSizeBytes = media.photoBlob.size || record.photoSizeBytes || 0;
      }
    }
    if (media.pdfFile) {
      const pdfPath = await uploadMediaBlob(
        record.id,
        'doc',
        media.pdfFile,
        'application/pdf',
        'pdf'
      );
      if (pdfPath) {
        mediaPaths.pdfPath = pdfPath;
        mediaPaths.pdfSizeBytes = media.pdfFile.size || record.pdfSizeBytes || 0;
      }
    }

    const row = mapComplaintToDbInsert(record, mediaPaths);
    // Do NOT chain .select() here because anon has INSERT-only privileges (zero direct SELECT).
    const { error } = await supabase.from('complaints').insert(row);
    if (error) {
      return { ok: false, reason: error.message || 'insert_failed' };
    }
    return { ok: true, mediaPaths };
  } catch (err) {
    return { ok: false, reason: err?.message || 'network_error' };
  }
}

export async function submitSurveyRemote(entry) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, reason: 'not_configured' };
  }
  try {
    const { error } = await supabase.from('surveys').insert({
      complaint_id: entry.complaintId || 'PORTAL-GENERAL',
      rating: Number(entry.rating),
      comment: String(entry.comment || '').slice(0, 2000),
    });
    if (error) return { ok: false, reason: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err?.message || 'network_error' };
  }
}

async function callTrackFunction(body) {
  if (!isSupabaseConfigured || !SUPABASE_FUNCTIONS_URL) {
    return { ok: false, status: 'not_configured' };
  }
  try {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/track-complaint`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, httpStatus: res.status, ...data };
  } catch {
    return { ok: false, status: 'offline' };
  }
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

    const { error } = await supabase.from('complaints').update(dbPatch).eq('id', id);
    if (error) return { ok: false, reason: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err?.message || 'network_error' };
  }
}

export async function deleteComplaintRemote(complaint) {
  if (!isSupabaseConfigured || !supabase || !complaint?.id) return { ok: false };
  try {
    const paths = [complaint.audioPath, complaint.photoPath, complaint.pdfPath].filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from(MEDIA_BUCKET).remove(paths).catch(() => {});
    }
    const { error } = await supabase.from('complaints').delete().eq('id', complaint.id);
    if (error) return { ok: false, reason: error.message };
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
