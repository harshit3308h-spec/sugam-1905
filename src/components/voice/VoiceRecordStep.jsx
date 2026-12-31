// Step 3 orchestrator for Voice Complaint Page:
// Coordinates MediaRecorder lifecycle, Tap-Start/Stop (default, safe against first-click permission cancel)
// and Hold-to-Speak modes, Review playback, optional extras, explicit DPDP consent with read-aloud, and fallbacks.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  Send,
  Volume2,
  ArrowLeft,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { getVoiceDepartmentById, isPhotoRecommendedForDept } from '../../data/voiceDepartments';
import { formatDuration, formatPhoneDisplay } from '../../utils/shareLink';
import { compressPhotoFile, validateImageFile } from '../../utils/imageCompress';
import { stopSpeech } from '../../utils/speech';
import VoiceAudioPlayer from './VoiceAudioPlayer';
import VoiceMicStage from './VoiceMicStage';
import VoiceExtrasPanel from './VoiceExtrasPanel';
import VoiceMicFallback from './VoiceMicFallback';

const MAX_DURATION_SEC = 60;
const MIN_DURATION_MS = 800;

function pickSupportedMimeType() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((type) => window.MediaRecorder.isTypeSupported?.(type)) || '';
}

export default function VoiceRecordStep({
  phone,
  deptId,
  onChangePhoneStep,
  onChangeDeptStep,
  onSubmitVoice,
  onOpenPrivacy,
  onSpeak,
  vt,
}) {
  const dept = getVoiceDepartmentById(deptId);
  const deptLabel = vt.dept.labels[dept.id];
  const photoRecommended = isPhotoRecommendedForDept(dept.id);

  // 'idle' | 'recording' | 'review' | 'mic_denied' | 'unsupported'
  const [phase, setPhase] = useState(() => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof window === 'undefined' ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      return 'unsupported';
    }
    return 'idle';
  });

  // Default to Tap Start/Stop so browser mic permission dialog never cancels the first recording.
  const [recordMode, setRecordMode] = useState('tap');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [levels, setLevels] = useState([0.15, 0.2, 0.25, 0.2, 0.15, 0.25, 0.15]);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [recordedMime, setRecordedMime] = useState('audio/webm');
  const [recordedDurationSec, setRecordedDurationSec] = useState(0);
  const [notice, setNotice] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Explicit DPDP consent (unchecked by default)
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentError, setConsentError] = useState('');

  // Optional extras
  const [photoData, setPhotoData] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [locationData, setLocationData] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [urgency, setUrgency] = useState('one');

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const photoPreviewRef = useRef(null);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const startTimeRef = useRef(0);
  const timerRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(null);
  const isHoldingRef = useRef(false);
  const cancelledTooShortRef = useRef(false);
  const maxReachedRef = useRef(false);

  const cleanupMedia = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      analyserRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    isHoldingRef.current = false;
    cleanupMedia();
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current);
      photoPreviewRef.current = null;
    }
  }, [cleanupMedia]);

  const stopRecording = useCallback(() => {
    isHoldingRef.current = false;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      const heldMs = Date.now() - startTimeRef.current;
      cancelledTooShortRef.current = heldMs < MIN_DURATION_MS && !maxReachedRef.current;
      try {
        recorder.stop();
      } catch {
        cleanupMedia();
      }
    }
  }, [cleanupMedia]);

  const startWaveformLoop = useCallback((stream) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        const bars = Array.from({ length: 7 }).map((_, i) => {
          const val = data[(i * 3) % data.length] || 0;
          return Math.max(0.14, Math.min(1, val / 180));
        });
        setLevels(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Waveform visualization is optional
    }
  }, []);

  const startRecording = useCallback(async ({ requireHold = false } = {}) => {
    if (phase === 'recording' || phase === 'review' || isSending) return;
    stopSpeech();
    setNotice('');
    cancelledTooShortRef.current = false;
    maxReachedRef.current = false;
    isHoldingRef.current = true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (requireHold && !isHoldingRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = pickSupportedMimeType();
      const baseOptions = mimeType
        ? { mimeType, audioBitsPerSecond: 24000 }
        : { audioBitsPerSecond: 24000 };
      let recorder;
      try {
        recorder = new window.MediaRecorder(stream, baseOptions);
      } catch {
        recorder = mimeType
          ? new window.MediaRecorder(stream, { mimeType })
          : new window.MediaRecorder(stream);
      }

      mediaRecorderRef.current = recorder;
      const effectiveMime = recorder.mimeType || mimeType || 'audio/webm';

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const totalSec = Math.max(
          1,
          Math.min(MAX_DURATION_SEC, Math.round((Date.now() - startTimeRef.current) / 1000))
        );
        cleanupMedia();
        mediaRecorderRef.current = null;

        if (cancelledTooShortRef.current || chunksRef.current.length === 0) {
          setElapsedSec(0);
          setPhase('idle');
          setNotice(vt.record.tooShortMsg);
          onSpeak(vt.record.tooShortSpeak);
          return;
        }

        const blob = new Blob(chunksRef.current, { type: effectiveMime });
        setRecordedBlob(blob);
        setRecordedMime(effectiveMime);
        setRecordedDurationSec(totalSec);
        setElapsedSec(totalSec);
        if (maxReachedRef.current) setNotice(vt.record.maxReachedMsg);
        setPhase('review');
        onSpeak(vt.record.reviewSpeak);
      };

      startTimeRef.current = Date.now();
      setElapsedSec(0);
      setPhase('recording');
      recorder.start(200);
      startWaveformLoop(stream);

      timerRef.current = setInterval(() => {
        const secs = Math.floor((Date.now() - startTimeRef.current) / 1000);
        if (secs >= MAX_DURATION_SEC) {
          setElapsedSec(MAX_DURATION_SEC);
          maxReachedRef.current = true;
          stopRecording();
        } else {
          setElapsedSec(secs);
        }
      }, 250);
    } catch {
      isHoldingRef.current = false;
      cleanupMedia();
      setPhase('mic_denied');
    }
  }, [phase, isSending, cleanupMedia, startWaveformLoop, stopRecording, onSpeak, vt]);

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore capture errors on unsupported devices
    }
    startRecording({ requireHold: true });
  };

  const handlePointerUp = () => {
    if (phase === 'recording' || isHoldingRef.current) stopRecording();
  };

  const handleTapToggle = () => {
    if (phase === 'recording') stopRecording();
    else if (phase === 'idle') startRecording({ requireHold: false });
  };

  const handleKeyDown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      if (phase === 'recording') stopRecording();
      else if (phase === 'idle') startRecording({ requireHold: false });
    }
  };

  const handleRerecord = () => {
    setRecordedBlob(null);
    setRecordedDurationSec(0);
    setElapsedSec(0);
    setNotice('');
    setConsentError('');
    setPhase('idle');
  };

  const handleRetryMic = () => {
    setNotice('');
    if (navigator.mediaDevices?.getUserMedia && typeof window.MediaRecorder !== 'undefined') {
      setPhase('idle');
    } else {
      setPhase('unsupported');
    }
  };

  const handlePhotoSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError('');
    const check = validateImageFile(file);
    if (!check.ok) {
      setPhotoError(
        check.reason === 'file_too_large'
          ? vt.record.photoSizeError
          : vt.record.photoTypeError
      );
      return;
    }
    setPhotoBusy(true);
    try {
      const result = await compressPhotoFile(file);
      if (!result.ok) {
        setPhotoError(vt.record.photoError);
        return;
      }
      if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
      const previewUrl = URL.createObjectURL(result.blob);
      photoPreviewRef.current = previewUrl;
      setPhotoData({
        blob: result.blob,
        previewUrl,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
      });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = () => {
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current);
      photoPreviewRef.current = null;
    }
    setPhotoData(null);
    setPhotoError('');
  };

  const handleCaptureLocation = () => {
    setLocationError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError(vt.record.locationError);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setLocationData({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy || 0),
          capturedAt: new Date().toISOString(),
        });
      },
      () => {
        setLocating(false);
        setLocationError(vt.record.locationError);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleSend = async () => {
    if (!recordedBlob || isSending) return;
    if (!consentChecked) {
      setConsentError(vt.record.consentRequiredError);
      onSpeak(vt.record.consentRequiredError, { force: true });
      return;
    }
    setConsentError('');
    setIsSending(true);
    try {
      await onSubmitVoice({
        blob: recordedBlob,
        mimeType: recordedMime,
        durationSec: recordedDurationSec,
        photo: photoData
          ? {
              blob: photoData.blob,
              mimeType: photoData.mimeType,
              sizeBytes: photoData.sizeBytes,
            }
          : null,
        location: locationData,
        urgency,
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Selected Summary Chips (Phone + Department Picture) */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onChangePhoneStep}
          className="flex items-center justify-between gap-2 rounded-2xl bg-white border-2 border-ukBorder hover:border-ukSaffron px-3 py-2.5 text-left shadow-sm"
        >
          <div className="min-w-0">
            <span className="block text-[11px] font-bold text-slate-600 uppercase">
              {vt.step1Short}
            </span>
            <span className="block font-mono text-xs sm:text-sm font-extrabold text-ukNavy truncate">
              {formatPhoneDisplay(phone)}
            </span>
          </div>
          <span className="text-[11px] font-extrabold text-ukSaffron shrink-0 underline">
            {vt.record.changeLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={onChangeDeptStep}
          className="flex items-center justify-between gap-2 rounded-2xl bg-white border-2 border-ukBorder hover:border-ukSaffron px-2.5 py-2 text-left shadow-sm"
        >
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={dept.image}
              alt={deptLabel}
              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
            />
            <span className="text-xs sm:text-sm font-extrabold text-ukNavy truncate">
              {deptLabel}
            </span>
          </div>
          <span className="text-[11px] font-extrabold text-ukSaffron shrink-0 underline">
            {vt.record.changeLabel}
          </span>
        </button>
      </div>

      {/* Heading + Speaker Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl border-2 border-slate-200 p-4 shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-ukNavy leading-snug">
            {phase === 'review' ? vt.record.reviewHeading : vt.record.heading}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {phase === 'review' ? vt.record.reviewSub : vt.record.sub}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onSpeak(phase === 'review' ? vt.record.reviewSpeak : vt.record.speakPrompt, { force: true })
          }
          className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-700 text-sky-950 font-extrabold text-sm shrink-0 shadow-sm"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
          <span>{vt.listenPrompt}</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl bg-amber-50 border-2 border-amber-500 px-4 py-2.5 text-sm font-bold text-amber-950"
        >
          <AlertCircle className="w-5 h-5 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {(phase === 'idle' || phase === 'recording') && (
        <VoiceMicStage
          phase={phase}
          recordMode={recordMode}
          onChangeRecordMode={setRecordMode}
          elapsedSec={elapsedSec}
          maxDurationSec={MAX_DURATION_SEC}
          levels={levels}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onTapToggle={handleTapToggle}
          onKeyDown={handleKeyDown}
          vt={vt}
        />
      )}

      {phase === 'review' && (
        <div className="bg-white rounded-3xl border-2 border-ukEmerald p-6 shadow-md space-y-5">
          <div className="flex items-center justify-center gap-3">
            <img
              src={dept.image}
              alt={deptLabel}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-ukBorder"
            />
            <div>
              <p className="text-base font-extrabold text-ukNavy">{deptLabel}</p>
              <p className="font-mono text-sm font-bold text-slate-600">
                {formatPhoneDisplay(phone)} • {formatDuration(recordedDurationSec)}
              </p>
            </div>
          </div>

          <VoiceAudioPlayer blob={recordedBlob} durationSec={recordedDurationSec} vt={vt} />

          <VoiceExtrasPanel
            photoRecommended={photoRecommended}
            photoData={photoData}
            photoBusy={photoBusy}
            photoError={photoError}
            cameraInputRef={cameraInputRef}
            galleryInputRef={galleryInputRef}
            onPhotoSelected={handlePhotoSelected}
            onRemovePhoto={handleRemovePhoto}
            locationData={locationData}
            locating={locating}
            locationError={locationError}
            onCaptureLocation={handleCaptureLocation}
            onRemoveLocation={() => setLocationData(null)}
            urgency={urgency}
            onChangeUrgency={setUrgency}
            vt={vt}
          />

          {/* Explicit Unchecked-by-Default DPDP Consent Box */}
          <div className="rounded-2xl bg-emerald-50/70 border-2 border-ukEmerald/60 p-3.5 space-y-2">
            <div className="flex items-start gap-2.5">
              <input
                id="voice-dpdp-consent"
                type="checkbox"
                checked={consentChecked}
                aria-required="true"
                aria-invalid={Boolean(consentError) || undefined}
                onChange={(e) => {
                  setConsentChecked(e.target.checked);
                  if (e.target.checked) setConsentError('');
                }}
                className="mt-1 h-5 w-5 rounded border-ukBorder accent-ukEmerald shrink-0"
              />
              <label htmlFor="voice-dpdp-consent" className="text-xs sm:text-sm font-semibold text-ukNavy leading-snug cursor-pointer flex-1">
                {vt.record.consentLabel}
              </label>
              <button
                type="button"
                onClick={() => onSpeak(vt.record.consentSpeak, { force: true })}
                aria-label={vt.record.consentSpeakAria}
                className="p-2 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-700 text-sky-950 shrink-0"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 pl-7">
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-ukEmerald underline"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{vt.record.privacyNoticeLink}</span>
              </button>
            </div>
            {consentError && (
              <p role="alert" className="text-xs font-bold text-rose-800 pl-7">
                {consentError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleRerecord}
              disabled={isSending}
              className="inline-flex items-center justify-center gap-2 py-4 px-4 rounded-2xl bg-rose-100 hover:bg-rose-200 border-2 border-rose-700 text-rose-950 font-extrabold text-base shadow-sm disabled:opacity-50"
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
              <span>{vt.record.rerecordBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleSend}
              disabled={isSending}
              className="inline-flex items-center justify-center gap-2 py-4 px-4 rounded-2xl bg-ukEmerald hover:bg-emerald-800 border-2 border-ukEmerald text-white font-extrabold text-base shadow-md disabled:opacity-60"
            >
              {isSending ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-5 h-5" aria-hidden="true" />
              )}
              <span>{isSending ? vt.record.sendingBtn : vt.record.sendBtn}</span>
            </button>
          </div>
        </div>
      )}

      {(phase === 'mic_denied' || phase === 'unsupported') && (
        <VoiceMicFallback phase={phase} onRetry={handleRetryMic} vt={vt} />
      )}

      <div className="flex justify-start">
        <button
          type="button"
          onClick={onChangeDeptStep}
          className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl border-2 border-ukBorder bg-white hover:bg-slate-100 text-ukNavy text-sm font-extrabold"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{vt.backBtn}</span>
        </button>
      </div>
    </div>
  );
}
