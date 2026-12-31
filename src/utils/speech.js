// Safe browser Speech Synthesis wrapper for zero-AI spoken guidance.
// Handles Chrome/Android async `voiceschanged`, caches loaded voices, and reports fallback voice usage.
// Uses Hindi voices for Devanagari dialects (hi, gar, kum, jau) and Indian/default English for 'en'.

const SPEECH_LANG_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  gar: 'hi-IN',
  kum: 'hi-IN',
  jau: 'hi-IN',
};

let cachedVoices = [];
let listenerAttached = false;

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function refreshVoicesCache() {
  if (!isSpeechSupported()) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (Array.isArray(list) && list.length > 0) {
      cachedVoices = list;
    }
  } catch {
    // Ignore browser speech errors
  }
  return cachedVoices;
}

function attachVoicesListener() {
  if (listenerAttached || !isSpeechSupported()) return;
  try {
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoicesCache);
    listenerAttached = true;
  } catch {
    // Some older engines only support onvoiceschanged
  }
}

export function waitForVoices(timeoutMs = 350) {
  if (!isSpeechSupported()) return Promise.resolve([]);
  attachVoicesListener();
  const immediate = refreshVoicesCache();
  if (immediate.length > 0) return Promise.resolve(immediate);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(refreshVoicesCache());
    };
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', finish, { once: true });
    } catch {
      // Fallback strictly to timer
    }
    setTimeout(finish, timeoutMs);
  });
}

export function stopSpeech() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors
  }
}

function pickVoice(targetLang, voicesList) {
  const voices = voicesList && voicesList.length > 0 ? voicesList : refreshVoicesCache();
  if (!voices || voices.length === 0) return null;

  const lower = targetLang.toLowerCase();
  const prefix = lower.split('-')[0];

  return (
    voices.find((v) => v.lang?.toLowerCase() === lower) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(prefix)) ||
    null
  );
}

export function hasMatchingVoice(lang = 'hi') {
  if (!isSpeechSupported()) return false;
  attachVoicesListener();
  const targetLang = SPEECH_LANG_MAP[lang] || 'hi-IN';
  return Boolean(pickVoice(targetLang));
}

export function speakText(text, lang = 'hi', { rate = 0.92, onStart, onEnd } = {}) {
  if (!text || !isSpeechSupported()) {
    return { ok: false, usedFallbackVoice: false, reason: 'unsupported' };
  }

  attachVoicesListener();
  const targetLang = SPEECH_LANG_MAP[lang] || 'hi-IN';
  const isRegionalDialect = lang === 'gar' || lang === 'kum' || lang === 'jau';

  const runUtterance = (voicesList) => {
    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      utterance.rate = rate;
      utterance.pitch = 1;

      const matchedVoice = pickVoice(targetLang, voicesList);
      if (matchedVoice) utterance.voice = matchedVoice;

      if (onStart) utterance.onstart = onStart;
      if (onEnd) {
        utterance.onend = onEnd;
        utterance.onerror = onEnd;
      }

      window.speechSynthesis.speak(utterance);
      return {
        ok: true,
        usedFallbackVoice: !matchedVoice || isRegionalDialect,
        reason: !matchedVoice ? 'missing_voice' : isRegionalDialect ? 'dialect_via_hindi' : 'ok',
      };
    } catch {
      if (onEnd) onEnd();
      return { ok: false, usedFallbackVoice: false, reason: 'speech_error' };
    }
  };

  const immediateVoices = refreshVoicesCache();
  if (immediateVoices.length > 0) {
    return runUtterance(immediateVoices);
  }

  // Kick off async wait so Chrome/Android populates voices before speaking the first prompt.
  waitForVoices(300).then((loaded) => runUtterance(loaded));
  return {
    ok: true,
    usedFallbackVoice: isRegionalDialect,
    reason: isRegionalDialect ? 'dialect_via_hindi' : 'loading_voices',
  };
}
