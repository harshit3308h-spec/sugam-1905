// Standalone, distraction-free Voice Complaint dashboard (`#voice?lang=XX`) designed for illiterate users.
// Flow: Step 1 (Phone Number Dial Pad) -> Step 2 (9 Department Pictures) -> Step 3 (Hold-to-Record Voice) -> Step 4 (Confirmation).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Phone,
  LayoutGrid,
  Mic,
  Volume2,
  VolumeX,
  Share2,
  PhoneCall,
  Home,
  CheckCircle2,
  Contrast,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LANGUAGES } from '../../data/translations';
import { GRIEVANCE_CATEGORIES } from '../../data/complaints';
import { VOICE_TRANSLATIONS } from '../../data/voiceTranslations';
import { saveAudioClip, savePhotoClip } from '../../utils/voiceStorage';
import { speakText, stopSpeech, isSpeechSupported } from '../../utils/speech';
import { createSecureTicketId, maskPhone } from '../../utils/shareLink';
import { computeSlaDueAt } from '../../data/uttarakhandLocations';
import UttarakhandEmblem from '../common/UttarakhandEmblem';
import PhoneStep from './PhoneStep';
import DepartmentStep from './DepartmentStep';
import VoiceRecordStep from './VoiceRecordStep';
import VoiceConfirmation from './VoiceConfirmation';

export default function VoiceComplaintPage() {
  const {
    lang,
    setLang,
    t,
    highContrast,
    setHighContrast,
    fontScale,
    setFontScale,
    complaints,
    addComplaint,
    setActiveModal,
    setGrievanceTab,
    setTrackedId,
    navigateTo,
  } = useApp();

  const vt = VOICE_TRANSLATIONS[lang] || VOICE_TRANSLATIONS.hi;
  const speechAvailable = isSpeechSupported();

  // 1 = Phone, 2 = Department Picture, 3 = Hold-to-Record Voice, 4 = Confirmation
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState('');
  const [deptId, setDeptId] = useState(null);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);
  const [storageFallback, setStorageFallback] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [voiceHint, setVoiceHint] = useState('');
  const lastSpokenRef = useRef({ text: '', active: false });

  const handleSpeak = useCallback(
    (text, { force = false } = {}) => {
      if (!text || !speechAvailable) return;
      if (force || autoSpeak) {
        // Toggle-stop if the user taps the exact same prompt while it is actively playing.
        if (
          force &&
          lastSpokenRef.current.active &&
          lastSpokenRef.current.text === text &&
          window.speechSynthesis?.speaking
        ) {
          stopSpeech();
          lastSpokenRef.current = { text: '', active: false };
          return;
        }
        lastSpokenRef.current = { text, active: true };
        const res = speakText(text, lang, {
          onEnd: () => {
            if (lastSpokenRef.current.text === text) {
              lastSpokenRef.current.active = false;
            }
          },
        });
        if (!res?.ok) {
          lastSpokenRef.current = { text: '', active: false };
        }
        if (res?.reason === 'missing_voice') {
          setVoiceHint(vt.record.missingVoiceHint);
        } else if (res?.reason === 'dialect_via_hindi') {
          setVoiceHint(vt.record.dialectVoiceHint);
        } else {
          setVoiceHint('');
        }
      }
    },
    [autoSpeak, lang, speechAvailable, vt.record.dialectVoiceHint, vt.record.missingVoiceHint]
  );

  // Ensure standalone voice page always starts cleanly scrolled to top, and stop speech on unmount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    return () => stopSpeech();
  }, []);

  // Optional auto-read whenever moving between steps while Voice Guide is enabled
  useEffect(() => {
    if (!autoSpeak) return;
    if (step === 1) speakText(vt.phone.speakPrompt, lang);
    else if (step === 2) speakText(vt.dept.speakPrompt, lang);
    else if (step === 3) speakText(vt.record.speakPrompt, lang);
    else if (step === 4 && submittedRecord) {
      const msg = `${vt.confirm.speakPrefix} ${submittedRecord.mobile.split('').join(' ')} ${vt.confirm.speakSuffix}`;
      speakText(msg, lang);
    }
  }, [step, autoSpeak, lang, vt, submittedRecord]);

  const handleSubmitVoice = async ({
    blob,
    mimeType,
    durationSec,
    photo = null,
    location = null,
    urgency = 'one',
  }) => {
    const newId = createSecureTicketId('V', complaints);
    const audioId = `voice-audio-${newId}-${Date.now()}`;
    const cat =
      GRIEVANCE_CATEGORIES.find((c) => c.id === deptId) ||
      GRIEVANCE_CATEGORIES[GRIEVANCE_CATEGORIES.length - 1];

    const saveResult = await saveAudioClip(audioId, blob, {
      mimeType,
      durationSec,
      createdAt: new Date().toISOString(),
    });
    const usedFallback = !saveResult.ok;

    let photoId = null;
    let photoSizeBytes = 0;
    let photoFallback = false;
    if (photo?.blob) {
      const candidatePhotoId = `voice-photo-${newId}-${Date.now()}`;
      const photoResult = await savePhotoClip(candidatePhotoId, photo.blob, {
        mimeType: photo.mimeType,
        createdAt: new Date().toISOString(),
      });
      if (photoResult.ok) {
        photoId = candidatePhotoId;
        photoSizeBytes = photo.sizeBytes || photo.blob.size || 0;
      } else {
        photoFallback = true;
      }
    }

    setStorageFallback(usedFallback || photoFallback);

    const now = new Date();
    const filedDateEn = now.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const filedDateHi = now.toLocaleDateString('hi-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const deptShortEn = VOICE_TRANSLATIONS.en.dept.labels[deptId] || 'Other Help';
    const deptShortHi = VOICE_TRANSLATIONS.hi.dept.labels[deptId] || 'अन्य मदद';
    const langMeta = LANGUAGES.find((l) => l.code === lang);

    const masked = maskPhone(phone);
    const noteEn = `Voice complaint queued for morning callback (9:00 AM – 12:00 PM). Registered contact: ${masked}.`;
    const noteHi = `सुबह कॉलबैक (9:00 – 12:00) सूची में जोड़ा गया। पंजीकृत संपर्क: ${masked}।`;

    const record = {
      id: newId,
      source: 'voice',
      isDemoSample: false,
      audioId: usedFallback ? null : audioId,
      audioDurationSec: durationSec,
      audioMimeType: mimeType,
      photoId,
      photoSizeBytes,
      location,
      urgency,
      voiceLang: lang,
      categoryId: cat.id,
      callbackStatus: 'pending_morning_call',
      district: 'Confirm on Call',
      category: cat.label,
      department: cat.department,
      citizenName: `Voice Caller (${langMeta?.label || lang})`,
      mobile: phone,
      address: location
        ? `GPS Pin: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
        : 'To be confirmed during morning callback',
      subject: `Voice Complaint — ${deptShortEn} (${durationSec}s)`,
      description: `Voice complaint recorded in ${langMeta?.label || lang} (${durationSec}s). Scheduled for morning callback between 9:00 AM and 12:00 PM.`,
      filedDate: filedDateEn,
      filedAt: now.toISOString(),
      slaDueAt: computeSlaDueAt(cat.id, now),
      escalationLevel: 'L1',
      stage: 1,
      consentGrantedAt: now.toISOString(),
      consentVersion: 'dpdp-v1',
      officerNote: noteEn,
      attachmentName: photoId ? `${newId}.jpg` : (usedFallback ? null : `${newId}.audio`),
      statusHistory: [
        {
          stage: 1,
          status: 'Registered',
          statusHi: 'पंजीकृत',
          note: noteEn,
          noteHi,
          timestamp: now.toISOString(),
          actor: 'Voice Portal',
        },
      ],
      hi: {
        subject: `वॉइस शिकायत — ${deptShortHi} (${durationSec} सेकंड)`,
        description: `${langMeta?.native || lang} में रिकॉर्ड की गई वॉइस शिकायत (${durationSec} सेकंड)। सुबह 9:00 से 12:00 बजे के बीच कॉलबैक निर्धारित।`,
        filedDate: filedDateHi,
        officerNote: noteHi,
      },
    };

    setSubmitError('');
    const syncRes = await addComplaint(record, {
      audioBlob: blob,
      photoBlob: photo?.blob || null,
    });
    if (syncRes?.rejected) {
      const msg =
        syncRes.httpStatus === 429
          ? (lang === 'en'
              ? 'Too many submissions from this network. Please wait before trying again.'
              : 'बहुत अधिक शिकायतें भेजी गईं। कृपया कुछ समय बाद पुनः प्रयास करें।')
          : (lang === 'en'
              ? `Could not submit voice complaint (${syncRes.reason || 'validation_error'}). Please re-record and try again.`
              : `आवाज़ शिकायत सर्वर द्वारा अस्वीकृत (${syncRes.reason || 'validation_error'})। कृपया पुनः रिकॉर्ड करें।`);
      setSubmitError(msg);
      return;
    }
    const finalRecord = syncRes?.complaint || { ...record, synced: Boolean(syncRes?.synced) };
    setSubmittedRecord({
      ...finalRecord,
      synced: Boolean(syncRes?.synced),
      mediaErrors: syncRes?.mediaErrors || [],
      syncReason: syncRes?.reason || null,
    });
    // Clear phone number immediately for shared village/kiosk phone privacy
    setPhone('');
    setDeptId(null);
    setStep(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRecordAnother = () => {
    stopSpeech();
    setSubmittedRecord(null);
    setStorageFallback(false);
    setSubmitError('');
    setPhone('');
    setDeptId(null);
    setStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleAutoSpeak = () => {
    setAutoSpeak((prev) => {
      const next = !prev;
      if (!next) {
        stopSpeech();
      } else {
        if (step === 1) speakText(vt.phone.speakPrompt, lang);
        else if (step === 2) speakText(vt.dept.speakPrompt, lang);
        else if (step === 3) speakText(vt.record.speakPrompt, lang);
      }
      return next;
    });
  };

  const steps = [
    { num: 1, label: vt.step1Short, Icon: Phone },
    { num: 2, label: vt.step2Short, Icon: LayoutGrid },
    { num: 3, label: vt.step3Short, Icon: Mic },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Compact, Distraction-Free Top Bar */}
      <header className="bg-ukNavy text-white border-b-4 border-ukSaffronLight sticky top-0 z-30 shadow-md">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-yellow-400 focus:text-black focus:px-3 focus:py-2 focus:rounded-lg focus:font-extrabold"
        >
          {vt.care.skipToMain}
        </a>
        <div className="max-w-3xl mx-auto px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          {/* Brand + Home link */}
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              navigateTo('home');
            }}
            className="flex items-center gap-2 text-left min-w-0 group"
            title={vt.portalHome}
          >
            <div className="w-10 h-10 bg-white rounded-full p-0.5 flex items-center justify-center shrink-0">
              <UttarakhandEmblem className="w-9 h-9 shrink-0" />
            </div>
            <div className="min-w-0">
              <span className="block text-sm sm:text-base font-extrabold leading-tight truncate group-hover:text-ukSaffronLight">
                {vt.pageTitle}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-300 font-semibold">
                <Home className="w-3 h-3" aria-hidden="true" />
                <span>{vt.portalHome}</span>
              </span>
            </div>
          </button>

          {/* Compact Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="hidden sm:inline-flex items-center rounded-xl border border-ukBorderDark overflow-hidden bg-slate-800"
              role="group"
              aria-label={t.common.fontSizeControls}
            >
              <button
                type="button"
                onClick={() => setFontScale('small')}
                aria-label={t.common.decreaseFont}
                aria-pressed={fontScale === 'small'}
                className={`px-2 py-1.5 text-xs font-extrabold ${
                  fontScale === 'small' ? 'bg-ukSaffronLight text-ukNavyDark' : 'text-slate-100 hover:bg-slate-700'
                }`}
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontScale('normal')}
                aria-label={t.common.resetFont}
                aria-pressed={fontScale === 'normal'}
                className={`px-2 py-1.5 text-xs font-extrabold border-x border-ukBorderDark ${
                  fontScale === 'normal' ? 'bg-ukSaffronLight text-ukNavyDark' : 'text-slate-100 hover:bg-slate-700'
                }`}
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontScale('large')}
                aria-label={t.common.increaseFont}
                aria-pressed={fontScale === 'large'}
                className={`px-2 py-1.5 text-xs font-extrabold ${
                  fontScale === 'large' ? 'bg-ukSaffronLight text-ukNavyDark' : 'text-slate-100 hover:bg-slate-700'
                }`}
              >
                A+
              </button>
            </div>

            <button
              type="button"
              onClick={() => setHighContrast((prev) => !prev)}
              aria-pressed={highContrast}
              aria-label={vt.toggleContrastAria}
              className={`p-2 rounded-xl border transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black border-yellow-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border-ukBorderDark'
              }`}
            >
              <Contrast className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setActiveModal({ type: 'shareVoice', initialLang: lang })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-ukSaffronLight hover:bg-orange-400 text-ukNavyDark font-extrabold text-xs sm:text-sm shadow-sm"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{vt.shareBtn}</span>
            </button>

            <a
              href="tel:1905"
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-ukEmerald hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm border border-emerald-400 shadow-sm"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>1905</span>
            </a>
          </div>
        </div>

        {/* Language Pills + Auto-Speak Toggle Row */}
        <div className="bg-ukNavyDark/95 border-t border-slate-700">
          <div className="max-w-3xl mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={vt.languageGroupAria}>
              {LANGUAGES.map((l) => {
                const active = lang === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      stopSpeech();
                      setLang(l.code);
                    }}
                    aria-pressed={active}
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold border transition-colors ${
                      active
                        ? 'bg-ukSaffronLight text-ukNavyDark border-ukSaffronLight'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-ukBorderDark'
                    }`}
                  >
                    {l.native}
                  </button>
                );
              })}
            </div>

            {speechAvailable && (
              <button
                type="button"
                onClick={toggleAutoSpeak}
                aria-pressed={autoSpeak}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold border transition-colors ${
                  autoSpeak
                    ? 'bg-sky-300 text-ukNavyDark border-sky-200'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-ukBorderDark'
                }`}
              >
                {autoSpeak ? (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{autoSpeak ? vt.autoSpeakOn : vt.autoSpeakOff}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="flex-1 max-w-3xl w-full mx-auto px-3 sm:px-5 py-3.5 sm:py-4 space-y-3.5 focus:outline-none">
        {voiceHint && (
          <p
            role="status"
            className="rounded-xl bg-sky-50 border border-sky-300 px-3 py-2 text-[11px] font-semibold text-sky-950"
          >
            {voiceHint}
          </p>
        )}
        {submitError && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 border-2 border-rose-700 px-4 py-3 text-sm font-bold text-rose-900"
          >
            {submitError}
          </p>
        )}
        {/* Visual 3-Step Indicator (hidden on final confirmation) */}
        {step < 4 && (
          <ol className="grid grid-cols-3 gap-2 sm:gap-3" aria-label={vt.stepsAria}>
            {steps.map(({ num, label, Icon }) => {
              const isCurrent = step === num;
              const isDone = step > num;
              return (
                <li
                  key={num}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`rounded-2xl border-2 px-2 py-2.5 flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold transition-colors ${
                    isCurrent
                      ? 'bg-ukNavy text-white border-ukNavy shadow-md'
                      : isDone
                        ? 'bg-emerald-50 text-ukEmerald border-ukEmerald'
                        : 'bg-white text-slate-600 border-ukBorder'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {num}. {label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {step === 1 && (
          <PhoneStep
            phone={phone}
            onChangePhone={setPhone}
            onNext={() => {
              stopSpeech();
              setStep(2);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSpeak={handleSpeak}
            vt={vt}
          />
        )}

        {step === 2 && (
          <DepartmentStep
            selectedDeptId={deptId}
            onSelectDept={setDeptId}
            onBack={() => {
              stopSpeech();
              setStep(1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNext={() => {
              stopSpeech();
              setStep(3);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSpeak={handleSpeak}
            vt={vt}
          />
        )}

        {step === 3 && (
          <VoiceRecordStep
            phone={phone}
            deptId={deptId}
            onChangePhoneStep={() => {
              stopSpeech();
              setStep(1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onChangeDeptStep={() => {
              stopSpeech();
              setStep(2);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSubmitVoice={handleSubmitVoice}
            onOpenPrivacy={() => setActiveModal({ type: 'info', page: 'privacy' })}
            onSpeak={handleSpeak}
            vt={vt}
          />
        )}

        {step === 4 && submittedRecord && (
          <VoiceConfirmation
            submittedRecord={submittedRecord}
            storageFallback={storageFallback}
            onRecordAnother={handleRecordAnother}
            onOpenShare={() => setActiveModal({ type: 'shareVoice', initialLang: lang })}
            onTrackTicket={() => {
              setTrackedId(submittedRecord.id);
              setGrievanceTab('track');
              navigateTo('home', { scrollTo: 'grievance-section' });
            }}
            onSpeak={handleSpeak}
            vt={vt}
          />
        )}
      </main>
    </div>
  );
}
