// Step 3 of Voice Complaint Page: WhatsApp-style Hold-to-Record (max 60s) with live audio bars,
// accessible Space/Enter keyboard fallback, Play/Re-record/Send review screen, and Call 1905 mic-denied fallback.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneCall,
  RotateCcw,
  Send,
  Volume2,
  ArrowLeft,
  AlertCircle,
  Loader2,
  Camera,
  ImagePlus,
  MapPin,
  X,
  Home,
  Users,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { getVoiceDepartmentById, isPhotoRecommendedForDept } from '../../data/voiceDepartments';
import { formatDuration, formatPhoneDisplay } from '../../utils/shareLink';
import { compressPhotoFile, formatFileSize } from '../../utils/imageCompress';
import { stopSpeech } from '../../utils/speech';
import VoiceAudioPlayer from './VoiceAudioPlayer';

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

  const [elapsedSec, setElapsedSec] = useState(0);
  const [levels, setLevels] = useState([0.15, 0.2, 0.25, 0.2, 0.15, 0.25, 0.15]);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [recordedMime, setRecordedMime] = useState('audio/webm');
  const [recordedDurationSec, setRecordedDurationSec] = useState(0);
  const [notice, setNotice] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Optional edge-over-phone-call attachments on the Review screen
  const [photoData, setPhotoData] = useState(null); // { blob, previewUrl, mimeType, sizeBytes }
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [locationData, setLocationData] = useState(null); // { lat, lng, accuracyM, capturedAt }
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [urgency, setUrgency] = useState('one'); // 'one' | 'many' | 'urgent'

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
      // Waveform visualization is optional; recording still works without it
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (phase === 'recording' || phase === 'review' || isSending) return;
    stopSpeech(); // Never let TTS bleed into the citizen's microphone
    setNotice('');
    cancelledTooShortRef.current = false;
    maxReachedRef.current = false;
    isHoldingRef.current = true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // If user released button while the permission dialog was open
      if (!isHoldingRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new window.MediaRecorder(stream, { mimeType })
        : new window.MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      const effectiveMime = recorder.mimeType || mimeType || 'audio/webm';

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const totalSec = Math.max(1, Math.min(MAX_DURATION_SEC, Math.round((Date.now() - startTimeRef.current) / 1000)));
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
        if (maxReachedRef.current) {
          setNotice(vt.record.maxReachedMsg);
        }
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
    startRecording();
  };

  const handlePointerUp = () => {
    if (phase === 'recording' || isHoldingRef.current) {
      stopRecording();
    }
  };

  // Accessible keyboard toggle (Space / Enter) for users who cannot press-and-hold with a pointer
  const handleKeyDown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      if (phase === 'recording') {
        stopRecording();
      } else if (phase === 'idle') {
        startRecording();
      }
    }
  };

  const handleRerecord = () => {
    setRecordedBlob(null);
    setRecordedDurationSec(0);
    setElapsedSec(0);
    setNotice('');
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
    setPhotoBusy(true);
    try {
      const result = await compressPhotoFile(file);
      if (!result.ok) {
        setPhotoError(vt.record.photoError);
        return;
      }
      if (photoPreviewRef.current) {
        URL.revokeObjectURL(photoPreviewRef.current);
      }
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

  // Circular countdown ring geometry
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(1, elapsedSec / MAX_DURATION_SEC));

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

      {/* Heading + Speaker button */}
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

      {/* Main Recording / Review / Fallback Stage */}
      {(phase === 'idle' || phase === 'recording') && (
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-8 shadow-md flex flex-col items-center gap-5 select-none">
          {/* Timer + Max Badge */}
          <div className="flex items-center gap-3">
            <span
              className={`font-mono text-2xl font-extrabold px-4 py-1 rounded-full border-2 ${
                phase === 'recording'
                  ? 'bg-rose-100 border-rose-700 text-rose-900'
                  : 'bg-slate-100 border-slate-300 text-ukNavy'
              }`}
            >
              {formatDuration(elapsedSec)} / {formatDuration(MAX_DURATION_SEC)}
            </span>
          </div>

          {/* Giant Hold-to-Record Red Mic with SVG Progress Ring */}
          <div className="relative w-48 h-48 flex items-center justify-center">
            <svg
              className="absolute inset-0 w-48 h-48 -rotate-90 pointer-events-none"
              viewBox="0 0 192 192"
              aria-hidden="true"
            >
              <circle
                cx="96"
                cy="96"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="10"
              />
              <circle
                cx="96"
                cy="96"
                r={radius}
                fill="none"
                stroke={phase === 'recording' ? '#BE123C' : '#BF360C'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-200"
              />
            </svg>

            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleKeyDown}
              aria-pressed={phase === 'recording'}
              aria-label={phase === 'recording' ? vt.record.recordingNow : vt.record.holdToRecord}
              style={{ touchAction: 'none' }}
              className={`relative w-36 h-36 rounded-full flex flex-col items-center justify-center gap-1 text-white font-extrabold shadow-xl border-4 border-white transition-transform ${
                phase === 'recording'
                  ? 'bg-rose-700 scale-110 ring-8 ring-rose-300/70'
                  : 'bg-rose-600 hover:bg-rose-700 active:scale-105'
              }`}
            >
              <Mic className={`w-14 h-14 ${phase === 'recording' ? 'animate-pulse motion-reduce:animate-none' : ''}`} aria-hidden="true" />
            </button>
          </div>

          {/* Live Volume Waveform Bars */}
          <div className="h-10 flex items-center justify-center gap-1.5" aria-hidden="true">
            {levels.map((lvl, i) => (
              <span
                key={i}
                className={`w-2 rounded-full transition-all duration-100 ${
                  phase === 'recording' ? 'bg-rose-600' : 'bg-slate-300'
                }`}
                style={{ height: `${Math.round((phase === 'recording' ? lvl : 0.18) * 38)}px` }}
              />
            ))}
          </div>

          <div className="text-center space-y-1">
            <p className={`text-lg font-extrabold ${phase === 'recording' ? 'text-rose-800' : 'text-ukNavy'}`}>
              {phase === 'recording' ? vt.record.recordingNow : vt.record.holdToRecord}
            </p>
            <p className="text-xs text-slate-600 font-semibold">
              {vt.record.maxTimeLabel} • {vt.record.keyboardHint}
            </p>
          </div>
        </div>
      )}

      {/* Review Screen: Play / Re-record / Green Send */}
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

          <VoiceAudioPlayer
            blob={recordedBlob}
            durationSec={recordedDurationSec}
            vt={vt}
          />

          {/* Optional Extras: Photo + GPS Location Pin + 3-Icon Urgency */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-ukNavy">
              {vt.record.extrasHeading}
            </p>

            {/* Photo & GPS Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Optional Photo Block */}
              <div
                className={`rounded-2xl p-3 border-2 space-y-2.5 ${
                  photoRecommended
                    ? 'bg-amber-50 border-amber-400'
                    : 'bg-white border-ukBorder'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ukNavy">
                    <Camera className="w-4 h-4 text-ukSaffron shrink-0" aria-hidden="true" />
                    <span>{vt.record.photoLabel}</span>
                  </span>
                  {photoRecommended && !photoData && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-200 text-amber-950">
                      {vt.record.photoRecommended}
                    </span>
                  )}
                </div>

                {/* Hidden camera & gallery inputs */}
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelected}
                  className="hidden"
                  data-testid="voice-camera-input"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelected}
                  className="hidden"
                  data-testid="voice-gallery-input"
                />

                {photoData ? (
                  <div className="flex items-center gap-3 bg-white rounded-xl border border-ukEmerald p-2">
                    <img
                      src={photoData.previewUrl}
                      alt={vt.record.photoLabel}
                      className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ukEmerald">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{vt.record.photoLabel}</span>
                      </span>
                      <span className="block text-[11px] font-mono font-bold text-slate-600">
                        {formatFileSize(photoData.sizeBytes)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      aria-label={vt.record.photoRemoveAria}
                      className="w-9 h-9 rounded-full bg-rose-100 hover:bg-rose-200 border border-rose-700 text-rose-950 flex items-center justify-center shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-xs font-extrabold shadow-sm disabled:opacity-60"
                    >
                      {photoBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Camera className="w-4 h-4 text-ukSaffronLight" aria-hidden="true" />
                      )}
                      <span>{photoBusy ? vt.record.photoCompressing : vt.record.takePhotoBtn}</span>
                    </button>
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-ukBorder text-ukNavy text-xs font-bold shrink-0"
                    >
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                      <span>{vt.record.galleryBtn}</span>
                    </button>
                  </div>
                )}

                {photoError && (
                  <p role="alert" className="text-[11px] font-bold text-rose-800">
                    {photoError}
                  </p>
                )}
              </div>

              {/* Optional GPS Location Block */}
              <div className="rounded-2xl p-3 border-2 border-ukBorder bg-white space-y-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ukNavy">
                  <MapPin className="w-4 h-4 text-ukEmerald shrink-0" aria-hidden="true" />
                  <span>{vt.record.locationLabel}</span>
                </span>

                {locationData ? (
                  <div className="flex items-center justify-between gap-2 bg-emerald-50 rounded-xl border border-ukEmerald px-3 py-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ukEmerald">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{vt.record.locationAdded}</span>
                      </span>
                      <span className="block text-[11px] font-mono font-bold text-slate-700 truncate">
                        {locationData.lat.toFixed(4)}, {locationData.lng.toFixed(4)}
                        {locationData.accuracyM > 0 ? ` (±${locationData.accuracyM}m)` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLocationData(null)}
                      aria-label={vt.record.locationRemoveAria}
                      className="w-8 h-8 rounded-full bg-white hover:bg-rose-100 border border-rose-700 text-rose-950 flex items-center justify-center shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleCaptureLocation}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-ukEmerald text-emerald-950 text-xs font-extrabold disabled:opacity-60"
                  >
                    {locating ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <MapPin className="w-4 h-4 text-ukEmerald" aria-hidden="true" />
                    )}
                    <span>{locating ? vt.record.locatingBtn : vt.record.addLocationBtn}</span>
                  </button>
                )}

                {locationError && (
                  <p role="alert" className="text-[11px] font-bold text-rose-800">
                    {locationError}
                  </p>
                )}
              </div>
            </div>

            {/* 3-Icon Urgency Picker */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-ukNavy">{vt.record.urgencyLabel}</p>
              <div
                role="radiogroup"
                aria-label={vt.record.urgencyLabel}
                className="grid grid-cols-3 gap-2"
              >
                {[
                  {
                    id: 'one',
                    label: vt.record.urgencyOne,
                    Icon: Home,
                    activeClass: 'bg-sky-100 border-sky-700 text-sky-950 ring-2 ring-sky-700/30',
                    iconColor: 'text-sky-800',
                  },
                  {
                    id: 'many',
                    label: vt.record.urgencyMany,
                    Icon: Users,
                    activeClass: 'bg-amber-100 border-amber-600 text-amber-950 ring-2 ring-amber-600/30',
                    iconColor: 'text-amber-800',
                  },
                  {
                    id: 'urgent',
                    label: vt.record.urgencyUrgent,
                    Icon: AlertTriangle,
                    activeClass: 'bg-rose-100 border-rose-700 text-rose-950 ring-2 ring-rose-700/30',
                    iconColor: 'text-rose-800',
                  },
                ].map(({ id, label, Icon, activeClass, iconColor }) => {
                  const active = urgency === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setUrgency(id)}
                      className={`rounded-xl border-2 px-2 py-2.5 flex flex-col items-center justify-center gap-1 text-center text-xs font-extrabold transition-all ${
                        active ? activeClass : 'bg-white border-ukBorder text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${active ? iconColor : 'text-slate-600'}`} aria-hidden="true" />
                      <span className="leading-tight">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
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

      {/* Graceful Mic Blocked / Unsupported Browser Fallback */}
      {(phase === 'mic_denied' || phase === 'unsupported') && (
        <div
          role="alert"
          className="bg-rose-50 rounded-3xl border-2 border-rose-700 p-6 sm:p-8 text-center space-y-4 shadow-sm"
        >
          <div className="w-16 h-16 rounded-full bg-rose-100 border-2 border-rose-700 flex items-center justify-center mx-auto">
            <MicOff className="w-8 h-8 text-rose-800" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-extrabold text-rose-950">
            {phase === 'unsupported' ? vt.record.micUnsupportedTitle : vt.record.micDeniedTitle}
          </h2>
          <p className="text-sm font-medium text-rose-900 max-w-md mx-auto">
            {phase === 'unsupported' ? vt.record.micUnsupportedDesc : vt.record.micDeniedDesc}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href="tel:1905"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-ukEmerald hover:bg-emerald-800 text-white font-extrabold text-base shadow-md"
            >
              <PhoneCall className="w-5 h-5" aria-hidden="true" />
              <span>{vt.call1905}</span>
            </a>
            {phase === 'mic_denied' && (
              <button
                type="button"
                onClick={handleRetryMic}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white hover:bg-slate-100 border-2 border-ukBorder text-ukNavy font-extrabold text-sm"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>{vt.record.retryMicBtn}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Back Navigation */}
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
