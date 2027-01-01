// Site footer: official address, clickable contacts, GIGW 3.0 policies, and prototype ownership / last updated line.

import React from 'react';
import { MapPin, PhoneCall, Mail, Star, ShieldCheck, Lock } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function Footer() {
  const { t, lang, user, setActiveModal, setGrievanceTab, navigateTo } = useApp();

  return (
    <footer className="bg-ukNavyDark text-slate-200 border-t-4 border-ukSaffronLight">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Column 1: Official Address & Clickable Contacts */}
          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-white">
              {t.portalName}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed flex items-start gap-2">
              <MapPin className="w-4 h-4 text-ukSaffronLight shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t.footer.address}</span>
            </p>
            <p className="text-xs text-slate-300 flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-ukSaffronLight shrink-0" aria-hidden="true" />
              <span>
                {t.footer.helplineLabel}{' '}
                <a href="tel:1905" className="font-bold text-white underline hover:text-ukSaffronLight">
                  1905
                </a>
              </span>
            </p>
            <p className="text-xs text-slate-300 flex items-center gap-2">
              <Mail className="w-4 h-4 text-ukSaffronLight shrink-0" aria-hidden="true" />
              <a
                href="mailto:cmhelpline-uk@gov.in"
                className="underline hover:text-ukSaffronLight transition-colors"
              >
                cmhelpline-uk@gov.in
              </a>
            </p>
          </div>

          {/* Column 2: Useful Links & GIGW Policies */}
          <div>
            <h4 className="text-sm font-extrabold text-white uppercase tracking-wider mb-3">
              {t.footer.usefulLinksTitle}
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'info', page: 'about' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.aboutLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'info', page: 'govOrder' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.govOrderLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'manual', tab: 'manual' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.manualLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'manual', tab: 'cpgrams' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.cpgramsLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'info', page: 'privacy' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.privacyLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'info', page: 'policies' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.policiesLink}
                </button>
              </li>
              <li className="pt-1 border-t border-slate-700/70">
                <button
                  type="button"
                  onClick={() => navigateTo('portals', { pillar: 'all' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.essentialPortalsLink}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Citizen Services */}
          <div>
            <h4 className="text-sm font-extrabold text-white uppercase tracking-wider mb-3">
              {t.footer.citizenServicesTitle}
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setGrievanceTab('register');
                    navigateTo('home', { scrollTo: 'grievance-section' });
                  }}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.registerLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setGrievanceTab('track');
                    navigateTo('home', { scrollTo: 'grievance-section' });
                  }}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.trackLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('portals', { pillar: 'p1' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.apuniBhulekhLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'certificate', tab: 'verify' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.verifyCertLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'whatsapp' })}
                  className="hover:text-ukSaffronLight transition-colors text-left"
                >
                  {t.footer.whatsappBotLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('voice', { lang })}
                  className="hover:text-ukSaffronLight transition-colors text-left font-bold text-amber-300"
                >
                  {t.footer.voiceLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('live')}
                  className="hover:text-ukSaffronLight transition-colors text-left font-bold text-emerald-300"
                >
                  {t.footer.liveAgentLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('care')}
                  className="inline-flex items-center gap-1.5 hover:text-ukSaffronLight transition-colors text-left"
                >
                  {user?.role !== 'officer' && <Lock className="w-3.5 h-3.5 text-ukSaffronLight shrink-0" aria-hidden="true" />}
                  <span>{t.footer.careQueueLink}</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Citizen Feedback & Hackathon Trust */}
          <div className="space-y-3">
            <h4 className="text-sm font-extrabold text-white uppercase tracking-wider">
              {t.footer.feedbackTitle}
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t.footer.feedbackSub}
            </p>
            <button
              type="button"
              onClick={() => setActiveModal({ type: 'survey' })}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ukSaffron hover:bg-ukSaffronDark text-white text-xs font-bold transition-colors"
            >
              <Star className="w-4 h-4 fill-white" aria-hidden="true" />
              <span>{t.footer.surveyBtn}</span>
            </button>
            <div className="pt-2 flex items-center gap-1.5 text-[11px] text-emerald-300 font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.footer.trustBadge}</span>
            </div>
          </div>
        </div>

        {/* GIGW 3.0 Mandatory Accessibility & Help Bar */}
        <div className="mt-8 pt-4 border-t border-slate-700/80 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-300">
          <button
            type="button"
            onClick={() => setActiveModal({ type: 'info', page: 'accessibility' })}
            className="hover:text-ukSaffronLight underline underline-offset-2 transition-colors"
          >
            {t.footer.accessibilityLink}
          </button>
          <button
            type="button"
            onClick={() => setActiveModal({ type: 'info', page: 'screenReader' })}
            className="hover:text-ukSaffronLight underline underline-offset-2 transition-colors"
          >
            {t.footer.screenReaderLink}
          </button>
          <button
            type="button"
            onClick={() => setActiveModal({ type: 'info', page: 'help' })}
            className="hover:text-ukSaffronLight underline underline-offset-2 transition-colors"
          >
            {t.footer.helpLink}
          </button>
          <button
            type="button"
            onClick={() => setActiveModal({ type: 'info', page: 'sitemap' })}
            className="hover:text-ukSaffronLight underline underline-offset-2 transition-colors"
          >
            {t.footer.sitemapLink}
          </button>
        </div>

        {/* Bottom Prototype Ownership, Last Updated Date & Team Attribution */}
        <div className="mt-4 pt-4 border-t border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p className="text-center sm:text-left">{t.footer.copyright}</p>
          <p className="text-center sm:text-right">
            {t.footer.hackathonTeam} • <strong className="text-slate-200">{t.footer.teamMembers}</strong> {t.footer.institution}
          </p>
        </div>
      </div>
    </footer>
  );
}
