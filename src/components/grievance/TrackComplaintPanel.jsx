// Complaint lookup with privacy gate (Ticket ID + last 4 mobile digits for non-demo tickets),
// sample-only quick chips, SLA & escalation badges, status history audit trail, re-open flow,
// real photo preview for form uploads, and spoken status readout.

import React, { useState } from 'react';
import {
  Search,
  CheckCircle2,
  Star,
  Building2,
  MapPin,
  Clock,
  Paperclip,
  AlertCircle,
  Mic,
  Sunrise,
  ExternalLink,
  AlertTriangle,
  Users,
  Lock,
  RotateCcw,
  Volume2,
  History,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getDistrictDisplay, getDepartmentDisplay } from '../../data/complaints';
import { getBlockDisplay, getSlaStatus } from '../../data/uttarakhandLocations';
import { VOICE_TRANSLATIONS } from '../../data/voiceTranslations';
import { isSameMobileLast4, isValidCoordinates, maskPhone } from '../../utils/shareLink';
import { isSpeechSupported, speakText } from '../../utils/speech';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { trackComplaintRemote, reopenComplaintRemote } from '../../services/apiAdapter';
import VoiceAudioPlayer from '../voice/VoiceAudioPlayer';
import VoicePhotoViewer from '../voice/VoicePhotoViewer';
import PdfAttachmentLink from '../common/PdfAttachmentLink';

export default function TrackComplaintPanel() {
  const {
    t,
    lang,
    isDevanagari,
    complaints,
    trackedId,
    setTrackedId,
    reopenComplaint,
    applyRemoteComplaintUpdate,
    setActiveModal,
  } = useApp();
  const vt = VOICE_TRANSLATIONS[lang] || VOICE_TRANSLATIONS.en;

  const [trackInput, setTrackInput] = useState(trackedId);
  const [last4Input, setLast4Input] = useState('');
  const [verifiedIds, setVerifiedIds] = useState(() => new Set());
  const [verifyError, setVerifyError] = useState('');
  const [remoteState, setRemoteState] = useState({ id: '', status: 'idle', complaint: null }); // 'idle'|'loading'|'ok'|'verification_required'|'locked'|'not_found'
  const [reopenBusy, setReopenBusy] = useState(false);

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenError, setReopenError] = useState('');
  const [prevTrackedId, setPrevTrackedId] = useState(trackedId);

  // Sync local input & transient UI state when another button selects a different complaint
  if (trackedId !== prevTrackedId) {
    setPrevTrackedId(trackedId);
    setTrackInput(trackedId);
    setVerifyError('');
    setReopenOpen(false);
    setReopenReason('');
    setReopenError('');
    if (remoteState.id !== trackedId) {
      setRemoteState({ id: '', status: 'idle', complaint: null });
    }
  }

  const sampleChips = complaints.filter((c) => Boolean(c.isDemoSample));

  const runRemoteLookup = async (ticketId, last4 = '') => {
    const upper = String(ticketId || '').trim().toUpperCase();
    if (!isSupabaseConfigured || !upper) return;
    setRemoteState({ id: upper, status: 'loading', complaint: null });
    const res = await trackComplaintRemote(upper, last4);
    if (res.status === 'ok' && res.complaint) {
      setRemoteState({ id: upper, status: 'ok', complaint: res.complaint });
      setVerifiedIds((prev) => new Set(prev).add(res.complaint.id));
      setVerifyError('');
    } else if (res.status === 'verification_required') {
      setRemoteState({ id: upper, status: 'verification_required', complaint: null });
      setVerifyError('');
    } else if (res.status === 'invalid_last4') {
      setRemoteState({ id: upper, status: 'verification_required', complaint: null });
      setVerifyError(
        `${t.grievanceExtra.verifyGateError}${
          typeof res.remainingAttempts === 'number'
            ? (isDevanagari
                ? ` (${res.remainingAttempts} प्रयास शेष)`
                : ` (${res.remainingAttempts} attempt(s) left)`)
            : ''
        }`
      );
    } else if (res.status === 'locked') {
      setRemoteState({ id: upper, status: 'locked', complaint: null });
      setVerifyError(
        isDevanagari
          ? 'बहुत अधिक गलत प्रयास। कृपया 15 मिनट बाद पुनः प्रयास करें।'
          : 'Too many wrong attempts. This ticket lookup is temporarily locked for 15 minutes.'
      );
    } else if (res.status === 'not_found') {
      setRemoteState({ id: upper, status: 'not_found', complaint: null });
    } else {
      // Offline / unreachable — fall back seamlessly to local state
      setRemoteState({ id: '', status: 'idle', complaint: null });
    }
  };

  const handleTrackSearch = async (e) => {
    e.preventDefault();
    setVerifyError('');
    const rawQuery = trackInput.trim();
    if (!rawQuery) return;

    const lowerQuery = rawQuery.toLowerCase();
    const found = complaints.find((c) => c.id.toLowerCase() === lowerQuery);
    const targetId = found ? found.id : rawQuery.toUpperCase();
    setTrackedId(targetId);

    if (isSupabaseConfigured) {
      await runRemoteLookup(targetId, last4Input.trim());
      return;
    }

    if (found && !found.isDemoSample && last4Input.trim().length === 4) {
      if (isSameMobileLast4(found.mobile, last4Input)) {
        setVerifiedIds((prev) => new Set(prev).add(found.id));
      } else {
        setVerifyError(t.grievanceExtra.verifyGateError);
      }
    }
  };

  const localMatch = complaints.find(
    (c) => c.id.toLowerCase() === trackedId.toLowerCase()
  );
  const usingRemoteMatch =
    isSupabaseConfigured &&
    remoteState.id.toLowerCase() === trackedId.toLowerCase() &&
    remoteState.status === 'ok' &&
    remoteState.complaint;
  const isRemoteNotFound =
    isSupabaseConfigured &&
    remoteState.id.toLowerCase() === trackedId.toLowerCase() &&
    remoteState.status === 'not_found' &&
    !(localMatch && localMatch.synced === false);
  const activeComplaint = usingRemoteMatch
    ? remoteState.complaint
    : isRemoteNotFound
      ? null
      : localMatch;

  const isRemoteLocked =
    isSupabaseConfigured &&
    remoteState.id.toLowerCase() === trackedId.toLowerCase() &&
    remoteState.status === 'locked';
  const isRemoteGate =
    isSupabaseConfigured &&
    remoteState.id.toLowerCase() === trackedId.toLowerCase() &&
    remoteState.status === 'verification_required';
  const isRemoteLoading =
    isSupabaseConfigured &&
    remoteState.id.toLowerCase() === trackedId.toLowerCase() &&
    remoteState.status === 'loading';

  const isUnlocked = Boolean(
    !isRemoteLocked &&
      !isRemoteGate &&
      activeComplaint &&
      (usingRemoteMatch || activeComplaint.isDemoSample || verifiedIds.has(activeComplaint.id))
  );

  const handleVerifyGate = async (e) => {
    e.preventDefault();
    const targetId = activeComplaint?.id || trackedId;
    if (!targetId) return;

    if (isSupabaseConfigured) {
      await runRemoteLookup(targetId, last4Input.trim());
      return;
    }

    if (!activeComplaint) return;
    if (isSameMobileLast4(activeComplaint.mobile, last4Input)) {
      setVerifiedIds((prev) => new Set(prev).add(activeComplaint.id));
      setVerifyError('');
    } else {
      setVerifyError(t.grievanceExtra.verifyGateError);
    }
  };

  const stages = [
    { num: 1, label: t.grievance.stage1 },
    { num: 2, label: t.grievance.stage2 },
    { num: 3, label: t.grievance.stage3 },
    { num: 4, label: t.grievance.stage4 },
  ];

  const renderSlaBadge = (item) => {
    const sla = getSlaStatus(item.slaDueAt, item.stage);
    if (sla.state === 'resolved' || sla.state === 'none') return null;
    if (sla.state === 'overdue') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-700">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t.grievanceExtra.slaOverdue} {sla.daysDelta} {t.grievanceExtra.slaDaysWord}</span>
        </span>
      );
    }
    if (sla.state === 'due_soon') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-600">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t.grievanceExtra.slaDueSoon} {sla.daysDelta} {t.grievanceExtra.slaHoursWord}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-ukEmerald border border-ukEmerald">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{t.grievanceExtra.slaOnTrack} {sla.daysDelta} {t.grievanceExtra.slaDaysWord}</span>
      </span>
    );
  };

  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-sm space-y-6">
      {/* Search Bar: Ticket ID + optional Last-4 Mobile Digits */}
      <form onSubmit={handleTrackSearch} className="flex flex-col md:flex-row gap-3">
        <label htmlFor="track-id-input" className="sr-only">
          {t.grievance.trackPlaceholder}
        </label>
        <input
          id="track-id-input"
          type="text"
          value={trackInput}
          onChange={(e) => setTrackInput(e.target.value)}
          placeholder="UK-1905-2026-XXXXXX"
          className="flex-1 rounded-xl border border-ukBorder bg-white px-4 py-3 text-sm font-mono font-medium text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
        />
        <label htmlFor="track-last4-input" className="sr-only">
          {t.grievanceExtra.verifyLast4Label}
        </label>
        <input
          id="track-last4-input"
          type="text"
          inputMode="numeric"
          maxLength={4}
          value={last4Input}
          onChange={(e) => {
            setLast4Input(e.target.value.replace(/\D/g, '').slice(0, 4));
            if (verifyError) setVerifyError('');
          }}
          placeholder={t.grievanceExtra.verifyLast4Placeholder}
          className="md:w-44 rounded-xl border border-ukBorder bg-white px-4 py-3 text-sm font-mono font-medium text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-sm font-bold shrink-0"
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          <span>{t.grievance.trackBtn}</span>
        </button>
      </form>

      {/* One-Click Sample Demo Chips ONLY (never expose real citizen tickets publicly) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600">{t.grievance.sampleChipsLabel}</span>
          {sampleChips.map((item) => {
            const isSelected = item.id.toLowerCase() === trackedId.toLowerCase();
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTrackedId(item.id);
                  setTrackInput(item.id);
                }}
                aria-pressed={isSelected}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono font-bold border ${
                  isSelected
                    ? 'bg-ukSaffron text-white border-ukSaffron shadow-sm'
                    : 'bg-white text-ukNavy border-ukBorder hover:border-ukSaffron hover:bg-orange-50'
                }`}
              >
                {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>
                  {item.id} ({getDistrictDisplay(item.district, isDevanagari)})
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] font-medium text-slate-600">{t.grievanceExtra.sampleChipsNote}</p>
      </div>

      {/* Complaint Detail / Privacy Gate / Not Found */}
      {isRemoteLoading ? (
        <div role="status" className="bg-white rounded-2xl border border-ukBorder p-8 text-center text-sm font-bold text-ukNavy">
          {isDevanagari ? 'सर्वर से स्थिति लोड हो रही है…' : 'Fetching ticket status from Supabase…'}
        </div>
      ) : (isRemoteGate || isRemoteLocked || (activeComplaint && !isUnlocked)) ? (
        <form
          onSubmit={handleVerifyGate}
          className="bg-white rounded-2xl border-2 border-ukNavy p-6 shadow-sm space-y-4 max-w-xl"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 text-ukSaffron flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ukNavy">{t.grievanceExtra.verifyGateTitle}</h3>
              <p className="text-xs sm:text-sm text-slate-700 mt-0.5">
                {t.grievanceExtra.verifyGateText}{' '}
                <strong className="font-mono text-ukSaffron">{activeComplaint?.id || trackedId}</strong>.
              </p>
            </div>
          </div>

          {verifyError && (
            <p role="alert" className="text-xs font-bold text-rose-800 bg-rose-50 border border-rose-300 px-3 py-2 rounded-lg">
              {verifyError}
            </p>
          )}

          {!isRemoteLocked && (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="gate-last4-input" className="sr-only">
                {t.grievanceExtra.verifyLast4Label}
              </label>
              <input
                id="gate-last4-input"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={last4Input}
                onChange={(e) => {
                  setLast4Input(e.target.value.replace(/\D/g, '').slice(0, 4));
                  if (verifyError) setVerifyError('');
                }}
                placeholder={t.grievanceExtra.verifyLast4Placeholder}
                className="flex-1 rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-sm font-bold shrink-0"
              >
                {t.grievanceExtra.verifyGateBtn}
              </button>
            </div>
          )}
        </form>
      ) : activeComplaint ? (() => {
        const displaySubject =
          isDevanagari && activeComplaint.hi ? activeComplaint.hi.subject : activeComplaint.subject;
        const displayDescription =
          isDevanagari && activeComplaint.hi ? activeComplaint.hi.description : activeComplaint.description;
        const displayFiledDate =
          isDevanagari && activeComplaint.hi ? activeComplaint.hi.filedDate : activeComplaint.filedDate;
        const displayOfficerNote =
          isDevanagari && activeComplaint.hi ? activeComplaint.hi.officerNote : activeComplaint.officerNote;
        const currentStageLabel = stages.find((s) => s.num === activeComplaint.stage)?.label || stages[0].label;

        const handleListenStatus = () => {
          speakText(
            `${displaySubject}. ${currentStageLabel}. ${t.grievanceExtra.latestUpdate} ${displayOfficerNote}`,
            lang
          );
        };

        const handleReopenSubmit = async (e) => {
          e.preventDefault();
          setReopenError('');
          if (isSupabaseConfigured && !activeComplaint.isDemoSample && (usingRemoteMatch || activeComplaint.synced)) {
            if (last4Input.trim().length !== 4) {
              setReopenError(t.grievanceExtra.verifyGateError);
              return;
            }
            setReopenBusy(true);
            try {
              const res = await reopenComplaintRemote(activeComplaint.id, last4Input.trim(), reopenReason);
              if (res.status === 'ok' && res.complaint) {
                setRemoteState({ id: activeComplaint.id, status: 'ok', complaint: res.complaint });
                applyRemoteComplaintUpdate(res.complaint);
                setReopenOpen(false);
                setReopenReason('');
                return;
              }
              setReopenError(
                res.status === 'locked'
                  ? (isDevanagari
                      ? 'बहुत अधिक गलत प्रयास। कृपया 15 मिनट बाद पुनः प्रयास करें।'
                      : 'Too many wrong attempts. Temporarily locked for 15 minutes.')
                  : (isDevanagari
                      ? `सर्वर पर शिकायत पुनः नहीं खोली जा सकी (${res.error || res.status || 'error'})।`
                      : `Could not re-open complaint on server (${res.error || res.status || 'error'}).`)
              );
              return;
            } finally {
              setReopenBusy(false);
            }
          }
          if (isSupabaseConfigured && activeComplaint.isDemoSample) {
            setReopenError(
              isDevanagari
                ? 'सैंपल डेमो शिकायतें पुनः नहीं खोली जा सकतीं।'
                : 'Sample demo complaints cannot be re-opened on the server.'
            );
            return;
          }
          reopenComplaint(activeComplaint.id, reopenReason);
          setReopenOpen(false);
          setReopenReason('');
        };

        return (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-sm font-extrabold text-ukSaffron bg-orange-50 px-2.5 py-0.5 rounded border border-ukSaffron">
                    {activeComplaint.id}
                  </span>
                  {activeComplaint.stage === 4 ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-ukEmerald border border-ukEmerald">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.grievanceExtra.statusResolved}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-700">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.grievanceExtra.statusInProgress}</span>
                    </span>
                  )}
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-ukNavy border border-ukBorder">
                    {t.grievanceExtra.escalationLabel} {activeComplaint.escalationLevel || 'L1'}
                  </span>
                  {renderSlaBadge(activeComplaint)}
                  {activeComplaint.source === 'voice' && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-600">
                      <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{vt.care.voiceBadge}</span>
                    </span>
                  )}
                  {activeComplaint.isDemoSample && (
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-900 border border-slate-400">
                      {vt.care.sampleBadge}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-extrabold text-ukNavy">
                  {displaySubject}
                </h3>
                <p className="text-sm text-slate-600">{displayDescription}</p>

                {isSpeechSupported() && (
                  <button
                    type="button"
                    onClick={handleListenStatus}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-700 text-sky-950 text-xs font-bold"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.grievanceExtra.listenStatusBtn}</span>
                  </button>
                )}

                {activeComplaint.source === 'voice' && (
                  <div className="mt-3 space-y-2 max-w-md">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <Sunrise className="w-4 h-4 text-ukSaffron shrink-0" aria-hidden="true" />
                      <span>
                        {vt.morningBadgeTitle}:{' '}
                        {activeComplaint.callbackStatus === 'resolved'
                          ? vt.care.filterResolved
                          : activeComplaint.callbackStatus === 'called'
                            ? vt.care.filterCalled
                            : vt.care.filterPending}
                      </span>
                    </div>
                    <VoiceAudioPlayer
                      audioId={activeComplaint.audioId}
                      audioPath={activeComplaint.audioPath}
                      audioUrl={activeComplaint.audioSignedUrl}
                      isDemoSample={Boolean(activeComplaint.isDemoSample)}
                      demoAudioVariant={activeComplaint.demoAudioVariant || 'water'}
                      durationSec={activeComplaint.audioDurationSec || 0}
                      vt={vt}
                      compact
                    />
                  </div>
                )}

                {(activeComplaint.photoId || activeComplaint.photoPath || activeComplaint.photoSignedUrl || activeComplaint.pdfId || activeComplaint.pdfPath || activeComplaint.pdfSignedUrl || activeComplaint.location || activeComplaint.urgency === 'urgent' || activeComplaint.urgency === 'many') && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {activeComplaint.urgency === 'urgent' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-900 border border-rose-700">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{vt.record.urgencyUrgent}</span>
                      </span>
                    )}
                    {activeComplaint.urgency === 'many' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-950 border border-amber-600">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{vt.record.urgencyMany}</span>
                      </span>
                    )}
                    {(activeComplaint.photoId || activeComplaint.photoPath || activeComplaint.photoSignedUrl) && (
                      <VoicePhotoViewer
                        photoId={activeComplaint.photoId}
                        photoPath={activeComplaint.photoPath}
                        photoUrl={activeComplaint.photoSignedUrl}
                        sizeBytes={activeComplaint.photoSizeBytes || 0}
                        vt={vt}
                        compact
                      />
                    )}
                    {(activeComplaint.pdfId || activeComplaint.pdfPath || activeComplaint.pdfSignedUrl) && (
                      <PdfAttachmentLink
                        pdfId={activeComplaint.pdfId}
                        pdfPath={activeComplaint.pdfPath}
                        pdfUrl={activeComplaint.pdfSignedUrl}
                        fileName={activeComplaint.attachmentName || `${activeComplaint.id}.pdf`}
                        sizeBytes={activeComplaint.pdfSizeBytes || 0}
                        label={t.grievanceExtra.pdfDownloadLabel}
                        unavailableLabel={t.grievanceExtra.pdfUnavailableLabel}
                      />
                    )}
                    {isValidCoordinates(activeComplaint.location) && (
                      <a
                        href={`https://www.google.com/maps?q=${Number(activeComplaint.location.lat)},${Number(activeComplaint.location.lng)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-ukEmerald text-emerald-950 text-xs font-extrabold"
                      >
                        <MapPin className="w-3.5 h-3.5 text-ukEmerald" aria-hidden="true" />
                        <span>{vt.care.openInMapsBtn}</span>
                        <ExternalLink className="w-3 h-3 text-ukEmerald" aria-hidden="true" />
                        <span className="sr-only"> ({t.common.opensInNewTab})</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="text-xs text-slate-600 space-y-1 shrink-0 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-ukSaffron" aria-hidden="true" />
                  <strong>{t.grievanceExtra.metaDistrict}</strong>{' '}
                  {getDistrictDisplay(activeComplaint.district, isDevanagari)}
                </p>
                {activeComplaint.block && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-ukNavy" aria-hidden="true" />
                    <strong>{t.grievanceExtra.metaBlock}</strong>{' '}
                    {getBlockDisplay(activeComplaint.district, activeComplaint.block, isDevanagari)}
                  </p>
                )}
                <p className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-ukNavy" aria-hidden="true" />
                  <strong>{t.grievanceExtra.metaDept}</strong>{' '}
                  {getDepartmentDisplay(activeComplaint.department, isDevanagari)}
                </p>
                <p className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-ukEmerald" aria-hidden="true" />
                  <strong>{t.grievanceExtra.metaFiled}</strong> {displayFiledDate}
                </p>
                {(activeComplaint.maskedMobile || activeComplaint.mobile) && (
                  <p className="font-mono text-[11px]">
                    <strong>{t.grievanceExtra.maskedMobileLabel}</strong>{' '}
                    {activeComplaint.maskedMobile || maskPhone(activeComplaint.mobile)}
                  </p>
                )}
                {activeComplaint.attachmentName && !activeComplaint.photoId && !activeComplaint.photoPath && !activeComplaint.pdfId && !activeComplaint.pdfPath && (
                  <p className="flex items-center gap-1.5 flex-wrap">
                    <Paperclip className="w-3.5 h-3.5 text-ukSaffron" aria-hidden="true" />
                    <strong>{t.grievanceExtra.metaAttachment}</strong>{' '}
                    <span className="font-mono break-all">{activeComplaint.attachmentName}</span>
                    {activeComplaint.isDemoSample && (
                      <span className="text-[10px] text-slate-600">{t.grievanceExtra.sampleFilenameTag}</span>
                    )}
                  </p>
                )}
              </div>
            </div>

            {/* 4-Stage Visual Timeline */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-4">
                {t.grievanceExtra.timelineHeading}
              </h4>
              <ol className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {stages.map((st) => {
                  const completed = activeComplaint.stage >= st.num;
                  const current = activeComplaint.stage === st.num;
                  return (
                    <li
                      key={st.num}
                      aria-current={current ? 'step' : undefined}
                      className={`p-3.5 rounded-xl border-2 flex items-center sm:flex-col sm:text-center gap-3 ${
                        completed
                          ? 'bg-emerald-50 border-ukEmerald text-emerald-950'
                          : 'bg-slate-50 border-ukBorder text-slate-700'
                      }`}
                    >
                      <div
                        className={`hc-step-circle w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0 ${
                          completed
                            ? 'bg-ukEmerald text-white'
                            : 'bg-slate-200 text-slate-700 border-2 border-ukBorder'
                        }`}
                      >
                        {completed ? <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> : st.num}
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-bold">{st.label}</p>
                        {current ? (
                          <span className="hc-step-badge inline-block mt-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-ukSaffron text-white">
                            {t.grievanceExtra.currentStage}
                          </span>
                        ) : (
                          <span className="inline-block mt-1 text-[11px] font-semibold">
                            {completed ? t.grievanceExtra.stageCompleted : t.grievanceExtra.stagePending}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Timestamped Status History / Audit Trail */}
            {Array.isArray(activeComplaint.statusHistory) && activeComplaint.statusHistory.length > 0 && (
              <details className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <summary className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-extrabold text-ukNavy">
                  <History className="w-4 h-4 text-ukSaffron" aria-hidden="true" />
                  <span>
                    {t.grievanceExtra.historyHeading} ({activeComplaint.statusHistory.length})
                  </span>
                </summary>
                <ol className="mt-3 space-y-2 border-l-2 border-ukBorder pl-3.5">
                  {activeComplaint.statusHistory.map((ev, idx) => (
                    <li key={`${ev.timestamp}-${idx}`} className="text-xs text-slate-700">
                      <p className="font-bold text-ukNavy">
                        {isDevanagari && ev.statusHi ? ev.statusHi : ev.status}{' '}
                        <span className="font-normal text-slate-600">
                          • {ev.actor} •{' '}
                          {new Date(ev.timestamp).toLocaleString(isDevanagari ? 'hi-IN' : 'en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </p>
                      <p className="mt-0.5">{isDevanagari && ev.noteHi ? ev.noteHi : ev.note}</p>
                    </li>
                  ))}
                </ol>
              </details>
            )}

            {/* Officer Action Note, Re-open Escalation & Survey CTA */}
            <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-slate-800">
                  <span className="font-extrabold text-ukNavy">{t.grievanceExtra.latestUpdate} </span>
                  <span>{displayOfficerNote}</span>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {activeComplaint.stage === 4 && !reopenOpen && (
                    <button
                      type="button"
                      onClick={() => setReopenOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-rose-50 border border-rose-700 text-rose-900 text-xs font-bold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.grievanceExtra.reopenBtn}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setActiveModal({
                        type: 'survey',
                        complaintId: activeComplaint.id,
                        verifiedLast4: last4Input.trim(),
                        isDemoSample: Boolean(activeComplaint.isDemoSample),
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-ukSaffron hover:bg-ukSaffronDark text-white text-xs font-bold"
                  >
                    <Star className="w-4 h-4 fill-white" aria-hidden="true" />
                    <span>{t.grievance.rateService}</span>
                  </button>
                </div>
              </div>

              {reopenError && (
                <p role="alert" className="text-xs font-bold text-rose-800 bg-rose-50 border border-rose-300 px-3 py-2 rounded-lg">
                  {reopenError}
                </p>
              )}

              {reopenOpen && (
                <form onSubmit={handleReopenSubmit} className="pt-2 border-t border-orange-200 space-y-2">
                  <label htmlFor="reopen-reason" className="sr-only">
                    {t.grievanceExtra.reopenPlaceholder}
                  </label>
                  <input
                    id="reopen-reason"
                    type="text"
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder={t.grievanceExtra.reopenPlaceholder}
                    className="w-full rounded-xl border border-ukBorder bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={reopenBusy}
                      className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold disabled:opacity-60"
                    >
                      {t.grievanceExtra.reopenSubmitBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReopenOpen(false)}
                      className="px-4 py-2 rounded-lg bg-white border border-ukBorder text-ukNavy text-xs font-bold"
                    >
                      {t.grievanceExtra.reopenCancelBtn}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        );
      })() : (
        <div role="status" className="bg-rose-50 rounded-xl border-2 border-rose-700 p-8 text-center">
          <AlertCircle className="w-7 h-7 text-rose-700 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-semibold text-rose-900">
            <strong>{t.grievanceExtra.notFoundLabel}</strong>{' '}
            {t.grievanceExtra.notFoundPrefix} <strong className="text-ukNavy">{trackedId}</strong>.{' '}
            {t.grievanceExtra.notFoundSuffix}
          </p>
        </div>
      )}
    </div>
  );
}
