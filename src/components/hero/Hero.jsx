// Top hero banner: headline, instant search dropdown, 5 quick-action buttons, CM profile card, and WhatsApp QR card.

import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  FilePlus2,
  MapPin,
  Compass,
  Download,
  ShieldCheck,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  X,
  ExternalLink,
  SearchX,
  Mic,
  Share2,
  Volume2,
  AudioLines,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SERVICES, getLocalizedService } from '../../data/services';
import { isSpeechSupported, speakText } from '../../utils/speech';
import cmPhoto from '../../assets/cm-dhami.jpg';
import WhatsAppQR from '../common/WhatsAppQR';

export default function Hero() {
  const {
    t,
    lang,
    isDevanagari,
    searchQuery,
    setSearchQuery,
    setActivePillar,
    setGrievanceTab,
    setActiveModal,
    navigateTo,
    scrollToSection,
  } = useApp();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchBoxRef = useRef(null);

  // Close the instant-search dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!isDropdownOpen) return undefined;

    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsDropdownOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const matchingServices = trimmedQuery
    ? SERVICES.filter((s) => (
        s.name.toLowerCase().includes(trimmedQuery) ||
        s.hindiName.toLowerCase().includes(trimmedQuery) ||
        s.shortDesc.toLowerCase().includes(trimmedQuery) ||
        s.department.toLowerCase().includes(trimmedQuery) ||
        (s.hi?.shortDesc || '').toLowerCase().includes(trimmedQuery) ||
        (s.hi?.department || '').toLowerCase().includes(trimmedQuery)
      ))
    : [];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setIsDropdownOpen(false);
    navigateTo('portals', { pillar: 'all' });
  };

  const openServiceModal = (service) => {
    setIsDropdownOpen(false);
    setActiveModal({ type: 'service', service });
  };

  return (
    <section className="bg-gradient-to-br from-orange-50 via-white to-slate-100 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Headline, Live Search, 5 Quick Actions */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-100 border border-orange-300 text-ukSaffron text-xs sm:text-sm font-bold">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{t.hero.badge}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-ukNavy leading-tight tracking-tight">
              {t.hero.headline}
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm sm:text-base font-semibold text-ukEmerald flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{t.hero.tagline}</span>
              </p>
              {isSpeechSupported() && (
                <button
                  type="button"
                  onClick={() =>
                    speakText(`${t.hero.headline}. ${t.hero.tagline}. ${t.grievance.noAffidavitBanner}`, lang)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-100 hover:bg-sky-200 border border-sky-700 text-sky-950 text-xs font-bold"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.grievanceExtra.listenGuideBtn}</span>
                </button>
              )}
            </div>

            {/* Live Search Bar & Instant Dropdown */}
            <div className="relative" ref={searchBoxRef}>
              <form
                onSubmit={handleSearchSubmit}
                className="search-focus-wrap flex items-stretch shadow-md rounded-xl overflow-hidden border-2 border-ukBorder focus-within:border-ukSaffron focus-within:ring-2 focus-within:ring-ukSaffron focus-within:ring-offset-2 bg-white"
              >
                <div className="flex items-center pl-4 text-slate-600">
                  <Search className="w-5 h-5" aria-hidden="true" />
                </div>
                <label htmlFor="hero-service-search" className="sr-only">
                  {t.hero.searchPlaceholder}
                </label>
                <input
                  id="hero-service-search"
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActivePillar('all');
                    setIsDropdownOpen(true);
                  }}
                  placeholder={t.hero.searchPlaceholder}
                  className="w-full px-3 py-3.5 text-sm sm:text-base text-slate-900 placeholder:text-slate-600 focus:outline-none bg-white"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setIsDropdownOpen(false);
                    }}
                    aria-label={t.common.clearSearch}
                    className="px-2 text-slate-600 hover:text-slate-900"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="bg-ukSaffron hover:bg-ukSaffronDark text-white font-bold px-5 sm:px-6 text-sm transition-colors shrink-0"
                >
                  {t.hero.searchButton}
                </button>
              </form>

              {isDropdownOpen && trimmedQuery !== '' && (
                <div
                  aria-live="polite"
                  className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-72 overflow-y-auto divide-y divide-slate-100"
                >
                  {matchingServices.length > 0 ? (
                    matchingServices.map((svc) => {
                      const localized = getLocalizedService(svc, isDevanagari);
                      return (
                        <div
                          key={svc.id}
                          className="px-4 py-2.5 hover:bg-orange-50 flex items-center justify-between gap-3 transition-colors group"
                        >
                          <button
                            type="button"
                            onClick={() => openServiceModal(svc)}
                            className="flex-1 text-left min-w-0"
                          >
                            <p className="text-sm font-bold text-ukNavy group-hover:text-ukSaffron transition-colors truncate">
                              {localized.primaryName}
                            </p>
                            <p className="text-xs text-slate-600 truncate">
                              {localized.secondaryName} • {localized.department}
                            </p>
                          </button>
                          <div className="flex items-center gap-2 shrink-0">
                            {svc.portalUrl && (
                              <a
                                href={svc.portalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => setIsDropdownOpen(false)}
                                title={
                                  isDevanagari
                                    ? `${localized.primaryName} ${t.serviceModal.openOfficialSiteTitle}`
                                    : `Open ${localized.primaryName} ${t.serviceModal.openOfficialSiteTitle}`
                                }
                                className="text-[11px] font-semibold text-ukNavy hover:text-ukSaffronDark bg-slate-100 hover:bg-orange-100 border border-ukBorder hover:border-ukSaffron px-2 py-1 rounded-md transition-colors inline-flex items-center gap-1"
                              >
                                <span>{t.common.officialSite}</span>
                                <ExternalLink className="w-3 h-3 text-ukSaffron" aria-hidden="true" />
                                <span className="sr-only"> ({t.common.opensInNewTab})</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openServiceModal(svc)}
                              className="text-xs font-semibold text-ukSaffron hover:underline"
                            >
                              {t.common.viewArrow}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
                      <SearchX className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                      <span>{t.pillars.noResults}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 5 Quick-Action Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setGrievanceTab('register');
                  scrollToSection('grievance-section');
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white font-bold text-xs text-center shadow-sm transition-all"
              >
                <FilePlus2 className="w-5 h-5" aria-hidden="true" />
                <span>{t.hero.quickRegister}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGrievanceTab('track');
                  scrollToSection('grievance-section');
                }}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white font-bold text-xs text-center shadow-sm transition-all"
              >
                <MapPin className="w-5 h-5 text-ukSaffronLight" aria-hidden="true" />
                <span>{t.hero.quickTrack}</span>
              </button>

              <button
                type="button"
                onClick={() => navigateTo('portals', { pillar: 'all' })}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-white hover:bg-orange-50 text-ukNavy border border-ukBorder hover:border-ukSaffron font-bold text-xs text-center shadow-sm transition-colors"
              >
                <Compass className="w-5 h-5 text-ukSaffron" aria-hidden="true" />
                <span>{t.hero.quickExplore}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal({ type: 'certificate', tab: 'download' })}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-white hover:bg-emerald-50 text-ukNavy border border-ukBorder hover:border-ukEmerald font-bold text-xs text-center shadow-sm transition-colors"
              >
                <Download className="w-5 h-5 text-ukEmerald" aria-hidden="true" />
                <span>{t.hero.quickDownload}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModal({ type: 'certificate', tab: 'verify' })}
                className="col-span-2 sm:col-span-1 flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-white hover:bg-emerald-50 text-ukNavy border border-ukBorder hover:border-ukEmerald font-bold text-xs text-center shadow-sm transition-colors"
              >
                <ShieldCheck className="w-5 h-5 text-ukEmerald" aria-hidden="true" />
                <span>{t.hero.quickVerify}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Official CM Card + WhatsApp 1905 QR Connect */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border-2 border-orange-200 shadow-md p-5 flex items-center gap-4">
              <img
                src={cmPhoto}
                alt={t.hero.cmName}
                className="w-24 h-24 shrink-0 rounded-xl object-cover object-top border-2 border-ukSaffron/40 shadow-sm"
              />
              <div>
                <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-ukSaffron bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200 mb-1.5">
                  {t.common.govBadge}
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-ukNavy leading-snug">
                  {t.hero.cmName}
                </h2>
                <p className="text-sm font-bold text-ukSaffron">{t.hero.cmRole}</p>
                <p className="text-xs text-slate-600 mt-0.5">{t.hero.cmRoleEn}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal({ type: 'whatsapp' })}
              className="w-full text-left bg-emerald-50 hover:bg-emerald-100/80 border-2 border-ukEmerald rounded-2xl p-4 shadow-sm flex items-center gap-4 transition-all group"
            >
              <WhatsAppQR size="w-24 h-24" />
              <div className="flex-1 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ukEmerald uppercase tracking-wide mb-1">
                  <MessageCircle className="w-4 h-4 fill-ukEmerald text-white" aria-hidden="true" />
                  <span>{t.common.whatsappBotLabel}</span>
                </div>
                <p className="text-sm font-bold text-ukNavy group-hover:text-ukEmerald transition-colors leading-snug">
                  {t.hero.whatsappTitle}
                </p>
                <p className="text-xs text-slate-600 mt-1">{t.hero.whatsappSub}</p>
              </div>
            </button>

            {/* Shareable Zero-Literacy Voice Complaint Card */}
            <div className="bg-sky-50 border-2 border-sky-700 rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-ukSaffron text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Mic className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-ukNavy leading-snug">
                    {t.hero.voiceBannerTitle}
                  </p>
                  <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                    {t.hero.voiceBannerSub}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('voice', { lang })}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-xs font-extrabold shadow-sm"
                >
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.hero.voiceOpenBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'shareVoice', initialLang: lang })}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-xs font-extrabold shadow-sm"
                >
                  <Share2 className="w-4 h-4 text-ukSaffronLight shrink-0" aria-hidden="true" />
                  <span>{t.hero.voiceShareBtn}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('live')}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-xs font-extrabold shadow-sm"
              >
                <AudioLines className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.hero.liveAgentBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
