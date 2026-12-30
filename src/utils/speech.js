// Safe browser Speech Synthesis wrapper for zero-AI spoken guidance.
// Uses Hindi voices for Devanagari dialects (hi, gar, kum, jau) and Indian/default English for 'en'.

const SPEECH_LANG_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  gar: 'hi-IN',
  kum: 'hi-IN',
  jau: 'hi-IN',
};

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeech() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors
  }
}

function pickVoice(targetLang) {
  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const lower = targetLang.toLowerCase();
    const prefix = lower.split('-')[0];

    return (
      voices.find((v) => v.lang?.toLowerCase() === lower) ||
      voices.find((v) => v.lang?.toLowerCase().startsWith(prefix)) ||
      null
    );
  } catch {
    return null;
  }
}

export function speakText(text, lang = 'hi', { rate = 0.92, onStart, onEnd } = {}) {
  if (!text || !isSpeechSupported()) return false;

  try {
    window.speechSynthesis.cancel();
    const targetLang = SPEECH_LANG_MAP[lang] || 'hi-IN';
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    utterance.rate = rate;
    utterance.pitch = 1;

    const matchedVoice = pickVoice(targetLang);
    if (matchedVoice) utterance.voice = matchedVoice;

    if (onStart) utterance.onstart = onStart;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    if (onEnd) onEnd();
    return false;
  }
}
