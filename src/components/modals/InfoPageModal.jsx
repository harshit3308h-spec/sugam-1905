// Information popup for About, Government Orders, Privacy Policy, and Contact pages.

import React from 'react';
import { X, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function InfoPageModal({ page, onClose }) {
  const { t, isDevanagari } = useApp();

  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-ukSaffronLight" aria-hidden="true" />
          <h3 className="text-lg font-extrabold">
            {t.infoModal.titles[page] || t.infoModal.defaultTitle}
          </h3>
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

      <div className="p-6 space-y-4 text-sm text-slate-700 leading-relaxed">
        {page === 'about' && (
          <>
            <p>
              <strong>{t.portalName}</strong> {t.infoModal.aboutP1Start}
              <code className="bg-slate-100 text-ukNavy px-1 py-0.5 rounded text-xs font-mono">
                cmhelpline.uk.gov.in
              </code>
              {t.infoModal.aboutP1Mid}
              <code className="bg-slate-100 text-ukNavy px-1 py-0.5 rounded text-xs font-mono">
                eservices.uk.gov.in
              </code>
              {t.infoModal.aboutP1End} <strong>{t.infoModal.aboutHackathon}</strong>
              {isDevanagari ? ' के लिए तैयार किया गया है।' : '.'}
            </p>
            <p>
              {t.infoModal.aboutP2Start} <strong>{t.infoModal.aboutTeam}</strong> {t.infoModal.aboutP2End}
            </p>
          </>
        )}

        {page === 'govOrder' && (
          <ul className="space-y-2.5">
            {t.infoModal.govOrders.map((order) => (
              <li key={order.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <strong>{order.id}</strong> {order.text}
              </li>
            ))}
          </ul>
        )}

        {page === 'privacy' && (
          <>
            <p>{t.infoModal.privacyP1}</p>
            <p>
              {t.infoModal.privacyP2Start}{' '}
              <code className="bg-slate-100 text-ukNavy px-1 py-0.5 rounded text-xs font-mono">
                localStorage
              </code>
              {isDevanagari ? ' में स्थानीय रूप से सहेजी जाती हैं।' : '.'}
            </p>
          </>
        )}

        {page === 'contact' && (
          <div className="space-y-2">
            <p>
              <strong>{t.infoModal.contactAddressLabel}</strong> {t.infoModal.contactAddress}
            </p>
            <p>
              <strong>{t.infoModal.contactHelplineLabel}</strong>{' '}
              <a href="tel:1905" className="text-ukNavy hover:text-ukSaffron font-bold underline">
                1905
              </a>{' '}
              {t.infoModal.contactHours}
            </p>
            <p>
              <strong>{t.infoModal.contactDisasterLabel}</strong>{' '}
              <a href="tel:1070" className="text-ukNavy hover:text-ukSaffron font-bold underline">
                1070
              </a>{' '}
              / {t.infoModal.contactDistrictWord}{' '}
              <a href="tel:1077" className="text-ukNavy hover:text-ukSaffron font-bold underline">
                1077
              </a>
            </p>
            <p>
              <strong>{t.infoModal.contactEmailLabel}</strong>{' '}
              <a
                href="mailto:cmhelpline-uk@gov.in"
                className="text-ukNavy hover:text-ukSaffron font-bold underline"
              >
                cmhelpline-uk@gov.in
              </a>
            </p>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-ukNavy text-white text-xs font-bold"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
