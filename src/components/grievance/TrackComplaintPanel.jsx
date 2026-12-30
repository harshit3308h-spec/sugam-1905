// Complaint lookup by ID or mobile number, showing the 4-stage timeline, attachment name, and rating CTA.

import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getDistrictDisplay, getDepartmentDisplay } from '../../data/complaints';
import { VOICE_TRANSLATIONS } from '../../data/voiceTranslations';
import VoiceAudioPlayer from '../voice/VoiceAudioPlayer';
import VoicePhotoViewer from '../voice/VoicePhotoViewer';

export default function TrackComplaintPanel() {
  const { t, lang, isDevanagari, complaints, trackedId, setTrackedId, setActiveModal } = useApp();
  const vt = VOICE_TRANSLATIONS[lang] || VOICE_TRANSLATIONS.en;
  const [trackInput, setTrackInput] = useState(trackedId);

  // Keep search input in sync when another button selects a complaint to track
  useEffect(() => {
    setTrackInput(trackedId);
  }, [trackedId]);

  const handleTrackSearch = (e) => {
    e.preventDefault();
    const rawQuery = trackInput.trim();
    if (!rawQuery) return;

    const lowerQuery = rawQuery.toLowerCase();
    // Allow spaces, dashes, or +91 prefix when searching by 10-digit phone number
    const digitsOnly = rawQuery.replace(/\D/g, '');
    const normalizedPhone = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : '';

    const found = complaints.find((c) => (
      c.id.toLowerCase() === lowerQuery ||
      (normalizedPhone !== '' && c.mobile.replace(/\D/g, '') === normalizedPhone)
    ));

    setTrackedId(found ? found.id : rawQuery);
  };

  const activeComplaint = complaints.find(
    (c) => c.id.toLowerCase() === trackedId.toLowerCase()
  );

  const stages = [
    { num: 1, label: t.grievance.stage1 },
    { num: 2, label: t.grievance.stage2 },
    { num: 3, label: t.grievance.stage3 },
    { num: 4, label: t.grievance.stage4 },
  ];

  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-sm space-y-6">
      {/* Search Bar */}
      <form onSubmit={handleTrackSearch} className="flex flex-col sm:flex-row gap-3">
        <label htmlFor="track-id-input" className="sr-only">
          {t.grievance.trackPlaceholder}
        </label>
        <input
          id="track-id-input"
          type="text"
          value={trackInput}
          onChange={(e) => setTrackInput(e.target.value)}
          placeholder={t.grievance.trackPlaceholder}
          className="flex-1 rounded-xl border border-ukBorder bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-sm font-bold shrink-0"
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          <span>{t.grievance.trackBtn}</span>
        </button>
      </form>

      {/* One-Click Sample & Filed Complaint Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-600">{t.grievance.sampleChipsLabel}</span>
        {complaints.map((item) => {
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

      {/* Complaint Detail & 4-Stage Timeline */}
      {activeComplaint ? (() => {
        const displaySubject =
          isDevanagari && activeComplaint.hi ? activeComplaint.hi.subject : activeComplaint.subject;
        const displayDescription =
          isDevanagari && activeComplaint.hi ? activeComplaint.hi.description : activeComplaint.description;
        const displayFiledDate =
          isDevanagari && activeComplaint.hi ? activeComplaint.hi.filedDate : activeComplaint.filedDate;
        const displayOfficerNote =
          isDevanagari && activeComplaint.hi ? activeComplaint.hi.officerNote : activeComplaint.officerNote;

        return (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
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
                <h3 className="text-lg font-extrabold text-ukNavy mt-2">
                  {displaySubject}
                </h3>
                <p className="text-sm text-slate-600 mt-1">{displayDescription}</p>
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
                      isDemoSample={Boolean(activeComplaint.isDemoSample)}
                      demoAudioVariant={activeComplaint.demoAudioVariant || 'water'}
                      durationSec={activeComplaint.audioDurationSec || 0}
                      vt={vt}
                      compact
                    />
                    {(activeComplaint.photoId || activeComplaint.location || activeComplaint.urgency === 'urgent' || activeComplaint.urgency === 'many') && (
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
                        {activeComplaint.photoId && (
                          <VoicePhotoViewer
                            photoId={activeComplaint.photoId}
                            sizeBytes={activeComplaint.photoSizeBytes || 0}
                            vt={vt}
                            compact
                          />
                        )}
                        {activeComplaint.location && (
                          <a
                            href={`https://www.google.com/maps?q=${activeComplaint.location.lat},${activeComplaint.location.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-ukEmerald text-emerald-950 text-xs font-extrabold"
                          >
                            <MapPin className="w-3.5 h-3.5 text-ukEmerald" aria-hidden="true" />
                            <span>{vt.care.openInMapsBtn}</span>
                            <ExternalLink className="w-3 h-3 text-ukEmerald" aria-hidden="true" />
                          </a>
                        )}
                      </div>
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
                <p className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-ukNavy" aria-hidden="true" />
                  <strong>{t.grievanceExtra.metaDept}</strong>{' '}
                  {getDepartmentDisplay(activeComplaint.department, isDevanagari)}
                </p>
                <p className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-ukEmerald" aria-hidden="true" />
                  <strong>{t.grievanceExtra.metaFiled}</strong> {displayFiledDate}
                </p>
                {activeComplaint.attachmentName && (
                  <p className="flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-ukSaffron" aria-hidden="true" />
                    <strong>{t.grievanceExtra.metaAttachment}</strong>{' '}
                    <span className="font-mono break-all">{activeComplaint.attachmentName}</span>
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

            {/* Officer Action Note & Survey CTA */}
            <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-sm text-slate-800">
                <span className="font-extrabold text-ukNavy">{t.grievanceExtra.latestUpdate} </span>
                <span>{displayOfficerNote}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setActiveModal({ type: 'survey', complaintId: activeComplaint.id })
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-ukSaffron hover:bg-ukSaffronDark text-white text-xs font-bold shrink-0"
              >
                <Star className="w-4 h-4 fill-white" aria-hidden="true" />
                <span>{t.grievance.rateService}</span>
              </button>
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
