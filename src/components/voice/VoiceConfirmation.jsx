// Step 4 (Success Confirmation) of Voice Complaint Page:
// Shows celebratory check, morning callback window, ticket ID, department image, and reset/share actions.

import React from 'react';
import {
  CheckCircle2,
  Sunrise,
  PhoneCall,
  Share2,
  PlusCircle,
  Volume2,
  ClipboardList,
  AlertCircle,
  Camera,
  MapPin,
  AlertTriangle,
  Users,
} from 'lucide-react';
import { getVoiceDepartmentById } from '../../data/voiceDepartments';
import { formatPhoneDisplay, getMorningCallbackWindow } from '../../utils/shareLink';

export default function VoiceConfirmation({
  submittedRecord,
  storageFallback,
  onRecordAnother,
  onOpenShare,
  onTrackTicket,
  onSpeak,
  vt,
}) {
  const dept = getVoiceDepartmentById(submittedRecord.categoryId);
  const deptLabel = vt.dept.labels[dept.id];
  const { windowKey } = getMorningCallbackWindow();

  const spokenSummary = `${vt.confirm.speakPrefix} ${submittedRecord.mobile.split('').join(' ')} ${vt.confirm.speakSuffix}`;

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border-4 border-ukEmerald p-6 sm:p-8 shadow-lg text-center space-y-5">
        {/* Checkmark badge */}
        <div className="w-20 h-20 rounded-full bg-emerald-100 border-4 border-ukEmerald flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-12 h-12 text-ukEmerald" aria-hidden="true" />
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ukNavy">
            {vt.confirm.heading}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 font-medium">
            {vt.confirm.sub}
          </p>
          <p className="text-xs font-bold">
            {submittedRecord.synced ? (
              <span className="text-ukEmerald">
                {submittedRecord.voiceLang === 'en'
                  ? '✓ Synced to Cloud (Supabase Mumbai ap-south-1)'
                  : '✓ क्लाउड (मुंबई ap-south-1) पर सुरक्षित सेव हो गई'}
              </span>
            ) : (
              <span className="text-amber-800">
                {submittedRecord.voiceLang === 'en'
                  ? 'Saved locally in this browser (offline / pending sync)'
                  : 'इस ब्राउज़र में स्थानीय रूप से सेव हो गई (ऑफ़लाइन / सिंक बाकी)'}
              </span>
            )}
          </p>
          {Array.isArray(submittedRecord.mediaErrors) && submittedRecord.mediaErrors.length > 0 && (
            <p role="alert" className="text-xs font-bold text-rose-800 bg-rose-50 border border-rose-400 rounded-xl px-3 py-2">
              {submittedRecord.voiceLang === 'en'
                ? `Warning: Ticket saved, but media failed to upload remotely (${submittedRecord.mediaErrors.join(', ')}).`
                : `चेतावनी: शिकायत दर्ज हुई, पर ऑडियो/फ़ोटो क्लाउड पर अपलोड नहीं हो सका (${submittedRecord.mediaErrors.join(', ')})।`}
            </p>
          )}
        </div>

        {/* Sunrise Morning Callback Promise Card */}
        <div className="rounded-2xl bg-amber-100 border-2 border-amber-500 p-4 flex flex-col items-center gap-1.5 text-amber-950">
          <div className="inline-flex items-center gap-2 font-extrabold text-base sm:text-lg">
            <Sunrise className="w-6 h-6 text-ukSaffron shrink-0" aria-hidden="true" />
            <span>{vt.confirm.morningTitle}</span>
          </div>
          <p className="text-sm font-bold">{vt[windowKey]}</p>
          <p className="font-mono text-lg font-extrabold text-ukNavy mt-0.5">
            {formatPhoneDisplay(submittedRecord.mobile)}
          </p>
        </div>

        {/* Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
            <span className="block text-xs font-bold text-slate-600">
              {vt.confirm.ticketLabel}
            </span>
            <span className="block font-mono text-base font-extrabold text-ukSaffron mt-0.5">
              {submittedRecord.id}
            </span>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-3">
            <img
              src={dept.image}
              alt={deptLabel}
              className="w-12 h-12 rounded-xl object-cover border border-slate-300 shrink-0"
            />
            <div className="min-w-0">
              <span className="block text-xs font-bold text-slate-600">
                {vt.confirm.deptLabel}
              </span>
              <span className="block text-sm font-extrabold text-ukNavy truncate">
                {deptLabel}
              </span>
            </div>
          </div>
        </div>

        {(submittedRecord.photoId || submittedRecord.location || submittedRecord.urgency === 'urgent' || submittedRecord.urgency === 'many') && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {submittedRecord.photoId && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-950 border border-amber-500">
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{vt.record.photoLabel}</span>
              </span>
            )}
            {submittedRecord.location && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-ukEmerald border border-ukEmerald">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{vt.record.locationAdded}</span>
              </span>
            )}
            {submittedRecord.urgency === 'urgent' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-900 border border-rose-700">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{vt.record.urgencyUrgent}</span>
              </span>
            )}
            {submittedRecord.urgency === 'many' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-950 border border-amber-600">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{vt.record.urgencyMany}</span>
              </span>
            )}
          </div>
        )}

        {storageFallback && (
          <div role="status" className="flex items-start gap-2 text-left rounded-xl bg-amber-50 border border-amber-400 p-3 text-xs font-semibold text-amber-950">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
            <span>{vt.record.storageFallbackNote}</span>
          </div>
        )}

        {/* Hear Confirmation Button */}
        <button
          type="button"
          onClick={() => onSpeak(spokenSummary, { force: true })}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-700 text-sky-950 text-sm font-extrabold"
        >
          <Volume2 className="w-4 h-4" aria-hidden="true" />
          <span>{vt.listenPrompt}</span>
        </button>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onRecordAnother}
            className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-ukNavy hover:bg-ukNavyDark text-white font-extrabold text-sm sm:text-base shadow-sm"
          >
            <PlusCircle className="w-5 h-5" aria-hidden="true" />
            <span>{vt.confirm.recordAnotherBtn}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-ukSaffron hover:bg-ukSaffronDark text-white font-extrabold text-sm sm:text-base shadow-sm"
          >
            <Share2 className="w-5 h-5" aria-hidden="true" />
            <span>{vt.confirm.shareBtn}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 border-t border-slate-200 text-sm font-bold">
          <a
            href="tel:1905"
            className="inline-flex items-center gap-1.5 text-ukEmerald hover:underline"
          >
            <PhoneCall className="w-4 h-4" aria-hidden="true" />
            <span>{vt.call1905}</span>
          </a>

          <button
            type="button"
            onClick={onTrackTicket}
            className="inline-flex items-center gap-1.5 text-ukNavy hover:text-ukSaffron underline-offset-4 hover:underline"
          >
            <ClipboardList className="w-4 h-4" aria-hidden="true" />
            <span>{vt.confirm.trackMyComplaintBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
