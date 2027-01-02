// Dedicated lazy-loaded `#live` route hosting Google Gemini Live 1 (default) with optional Gemini Live Duplex 1.
// Enforces explicit unchecked DPDP consent, displays "Not Always-On" warning, keeps camera strictly opt-in,
// renders a 3-row Rolling Captions panel, and provides graceful fallbacks to Call 1905 / #voice / #portals.

import React, { useEffect, useState } from 'react';
import {
  AudioLines,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Video,
  VideoOff,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
  Compass,
  FilePlus2,
  Wrench,
  Clock,
  Info,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { formatDuration } from '../../utils/shareLink';
import { isWebRtcLiveSupported, useLiveDuplexSession } from './useLiveDuplexSession';
import RollingCaptions from './RollingCaptions';

export default function LiveAssistantPage() {
  const { t, lang, complaints, navigateTo, setGrievanceTab } = useApp();
  const la = t.liveAgent;

  const [selectedModel, setSelectedModel] = useState('gemini-live-1');
  const [consentChecked, setConsentChecked] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const {
    status,
    errorCode,
    activeModel,
    muted,
    cameraActive,
    cameraError,
    cameraStoppedNotice,
    captions,
    toolEvents,
    savedDraft,
    suggestedSection,
    remainingSec,
    audioElementRef,
    videoPreviewRef,
    startSession,
    endSession,
    toggleMute,
    toggleCamera,
    clearCaptions,
  } = useLiveDuplexSession({ complaints, navigateTo, setGrievanceTab });

  const isBusy = status === 'connecting' || status === 'connected' || status === 'reconnecting' || status === 'standby';
  const isLive = status === 'connected' || status === 'standby' || status === 'reconnecting';
  const browserSupported = isWebRtcLiveSupported();

  const errorMessage = (() => {
    switch (errorCode) {
      case 'consent':
        return la.errorConsent;
      case 'mic_denied':
        return la.errorMicDenied;
      case 'rate_limited':
        return la.errorRateLimited;
      case 'not_configured':
        return la.errorNotConfigured;
      case 'backend_missing':
        return la.backendMissing;
      case 'offline':
        return la.offlineNotice;
      case 'unsupported':
        return la.unsupportedBrowser;
      case 'generic':
        return la.errorGeneric;
      default:
        return '';
    }
  })();

  const statusText = (() => {
    switch (status) {
      case 'connecting':
        return la.statusConnecting;
      case 'connected':
        return la.statusConnected;
      case 'reconnecting':
        return la.statusReconnecting;
      case 'standby':
        return la.statusStandby;
      case 'ended':
        return la.statusEnded;
      case 'error':
        return la.statusError;
      default:
        return la.statusIdle;
    }
  })();

  const handleOpenDraft = async () => {
    if (isBusy) {
      await endSession();
    }
    setGrievanceTab('register');
    navigateTo('home', { scrollTo: 'grievance-section' });
  };

  const handleOpenSuggestedSection = async () => {
    if (isBusy) {
      await endSession();
    }
    if (suggestedSection === 'track') {
      setGrievanceTab('track');
      navigateTo('home', { scrollTo: 'grievance-section' });
    } else if (suggestedSection === 'voice') {
      navigateTo('voice', { lang });
    } else if (suggestedSection === 'portals') {
      navigateTo('portals', { pillar: 'all' });
    } else {
      navigateTo('home');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Hidden audio element playing remote WebRTC voice output */}
      <audio ref={audioElementRef} autoPlay className="hidden" aria-hidden="true" />

      {/* Header Banner */}
      <section className="bg-white border-2 border-ukBorder rounded-2xl shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-ukEmerald text-ukEmerald text-xs font-extrabold">
              <AudioLines className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{la.betaBadge}</span>
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ukNavy leading-tight">
              {la.pageTitle}
            </h1>
            <p className="text-sm text-slate-700 leading-relaxed max-w-2xl">
              {la.subtitle}
            </p>
          </div>

          {/* Live Status Pill */}
          <div
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-extrabold border shrink-0 ${
              status === 'connected'
                ? 'bg-emerald-50 text-ukEmerald border-ukEmerald'
                : status === 'error'
                  ? 'bg-rose-50 text-rose-900 border-rose-700'
                  : status === 'connecting' || status === 'reconnecting'
                    ? 'bg-amber-50 text-amber-950 border-amber-700'
                    : 'bg-slate-100 text-ukNavy border-ukBorder'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                status === 'connected'
                  ? 'bg-ukEmerald animate-pulse motion-reduce:animate-none'
                  : status === 'connecting' || status === 'reconnecting'
                    ? 'bg-amber-600 animate-pulse motion-reduce:animate-none'
                    : status === 'error'
                      ? 'bg-rose-700'
                      : 'bg-slate-500'
              }`}
              aria-hidden="true"
            />
            <span>{statusText}</span>
          </div>
        </div>

        {/* Model Selector */}
        <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 max-w-md space-y-1">
            <label htmlFor="live-model-select" className="block text-xs font-extrabold text-ukNavy">
              {la.modelLabel}
            </label>
            <select
              id="live-model-select"
              value={selectedModel}
              disabled={isBusy}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-ukBorder bg-white text-sm font-semibold text-ukNavy disabled:opacity-60"
            >
              <option value="gemini-live-1">{la.modelLive1Option}</option>
              <option value="gemini-live-duplex-1">{la.modelDuplexOption}</option>
            </select>
          </div>

          {remainingSec !== null && isLive && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-bold text-ukNavy">
              <Clock className="w-3.5 h-3.5 text-ukSaffron" aria-hidden="true" />
              <span>
                {la.timeRemainingLabel}: {formatDuration(remainingSec)}
              </span>
            </div>
          )}
        </div>

        {selectedModel === 'gemini-live-duplex-1' && lang !== 'en' && (
          <p className="rounded-xl bg-sky-50 border border-sky-300 px-3.5 py-2.5 text-xs font-semibold text-sky-950 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-800" aria-hidden="true" />
            <span>{la.englishNote}</span>
          </p>
        )}
      </section>

      {/* Availability / Offline Notices */}
      {!browserSupported && (
        <div role="alert" className="rounded-2xl bg-amber-50 border-2 border-amber-700 p-4 text-sm text-amber-950 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{la.unsupportedBrowser}</span>
        </div>
      )}
      {!isSupabaseConfigured && (
        <div role="status" className="rounded-2xl bg-amber-50 border-2 border-amber-700 p-4 text-sm text-amber-950 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{la.backendMissing}</span>
        </div>
      )}
      {!isOnline && (
        <div role="alert" className="rounded-2xl bg-rose-50 border-2 border-rose-700 p-4 text-sm text-rose-900 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{la.offlineNotice}</span>
        </div>
      )}
      {errorMessage && (
        <div role="alert" className="rounded-2xl bg-rose-50 border-2 border-rose-700 p-4 text-sm font-bold text-rose-900 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Privacy & DPDP Consent Card + Call Controls */}
      <section className="bg-white border-2 border-ukBorder rounded-2xl shadow-sm p-5 space-y-4">
        <div className="rounded-xl bg-amber-50 border border-amber-400 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-800" aria-hidden="true" />
          <div>
            <p className="font-extrabold">{la.privacyWarningTitle}</p>
            <p className="mt-0.5 leading-relaxed">{la.privacyWarningBody}</p>
          </div>
        </div>

        {!isBusy && (
          <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-ukBorder cursor-pointer">
            <input
              id="live-dpdp-consent"
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-1 w-4 h-4 accent-ukEmerald shrink-0"
            />
            <span className="text-xs sm:text-sm font-semibold text-slate-900 leading-relaxed">
              {la.consentLabel}
            </span>
          </label>
        )}

        {/* Primary Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {!isBusy ? (
            <button
              type="button"
              disabled={!consentChecked || !browserSupported || !isOnline}
              onClick={() =>
                startSession({
                  model: selectedModel,
                  lang,
                  consentGranted: consentChecked,
                })
              }
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-ukEmerald hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-sm transition-colors"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>{la.startBtn}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMute}
                aria-pressed={muted}
                disabled={!isLive}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-sm border shadow-sm disabled:opacity-50 ${
                  muted
                    ? 'bg-amber-100 text-amber-950 border-amber-700'
                    : 'bg-white text-ukNavy border-ukBorder hover:bg-slate-50'
                }`}
              >
                {muted ? <MicOff className="w-4 h-4" aria-hidden="true" /> : <Mic className="w-4 h-4" aria-hidden="true" />}
                <span>{muted ? la.unmuteBtn : la.muteBtn}</span>
              </button>

              <button
                type="button"
                onClick={toggleCamera}
                aria-pressed={cameraActive}
                disabled={!isLive}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-sm border shadow-sm disabled:opacity-50 ${
                  cameraActive
                    ? 'bg-sky-100 text-sky-950 border-sky-700'
                    : 'bg-white text-ukNavy border-ukBorder hover:bg-slate-50'
                }`}
              >
                {cameraActive ? <VideoOff className="w-4 h-4" aria-hidden="true" /> : <Video className="w-4 h-4" aria-hidden="true" />}
                <span>{cameraActive ? la.cameraOffBtn : la.cameraOnBtn}</span>
              </button>

              <button
                type="button"
                onClick={endSession}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-sm shadow-sm"
              >
                <PhoneOff className="w-4 h-4" aria-hidden="true" />
                <span>{la.endBtn}</span>
              </button>
            </>
          )}

          {activeModel && isBusy && (
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-300">
              {activeModel}
            </span>
          )}
        </div>

        {/* Opt-in 1 FPS Camera Preview */}
        {cameraActive && (
          <div className="rounded-xl border-2 border-sky-700 bg-sky-50 p-3 flex flex-col sm:flex-row items-center gap-3">
            <video
              ref={videoPreviewRef}
              muted
              playsInline
              autoPlay
              className="w-48 h-28 object-cover rounded-lg bg-slate-900 border border-sky-700 shrink-0"
            />
            <p className="text-xs font-semibold text-sky-950 leading-relaxed">
              {la.cameraWarning}
            </p>
          </div>
        )}
        {!cameraActive && cameraError === 'camera_denied' && (
          <p role="alert" className="text-xs font-bold text-rose-900 bg-rose-50 border border-rose-700 rounded-xl px-3 py-2">
            {la.cameraDenied}
          </p>
        )}
        {!cameraActive && !cameraError && cameraStoppedNotice && (
          <p role="status" className="text-xs font-semibold text-slate-700">
            {la.cameraStoppedNote}
          </p>
        )}

        <p className="text-[11px] text-slate-600 leading-relaxed">{la.synthIdNote}</p>
      </section>

      {/* Pre-filled Grievance Draft Banner (Never Auto-Submitted) */}
      {savedDraft && (
        <section
          role="status"
          className="rounded-2xl bg-emerald-50 border-2 border-ukEmerald p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-ukEmerald shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs sm:text-sm text-emerald-950">
              <p className="font-extrabold">{la.draftReadyTitle}</p>
              <p className="mt-0.5">{la.draftReadyBody}</p>
              <p className="mt-1 font-semibold">
                {savedDraft.district} • {savedDraft.categoryId} — {savedDraft.subject}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleOpenDraft}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-xs font-extrabold shrink-0"
          >
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            <span>{la.openDraftBtn}</span>
          </button>
        </section>
      )}

      {/* Suggested Navigation Banner */}
      {suggestedSection && (
        <section className="rounded-2xl bg-sky-50 border border-sky-700 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-ukNavy">
            <Compass className="w-4 h-4 text-sky-800 shrink-0" aria-hidden="true" />
            <span>
              {la.navigateReadyTitle}: <span className="font-mono">{suggestedSection}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={handleOpenSuggestedSection}
            className="px-3.5 py-1.5 rounded-lg bg-ukNavy text-white text-xs font-extrabold shrink-0"
          >
            {la.openSectionBtn}
          </button>
        </section>
      )}

      {/* 3-Row Rolling Captions */}
      <RollingCaptions captions={captions} onClear={clearCaptions} la={la} />

      {/* Tool Activity Log */}
      {toolEvents.length > 0 && (
        <section className="bg-white border border-ukBorder rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-ukNavy uppercase tracking-wide">
            <Wrench className="w-3.5 h-3.5 text-ukSaffron" aria-hidden="true" />
            <span>{la.toolActivityTitle}</span>
          </div>
          <ul className="flex flex-wrap gap-2">
            {toolEvents.map((ev) => (
              <li
                key={ev.id}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  ev.state === 'error'
                    ? 'bg-rose-50 text-rose-900 border-rose-700'
                    : ev.state === 'done'
                      ? 'bg-emerald-50 text-ukEmerald border-ukEmerald'
                      : 'bg-amber-50 text-amber-950 border-amber-700'
                }`}
              >
                {la.toolLabels?.[ev.name] || ev.name} ({la.toolStates?.[ev.state] || ev.state})
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Always-Available Non-AI Fallback Links */}
      <section className="bg-slate-50 border border-slate-300 rounded-2xl p-4 flex flex-wrap items-center justify-center gap-2.5">
        <a
          href="tel:1905"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-xs font-extrabold"
        >
          <PhoneCall className="w-4 h-4" aria-hidden="true" />
          <span>{la.fallbackCallBtn}</span>
        </a>
        <button
          type="button"
          onClick={() => navigateTo('voice', { lang })}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-orange-50 border border-ukBorder text-ukNavy text-xs font-extrabold"
        >
          <Mic className="w-4 h-4 text-ukSaffron" aria-hidden="true" />
          <span>{la.fallbackVoiceBtn}</span>
        </button>
        <button
          type="button"
          onClick={() => navigateTo('portals', { pillar: 'all' })}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-orange-50 border border-ukBorder text-ukNavy text-xs font-extrabold"
        >
          <Compass className="w-4 h-4 text-ukSaffron" aria-hidden="true" />
          <span>{la.fallbackPortalsBtn}</span>
        </button>
      </section>
    </div>
  );
}
