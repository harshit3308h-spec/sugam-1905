// 3-row Rolling Captions UI keyed by (source, transcript_id) for full-duplex overlapping speech.
// Captions stay strictly in memory (never written to localStorage).

import React from 'react';
import { MessageSquareText, Trash2, User, Sparkles } from 'lucide-react';

export default function RollingCaptions({ captions = [], onClear, la }) {
  return (
    <section
      aria-labelledby="live-captions-heading"
      className="bg-white border-2 border-ukBorder rounded-2xl shadow-sm overflow-hidden"
    >
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquareText className="w-4 h-4 text-ukNavy shrink-0" aria-hidden="true" />
          <h2 id="live-captions-heading" className="text-xs sm:text-sm font-extrabold text-ukNavy truncate">
            {la.captionsTitle}
          </h2>
        </div>
        {captions.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-700 hover:text-ukSaffron hover:bg-orange-50 border border-slate-300"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            <span>{la.clearCaptionsBtn}</span>
          </button>
        )}
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        className="p-4 space-y-2.5 min-h-[140px] flex flex-col justify-end"
      >
        {captions.length === 0 ? (
          <p className="text-xs text-slate-600 text-center py-6">{la.captionsEmpty}</p>
        ) : (
          captions.slice(-3).map((row) => {
            const isUser = row.source === 'user';
            return (
              <div
                key={row.key}
                data-speaker={row.source}
                className={`rounded-xl px-3.5 py-2.5 border text-sm leading-relaxed flex items-start gap-2.5 ${
                  isUser
                    ? 'bg-orange-50 border-orange-300 text-slate-900'
                    : 'bg-sky-50 border-sky-300 text-ukNavy'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 mt-0.5 ${
                    isUser
                      ? 'bg-ukSaffron text-white'
                      : 'bg-ukNavy text-white'
                  }`}
                >
                  {isUser ? (
                    <User className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{isUser ? la.speakerYou : la.speakerAi}</span>
                </span>
                <p className="flex-1 min-w-0 break-words">
                  <span>{row.text || '…'}</span>
                  {!row.isFinal && (
                    <span className="ml-1.5 text-[11px] font-semibold text-slate-600 italic">
                      ({la.interimLabel})
                    </span>
                  )}
                </p>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
