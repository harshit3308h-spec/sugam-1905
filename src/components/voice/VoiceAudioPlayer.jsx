// Shared accessible audio player for citizen voice clips (IndexedDB Blob) and labeled Sample Demo WAV clips.
// Cleans up object URLs on unmount/change to avoid memory leaks.

import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, AlertCircle } from 'lucide-react';
import { getAudioClip } from '../../utils/voiceStorage';
import { createDemoAudioBlob } from '../../utils/demoAudio';
import { formatDuration } from '../../utils/shareLink';
import { getSignedMediaUrl } from '../../services/apiAdapter';

export default function VoiceAudioPlayer({
  audioId = null,
  audioPath = null,
  audioUrl: directAudioUrl = null,
  blob = null,
  isDemoSample = false,
  demoAudioVariant = 'water',
  durationSec = 0,
  vt,
  compact = false,
}) {
  const audioRef = useRef(null);
  const sourceKey = `${directAudioUrl || ''}:${audioPath || ''}:${audioId || ''}:${blob ? 'blob' : ''}:${isDemoSample ? demoAudioVariant : ''}`;
  const [loaded, setLoaded] = useState({ key: '', url: null, status: 'loading', duration: durationSec || 0 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let createdUrl = null;

    async function load() {
      try {
        if (directAudioUrl) {
          setLoaded({ key: sourceKey, url: directAudioUrl, status: 'ready', duration: durationSec || 0 });
          setIsPlaying(false);
          setCurrentTime(0);
          return;
        }

        let sourceBlob = blob;
        let metaDuration = durationSec || 0;

        if (!sourceBlob && isDemoSample) {
          sourceBlob = createDemoAudioBlob(demoAudioVariant);
          metaDuration = demoAudioVariant === 'electricity' ? 2.6 : 2.2;
        } else if (!sourceBlob && audioId) {
          const stored = await getAudioClip(audioId);
          if (stored?.blob) {
            sourceBlob = stored.blob;
            if (stored.durationSec) metaDuration = stored.durationSec;
          }
        }

        if (!sourceBlob && audioPath) {
          const signed = await getSignedMediaUrl(audioPath);
          if (cancelled) return;
          if (signed) {
            setLoaded({ key: sourceKey, url: signed, status: 'ready', duration: metaDuration });
            setIsPlaying(false);
            setCurrentTime(0);
            return;
          }
        }

        if (cancelled) return;

        if (!sourceBlob) {
          setLoaded({ key: sourceKey, url: null, status: 'missing', duration: durationSec || 0 });
          setIsPlaying(false);
          setCurrentTime(0);
          return;
        }

        createdUrl = URL.createObjectURL(sourceBlob);
        setLoaded({ key: sourceKey, url: createdUrl, status: 'ready', duration: metaDuration });
        setIsPlaying(false);
        setCurrentTime(0);
      } catch {
        if (!cancelled) {
          setLoaded({ key: sourceKey, url: null, status: 'missing', duration: durationSec || 0 });
          setIsPlaying(false);
          setCurrentTime(0);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [sourceKey, directAudioUrl, audioPath, audioId, blob, isDemoSample, demoAudioVariant, durationSec]);

  const status = loaded.key === sourceKey ? loaded.status : 'loading';
  const audioUrl = loaded.key === sourceKey ? loaded.url : null;
  const totalDuration = loaded.key === sourceKey ? loaded.duration : durationSec || 0;
  const setTotalDuration = (d) =>
    setLoaded((prev) => (prev.key === sourceKey ? { ...prev, duration: d } : prev));

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    try {
      if (isPlaying) {
        el.pause();
      } else {
        await el.play();
      }
    } catch {
      setIsPlaying(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-600 py-2">
        <Volume2 className="w-4 h-4 animate-pulse shrink-0" aria-hidden="true" />
        <span>{vt?.care?.audioLoading || 'Loading audio...'}</span>
      </div>
    );
  }

  if (status === 'missing') {
    return (
      <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-950">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
        <span>{vt?.care?.audioUnavailable || 'Audio clip unavailable on this device.'}</span>
      </div>
    );
  }

  const effectiveDuration = totalDuration > 0 && Number.isFinite(totalDuration) ? totalDuration : 1;
  const progressPct = Math.min(100, (currentTime / effectiveDuration) * 100);

  return (
    <div className={`rounded-xl border border-ukBorder bg-white ${compact ? 'p-2.5' : 'p-3.5'} space-y-2`}>
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setTotalDuration(d);
        }}
        className="hidden"
      />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? (vt?.record?.pauseBtn || 'Pause') : (vt?.record?.playBtn || 'Play')}
          className={`${compact ? 'w-10 h-10' : 'w-12 h-12'} rounded-full bg-ukNavy hover:bg-ukNavyDark text-white flex items-center justify-center shrink-0 shadow-sm transition-colors`}
        >
          {isPlaying ? (
            <Pause className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} fill-current`} aria-hidden="true" />
          ) : (
            <Play className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} fill-current ml-0.5`} aria-hidden="true" />
          )}
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div
            role="progressbar"
            aria-valuenow={Math.round(progressPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden border border-slate-300"
          >
            <div
              className="h-full bg-ukSaffron transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-600">
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(totalDuration || durationSec)}</span>
          </div>
        </div>
      </div>

      {isDemoSample && (
        <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
          {vt?.care?.demoAudioCaption || 'Demo chime clip (sample placeholder audio)'}
        </p>
      )}
    </div>
  );
}
