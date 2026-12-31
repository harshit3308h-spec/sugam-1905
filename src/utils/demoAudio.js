// Generates a gentle, genuinely playable PCM WAV tone blob for clearly labeled Sample Demo entries.
// Avoids pretending to be a recorded citizen's voice while letting evaluators test audio playback offline.
//
// Replacing chimes with real human voice samples later:
//   1. Record two short (~5s) Hindi/Garhwali sample clips (`demo-water.mp3`, `demo-electricity.mp3`).
//   2. Place them under `src/assets/audio/` and import them in `VoiceAudioPlayer.jsx` when `isDemoSample` is true.

const SAMPLE_RATE = 22050;

function writeAscii(view, offset, str) {
  for (let i = 0; i < str.length; i += 1) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function createDemoAudioBlob(variant = 'water') {
  const durationSec = variant === 'electricity' ? 2.6 : 2.2;
  const numSamples = Math.floor(SAMPLE_RATE * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  // RIFF / WAVE header
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Gentle ascending chime motif distinct per sample variant
  const notes =
    variant === 'electricity'
      ? [
          { start: 0.0, len: 0.55, freq: 392.0 },
          { start: 0.65, len: 0.55, freq: 493.88 },
          { start: 1.3, len: 1.0, freq: 587.33 },
        ]
      : [
          { start: 0.0, len: 0.6, freq: 329.63 },
          { start: 0.7, len: 0.6, freq: 440.0 },
          { start: 1.4, len: 0.7, freq: 523.25 },
        ];

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / SAMPLE_RATE;
    let sample = 0;

    for (const note of notes) {
      if (t >= note.start && t <= note.start + note.len) {
        const local = t - note.start;
        const attack = Math.min(1, local / 0.04);
        const decay = Math.exp(-local * 2.8);
        const env = attack * decay;
        sample += 0.22 * env * (Math.sin(2 * Math.PI * note.freq * local) + 0.25 * Math.sin(4 * Math.PI * note.freq * local));
      }
    }

    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
