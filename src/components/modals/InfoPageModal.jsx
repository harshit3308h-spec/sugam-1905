// Information popup for About, Gov Orders, Privacy, Contact, Accessibility Statement,
// Screen Reader Access, Website Policies, Help/FAQ, and Sitemap.

import React from 'react';
import { X, FileText, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SERVICES, getLocalizedService } from '../../data/services';

export default function InfoPageModal({ page, onClose }) {
  const { t, isDevanagari, setActiveModal, navigateTo } = useApp();

  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-ukSaffronLight" aria-hidden="true" />
          <h3 id="modal-title" className="text-lg font-extrabold">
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
            <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <strong>{t.infoModal.wimLabel}</strong> {t.infoModal.wimValue}
            </p>
          </div>
        )}

        {page === 'accessibility' && (
          <div className="space-y-4">
            <p>{t.infoModal.accessibilityIntro}</p>
            <div>
              <h4 className="font-extrabold text-ukNavy mb-2">{t.infoModal.accessibilityFeaturesTitle}</h4>
              <ul className="list-disc list-inside space-y-1.5">
                {t.infoModal.accessibilityFeatures.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-slate-800">
              <strong>{t.infoModal.accessibilityNoteTitle}:</strong> {t.infoModal.accessibilityNoteText}
            </div>
          </div>
        )}

        {page === 'screenReader' && (
          <div className="space-y-4">
            <p>{t.infoModal.screenReaderIntro}</p>
            <div>
              <h4 className="font-extrabold text-ukNavy mb-2">{t.infoModal.screenReaderListTitle}</h4>
              <ul className="space-y-2">
                {t.infoModal.screenReaders.map((sr) => (
                  <li key={sr.name} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <strong className="text-ukNavy">{sr.name}:</strong> {sr.desc}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-extrabold text-ukNavy mb-2">{t.infoModal.keyboardGuideTitle}</h4>
              <ul className="list-disc list-inside space-y-1.5 text-xs">
                {t.infoModal.keyboardGuide.map((shortcut, idx) => (
                  <li key={idx}>{shortcut}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {page === 'policies' && (
          <ul className="space-y-2.5">
            {t.infoModal.policiesList.map((policy) => (
              <li key={policy.title} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="block text-ukNavy mb-0.5">{policy.title}</strong>
                <span>{policy.text}</span>
              </li>
            ))}
          </ul>
        )}

        {page === 'help' && (
          <ul className="space-y-2.5">
            {t.infoModal.faqList.map((faq) => (
              <li key={faq.q} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="block text-ukNavy mb-0.5">{faq.q}</strong>
                <span>{faq.a}</span>
              </li>
            ))}
          </ul>
        )}

        {page === 'sitemap' && (
          <div className="space-y-4">
            <div>
              <h4 className="font-extrabold text-ukNavy mb-2">{t.infoModal.sitemapSectionsTitle}</h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigateTo('home');
                    }}
                    className="text-ukNavy hover:text-ukSaffron underline"
                  >
                    {t.infoModal.sitemapHome}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigateTo('portals', { pillar: 'all' });
                    }}
                    className="text-ukNavy hover:text-ukSaffron underline"
                  >
                    {t.infoModal.sitemapServices}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigateTo('home', { scrollTo: 'grievance-section' });
                    }}
                    className="text-ukNavy hover:text-ukSaffron underline"
                  >
                    {t.infoModal.sitemapGrievance}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal({ type: 'info', page: 'accessibility' })}
                    className="text-ukNavy hover:text-ukSaffron underline"
                  >
                    {t.footer.accessibilityLink}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal({ type: 'info', page: 'screenReader' })}
                    className="text-ukNavy hover:text-ukSaffron underline"
                  >
                    {t.footer.screenReaderLink}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal({ type: 'info', page: 'policies' })}
                    className="text-ukNavy hover:text-ukSaffron underline"
                  >
                    {t.footer.policiesLink}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal({ type: 'info', page: 'help' })}
                    className="text-ukNavy hover:text-ukSaffron underline"
                  >
                    {t.footer.helpLink}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal({ type: 'info', page: 'contact' })}
                    className="text-ukNavy hover:text-ukSaffron underline"
                  >
                    {t.nav.contact}
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-extrabold text-ukNavy mb-2">{t.infoModal.sitemapPortalsTitle}</h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                {SERVICES.map((svc) => {
                  const localized = getLocalizedService(svc, isDevanagari);
                  return (
                    <li key={svc.id}>
                      <a
                        href={svc.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-ukNavy hover:text-ukSaffron underline"
                      >
                        <span>{localized.primaryName}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span className="sr-only"> ({t.common.opensInNewTab})</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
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
