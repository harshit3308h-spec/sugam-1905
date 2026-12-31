// Popup shown when clicking any of the 15 service cards or search results (purpose, documents, SLA, official link).

import React, { useState } from 'react';
import { X, ShieldCheck, CheckCircle2, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getLocalizedService } from '../../data/services';
import { isSpeechSupported, speakText, stopSpeech } from '../../utils/speech';

export default function ServiceDetailModal({ service, onClose }) {
  const { t, lang, isDevanagari, setActiveModal, setGrievanceTab, navigateTo } = useApp();
  const localized = getLocalizedService(service, isDevanagari);
  const [speaking, setSpeaking] = useState(false);

  const handleToggleSpeak = () => {
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    const text = `${localized.primaryName}. ${localized.purpose}. ${localized.affidavitNote}. ${t.serviceModal.expectedSla} ${localized.sla}. ${t.serviceModal.documentsTitle}: ${localized.documents.join(', ')}.`;
    const res = speakText(text, lang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
    if (!res.ok) setSpeaking(false);
  };

  return (
    <div>
      {/* Header */}
      <div className="bg-ukNavy text-white px-6 py-4 flex items-start justify-between gap-4 rounded-t-2xl">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-ukSaffronLight">
            {localized.department}
          </span>
          <h3 id="modal-title" className="text-xl font-extrabold mt-0.5">{localized.primaryName}</h3>
          <p className="text-xs text-slate-300">{localized.secondaryName}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.closeModal}
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="p-6 space-y-5">
        {isSpeechSupported() && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleToggleSpeak}
              aria-pressed={speaking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-700 text-sky-950 text-xs font-bold"
            >
              {speaking ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{t.grievanceExtra.listenServiceBtn}</span>
            </button>
          </div>
        )}
        <div>
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-1">
            {t.serviceModal.purposeTitle}
          </h4>
          <p className="text-sm text-slate-700 leading-relaxed">{localized.purpose}</p>
        </div>

        {/* Affidavit Status Callout */}
        <div className="p-4 rounded-xl bg-emerald-50 border border-ukEmerald flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-ukEmerald shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm text-emerald-950">
            <strong className="block">{t.serviceModal.noAffidavitTitle}</strong>
            <span>{localized.affidavitNote}</span>
          </div>
        </div>

        {/* Required Documents Upfront */}
        <div>
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
            {t.serviceModal.documentsTitle}
          </h4>
          <ul className="space-y-2">
            {localized.documents.map((doc, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-ukSaffron shrink-0 mt-0.5" aria-hidden="true" />
                <span>{doc}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Expected SLA & Official Domain Flex Box */}
        <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <span>
            <strong>{t.serviceModal.expectedSla}</strong> {localized.sla}
          </span>
          <span className="flex items-center gap-1.5 flex-wrap">
            <strong>{t.serviceModal.officialDomain}</strong>{' '}
            <a
              href={service.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-ukNavy hover:text-ukSaffron font-bold underline inline-flex items-center gap-1 transition-colors"
              title={
                isDevanagari
                  ? `${localized.primaryName} ${t.serviceModal.openOfficialSiteTitle}`
                  : `Open ${localized.primaryName} ${t.serviceModal.openOfficialSiteTitle}`
              }
            >
              <span className="break-all">{service.portalUrl}</span>
              <ExternalLink className="w-3.5 h-3.5 text-ukSaffron shrink-0" aria-hidden="true" />
              <span className="sr-only"> ({t.common.opensInNewTab})</span>
            </a>
          </span>
        </div>

        {/* Action Buttons Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <a
            href={service.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-sm font-bold shadow-sm transition-all"
          >
            <span>{t.serviceModal.visitPortal}</span>
            <ExternalLink className="w-4 h-4 text-ukSaffronLight" aria-hidden="true" />
            <span className="sr-only"> ({t.common.opensInNewTab})</span>
          </a>

          <div className="flex flex-wrap items-center gap-3">
            {service.supportsCertVerify && (
              <button
                type="button"
                onClick={() => setActiveModal({ type: 'certificate', tab: 'verify' })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-ukEmerald text-ukEmerald hover:bg-emerald-50 text-sm font-bold transition-colors"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>{t.serviceModal.verifyCert}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                setGrievanceTab('register');
                navigateTo('home', { scrollTo: 'grievance-section' });
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-sm font-bold transition-colors"
            >
              <span>{t.serviceModal.fileGrievance}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
