// Routing, share-link, phone formatting/masking, CSPRNG ticket IDs, CSV safety, and callback helpers for SUGAM 1905.

export const VALID_LANGS = ['en', 'hi', 'gar', 'kum', 'jau'];

export function isValidLang(code) {
  return typeof code === 'string' && VALID_LANGS.includes(code);
}

/**
 * Parses URL hashes such as:
 *   "" | "#" | "#home" | "#grievance-section" -> { page: 'home', lang: null, certId: null }
 *   "#portals" -> { page: 'portals', lang: null, certId: null }
 *   "#voice?lang=gar" -> { page: 'voice', lang: 'gar', certId: null }
 *   "#care" -> { page: 'care', lang: null, certId: null }
 *   "#cert?id=UK-CERT-2026-7741" -> { page: 'home', lang: null, certId: 'UK-CERT-2026-7741' }
 */
export function parseHashRoute(rawHash = '') {
  const cleaned = String(rawHash || '').replace(/^#/, '').trim();
  if (!cleaned) return { page: 'home', lang: null, certId: null };

  const [routePart, queryPart = ''] = cleaned.split('?');
  const route = routePart.replace(/^\/+/, '').toLowerCase();
  const params = new URLSearchParams(queryPart);
  const candidateLang = params.get('lang');
  const lang = isValidLang(candidateLang) ? candidateLang : null;

  if (route === 'portals') return { page: 'portals', lang, certId: null };
  if (route === 'voice') return { page: 'voice', lang, certId: null };
  if (route === 'care') return { page: 'care', lang, certId: null };
  if (route === 'live') return { page: 'live', lang, certId: null };
  if (route === 'cert') {
    const rawCertId = params.get('id');
    const certId = rawCertId ? rawCertId.trim().toUpperCase() : null;
    return { page: 'home', lang, certId };
  }
  if (route === 'home' || route === 'grievance-section' || route === 'main-content') {
    return { page: 'home', lang, certId: null };
  }
  return { page: null, lang: null, certId: null };
}

export function buildVoiceShareUrl(langCode = 'hi') {
  const safeLang = isValidLang(langCode) ? langCode : 'hi';
  if (typeof window === 'undefined') {
    return `https://cmhelpline.uk.gov.in/sugam-1905/#voice?lang=${safeLang}`;
  }
  return `${window.location.origin}${window.location.pathname}#voice?lang=${safeLang}`;
}

export function buildCertificateVerifyUrl(certId = '') {
  const safeId = encodeURIComponent(String(certId || '').trim().toUpperCase());
  if (typeof window === 'undefined') {
    return `https://cmhelpline.uk.gov.in/sugam-1905/#cert?id=${safeId}`;
  }
  return `${window.location.origin}${window.location.pathname}#cert?id=${safeId}`;
}

export function buildWhatsAppShareUrl(messageText) {
  return `https://wa.me/?text=${encodeURIComponent(messageText)}`;
}

// Official Uttarakhand CM Helpline 1905 WhatsApp Bot (normalized with India country code 91).
export const WHATSAPP_BOT_PHONE = '917302254182';
export const WHATSAPP_BOT_DISPLAY = '+91 73022 54182';
export const WHATSAPP_BOT_PREFILL = 'Hi';
export const WHATSAPP_BOT_URL = `https://wa.me/${WHATSAPP_BOT_PHONE}?text=${encodeURIComponent(WHATSAPP_BOT_PREFILL)}`;

export function isValidIndianMobile(digits = '') {
  return /^[6-9]\d{9}$/.test(String(digits).trim());
}

export function formatPhoneDisplay(digits = '') {
  const clean = String(digits).replace(/\D/g, '').slice(0, 10);
  if (clean.length <= 5) return clean ? `+91 ${clean}` : '+91';
  return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
}

export function maskPhone(digits = '') {
  const clean = String(digits).replace(/\D/g, '');
  if (clean.length < 4) return '+91 ••••• ••••';
  return `+91 ••••• •${clean.slice(-4)}`;
}

const TICKET_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomTicketToken(length = 6) {
  if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') {
    throw new Error('Web Crypto CSPRNG (crypto.getRandomValues) is required to generate ticket IDs.');
  }
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  const chars = [];
  for (let i = 0; i < length; i += 1) {
    chars.push(TICKET_ALPHABET[bytes[i] % TICKET_ALPHABET.length]);
  }
  return chars.join('');
}

export function createSecureTicketId(prefix = '', existingComplaints = []) {
  const existingIds = new Set(existingComplaints.map((c) => String(c.id || '').toUpperCase()));
  const year = new Date().getFullYear();
  let candidate = '';
  let attempts = 0;
  do {
    candidate = `UK-1905-${year}-${prefix}${randomTicketToken(6)}`;
    attempts += 1;
  } while (existingIds.has(candidate) && attempts < 20);
  return candidate;
}

export function formatDuration(seconds = 0) {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Determines whether local time is currently within or before the morning callback window (9:00 AM - 12:00 PM).
 */
export function getMorningCallbackWindow(now = new Date()) {
  const hour = now.getHours();
  if (hour >= 6 && hour < 11) {
    return { isMorningNow: true, windowKey: 'todayMorning' };
  }
  return { isMorningNow: false, windowKey: 'tomorrowMorning' };
}

/**
 * Escapes a value for safe CSV export and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function isSameMobileLast4(mobile = '', inputLast4 = '') {
  const mDigits = String(mobile || '').replace(/\D/g, '');
  const iDigits = String(inputLast4 || '').replace(/\D/g, '');
  return mDigits.length >= 4 && iDigits.length === 4 && mDigits.slice(-4) === iDigits;
}

export function isValidCoordinates(location) {
  if (!location || typeof location !== 'object') return false;
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}
