// Graceful mic-blocked / unsupported-browser fallback extracted from VoiceRecordStep.

import React from 'react';
import { MicOff, PhoneCall, RotateCcw } from 'lucide-react';

export default function VoiceMicFallback({ phase, onRetry, vt }) {
  const isUnsupported = phase === 'unsupported';

  return (
    <div
      role="alert"
      className="bg-rose-50 rounded-3xl border-2 border-rose-700 p-6 sm:p-8 text-center space-y-4 shadow-sm"
    >
      <div className="w-16 h-16 rounded-full bg-rose-100 border-2 border-rose-700 flex items-center justify-center mx-auto">
        <MicOff className="w-8 h-8 text-rose-800" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-extrabold text-rose-950">
        {isUnsupported ? vt.record.micUnsupportedTitle : vt.record.micDeniedTitle}
      </h2>
      <p className="text-sm font-medium text-rose-900 max-w-md mx-auto">
        {isUnsupported ? vt.record.micUnsupportedDesc : vt.record.micDeniedDesc}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <a
          href="tel:1905"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-ukEmerald hover:bg-emerald-800 text-white font-extrabold text-base shadow-md"
        >
          <PhoneCall className="w-5 h-5" aria-hidden="true" />
          <span>{vt.call1905}</span>
        </a>
        {!isUnsupported && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white hover:bg-slate-100 border-2 border-ukBorder text-ukNavy font-extrabold text-sm"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>{vt.record.retryMicBtn}</span>
          </button>
        )}
      </div>
    </div>
  );
}
