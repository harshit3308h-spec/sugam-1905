// Training Manual (L1–L4 escalation) and CPGRAMS Central Portal Bridge popup.

import React from 'react';
import { X, BookOpen, Globe2, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function ManualModal({ activeTab = 'manual', onClose }) {
  const { t, setActiveModal, setGrievanceTab, navigateTo } = useApp();

  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <h3 id="modal-title" className="text-lg font-extrabold">{t.manualModal.title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.closeModal}
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveModal({ type: 'manual', tab: 'manual' })}
            aria-pressed={activeTab === 'manual'}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border-2 ${
              activeTab === 'manual'
                ? 'bg-ukSaffron text-white border-ukSaffron underline underline-offset-4 decoration-2'
                : 'bg-slate-100 text-ukNavy border-slate-500 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>{t.manualModal.tabManual}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal({ type: 'manual', tab: 'cpgrams' })}
            aria-pressed={activeTab === 'cpgrams'}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border-2 ${
              activeTab === 'cpgrams'
                ? 'bg-ukNavy text-white border-ukNavy underline underline-offset-4 decoration-2'
                : 'bg-slate-100 text-ukNavy border-slate-500 hover:bg-slate-200'
            }`}
          >
            <Globe2 className="w-4 h-4" aria-hidden="true" />
            <span>{t.manualModal.tabCpgrams}</span>
          </button>
        </div>

        {activeTab === 'manual' ? (
          <div className="space-y-3 text-sm text-slate-700">
            <h4 className="font-extrabold text-ukNavy">{t.manualModal.escalationTitle}</h4>
            <ul className="space-y-2 list-disc list-inside">
              <li><strong>{t.manualModal.level1Label}</strong> {t.manualModal.level1Text}</li>
              <li><strong>{t.manualModal.level2Label}</strong> {t.manualModal.level2Text}</li>
              <li><strong>{t.manualModal.level3Label}</strong> {t.manualModal.level3Text}</li>
              <li><strong>{t.manualModal.level4Label}</strong> {t.manualModal.level4Text}</li>
            </ul>
            <p className="text-xs bg-orange-50 border border-orange-200 p-3 rounded-xl text-slate-800">
              {t.manualModal.tipPrefix}{' '}
              <a href="tel:1905" className="font-bold underline">1905</a>{' '}
              {t.manualModal.tipSuffix}
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-700">
            <h4 className="font-extrabold text-ukNavy">{t.manualModal.cpgramsTitle}</h4>
            <p>
              {t.manualModal.cpgramsIntroStart} <strong>CPGRAMS</strong> (
              <code className="bg-slate-100 text-ukNavy px-1 py-0.5 rounded text-xs font-mono">
                pgportal.gov.in
              </code>
              ) {t.manualModal.cpgramsIntroEnd}
            </p>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <p><strong>{t.manualModal.stateMattersLabel}</strong> {t.manualModal.stateMattersText}</p>
              <p><strong>{t.manualModal.centralMattersLabel}</strong> {t.manualModal.centralMattersText}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="https://pgportal.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-ukNavy text-white text-xs font-bold hover:bg-ukNavyDark shadow-sm transition-all"
              >
                <span>{t.manualModal.openCpgramsBtn}</span>
                <ExternalLink className="w-3.5 h-3.5 text-ukSaffronLight" aria-hidden="true" />
                <span className="sr-only"> ({t.common.opensInNewTab})</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setGrievanceTab('register');
                  navigateTo('home', { scrollTo: 'grievance-section' });
                }}
                className="px-4 py-2 rounded-xl bg-ukSaffron text-white text-xs font-bold hover:bg-ukSaffronDark transition-all"
              >
                {t.manualModal.fileStateBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
