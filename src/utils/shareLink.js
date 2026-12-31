// Routing, share-link, phone formatting, and morning-callback helpers for SUGAM 1905.

export const VALID_LANGS = ['en', 'hi', 'gar', 'kum', 'jau'];

export function isValidLang(code) {
  return typeof code === 'string' && VALID_LANGS.includes(code);
}

/**
 * Parses URL hashes such as:
 *   "" | "#" | "#home" | "#grievance-section" -> { page: 'home', lang: null }
 *   "#portals" -> { page: 'portals', lang: null }
 *   "#voice?lang=gar" -> { page: 'voice', lang: 'gar' }
 *   "#care" -> { page: 'care', lang: null }
 */
export function parseHashRoute(rawHash = '') {
  const cleaned = rawHash.replace(/^#/, '').trim();
  if (!cleaned) return { page: 'home', lang: null };

  const [routePart, queryPart = ''] = cleaned.split('?');
  const route = routePart.replace(/^\/+/, '').toLowerCase();
  const params = new URLSearchParams(queryPart);
  const candidateLang = params.get('lang');
  const lang = isValidLang(candidateLang) ? candidateLang : null;

  if (route === 'portals') return { page: 'portals', lang };
  if (route === 'voice') return { page: 'voice', lang };
  if (route === 'care') return { page: 'care', lang };
  if (route === 'home' || route === 'grievance-section' || route === 'main-content') {
    return { page: 'home', lang };
  }
  return { page: null, lang: null };
}

export function buildVoiceShareUrl(langCode = 'hi') {
  const safeLang = isValidLang(langCode) ? langCode : 'hi';
  if (typeof window === 'undefined') {
    return `https://cmhelpline.uk.gov.in/sugam-1905/#voice?lang=${safeLang}`;
  }
  return `${window.location.origin}${window.location.pathname}#voice?lang=${safeLang}`;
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
