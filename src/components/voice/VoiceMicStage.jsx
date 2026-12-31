// Voice recording stage extracted from VoiceRecordStep:
// Offers both Tap Start/Stop (safe against first-click permission pointercancel & tremor-friendly)
// and WhatsApp-style Hold to Speak, plus live waveform bars and 60s countdown ring.

import React from 'react';
import { Mic, Square } from 'lucide-react';
import { formatDuration } from '../../utils/shareLink';

export default function VoiceMicStage({
  phase,
  recordMode,
  onChangeRecordMode,
  elapsedSec,
  maxDurationSec,
  levels,
  onPointerDown,
  onPointerUp,
  onTapToggle,
  onKeyDown,
  vt,
}) {
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(1, elapsedSec / maxDurationSec));
  const isRecording = phase === 'recording';
  const isTapMode = recordMode === 'tap';

  return (
    <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-8 shadow-md flex flex-col items-center gap-4 sm:gap-5 select-none">
      {/* Hold vs Tap Mode Switcher */}
      <div
        role="group"
        aria-label={vt.record.heading}
        className="inline-flex rounded-full bg-slate-100 border border-ukBorder p-1 gap-1"
      >
        <button
          type="button"
          aria-pressed={isTapMode}
          disabled={isRecording}
          onClick={() => onChangeRecordMode('tap')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors disabled:opacity-60 ${
            isTapMode ? 'bg-ukNavy text-white shadow-sm' : 'text-ukNavy hover:bg-slate-200'
          }`}
        >
          {vt.record.modeTapLabel}
        </button>
        <button
          type="button"
          aria-pressed={!isTapMode}
          disabled={isRecording}
          onClick={() => onChangeRecordMode('hold')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors disabled:opacity-60 ${
            !isTapMode ? 'bg-ukNavy text-white shadow-sm' : 'text-ukNavy hover:bg-slate-200'
          }`}
        >
          {vt.record.modeHoldLabel}
        </button>
      </div>

      {/* Timer Badge */}
      <span
        className={`font-mono text-2xl font-extrabold px-4 py-1 rounded-full border-2 ${
          isRecording
            ? 'bg-rose-100 border-rose-700 text-rose-900'
            : 'bg-slate-100 border-slate-300 text-ukNavy'
        }`}
      >
        {formatDuration(elapsedSec)} / {formatDuration(maxDurationSec)}
      </span>

      {/* Giant Mic Button with SVG Progress Ring */}
      <div className="relative w-48 h-48 flex items-center justify-center">
        <svg
          className="absolute inset-0 w-48 h-48 -rotate-90 pointer-events-none"
          viewBox="0 0 192 192"
          aria-hidden="true"
        >
          <circle cx="96" cy="96" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="10" />
          <circle
            cx="96"
            cy="96"
            r={radius}
            fill="none"
            stroke={isRecording ? '#BE123C' : '#BF360C'}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-200"
          />
        </svg>

        <button
          type="button"
          onClick={isTapMode ? onTapToggle : undefined}
          onPointerDown={!isTapMode ? onPointerDown : undefined}
          onPointerUp={!isTapMode ? onPointerUp : undefined}
          onPointerCancel={!isTapMode ? onPointerUp : undefined}
          onKeyDown={!isTapMode ? onKeyDown : undefined}
          aria-pressed={isRecording}
          aria-label={
            isTapMode
              ? (isRecording ? vt.record.tapToStop : vt.record.tapToStart)
              : (isRecording ? vt.record.recordingNow : vt.record.holdToRecord)
          }
          style={{ touchAction: 'none' }}
          className={`relative w-36 h-36 rounded-full flex flex-col items-center justify-center gap-1 text-white font-extrabold shadow-xl border-4 border-white transition-transform ${
            isRecording
              ? 'bg-rose-700 scale-110 ring-8 ring-rose-300/70'
              : 'bg-rose-600 hover:bg-rose-700 active:scale-105'
          }`}
        >
          {isTapMode && isRecording ? (
            <Square className="w-12 h-12 fill-white" aria-hidden="true" />
          ) : (
            <Mic
              className={`w-14 h-14 ${isRecording ? 'animate-pulse motion-reduce:animate-none' : ''}`}
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      {/* Live Volume Waveform Bars */}
      <div className="h-10 flex items-center justify-center gap-1.5" aria-hidden="true">
        {levels.map((lvl, i) => (
          <span
            key={i}
            className={`w-2 rounded-full transition-all duration-100 ${
              isRecording ? 'bg-rose-600' : 'bg-slate-300'
            }`}
            style={{ height: `${Math.round((isRecording ? lvl : 0.18) * 38)}px` }}
          />
        ))}
      </div>

      <div className="text-center space-y-1">
        <p className={`text-lg font-extrabold ${isRecording ? 'text-rose-800' : 'text-ukNavy'}`}>
          {isTapMode
            ? (isRecording ? vt.record.tapToStop : vt.record.tapToStart)
            : (isRecording ? vt.record.recordingNow : vt.record.holdToRecord)}
        </p>
        <p className="text-xs text-slate-600 font-semibold">
          {vt.record.maxTimeLabel} • {vt.record.keyboardHint}
        </p>
      </div>
    </div>
  );
}
