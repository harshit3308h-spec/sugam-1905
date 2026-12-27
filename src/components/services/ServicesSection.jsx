// Dedicated Essential Government Portals page (#portals):
// Holds all 15 official Uttarakhand portals with back button, search bar, pillar tabs, and direct links.

import React from 'react';
import {
  FileCheck2,
  ShieldAlert,
  Zap,
  GraduationCap,
  Mountain,
  CheckCircle2,
  Clock,
  ArrowRight,
  ArrowLeft,
  Layers,
  Search,
  X,
  ExternalLink,
  SearchX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PILLARS, SERVICES, getLocalizedService } from '../../data/services';

const ICON_MAP = {
  FileCheck2,
  ShieldAlert,
  Zap,
  GraduationCap,
  Mountain,
};

export default function ServicesSection() {
  const {
    t,
    isDevanagari,
    searchQuery,
    setSearchQuery,
    activePillar,
    setActivePillar,
    setActiveModal,
    navigateTo,
  } = useApp();

  const filteredServices = SERVICES.filter((service) => {
    const matchesPillar = activePillar === 'all' || service.pillar === activePillar;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      service.name.toLowerCase().includes(q) ||
      service.hindiName.toLowerCase().includes(q) ||
      service.shortDesc.toLowerCase().includes(q) ||
      service.department.toLowerCase().includes(q) ||
      (service.hi?.shortDesc || '').toLowerCase().includes(q) ||
      (service.hi?.department || '').toLowerCase().includes(q);
    return matchesPillar && matchesSearch;
  });

  return (
    <section id="services-section" className="py-10 bg-slate-50 border-b border-slate-200 min-h-[65vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Navigation */}
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="inline-flex items-center gap-1.5 mb-5 px-3.5 py-2 rounded-lg bg-white border border-ukBorder hover:border-ukSaffron text-ukNavy hover:text-ukSaffron text-xs font-bold shadow-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.infoModal.backToHome}</span>
        </button>

        {/* Page Heading & Counter */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ukNavy tracking-tight">
              {t.pillars.sectionTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 mt-1 max-w-3xl">
              {t.pillars.sectionSub}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span>
              {t.pillars.showingPrefix} <strong className="text-ukNavy">{filteredServices.length}</strong> / {SERVICES.length} {t.pillars.servicesWord}
            </span>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="ml-2 px-2.5 py-1 rounded bg-orange-100 text-ukSaffron hover:bg-orange-200 hover:text-ukSaffronDark font-bold border border-ukSaffron"
              >
                {t.pillars.clearSearch}
              </button>
            )}
          </div>
        </div>

        {/* Inline Portals Search Bar */}
        <div className="relative max-w-2xl mb-6">
          <div className="search-focus-wrap flex items-stretch rounded-xl overflow-hidden border-2 border-ukBorder focus-within:border-ukSaffron focus-within:ring-2 focus-within:ring-ukSaffron focus-within:ring-offset-2 bg-white shadow-sm">
            <div className="flex items-center pl-4 text-slate-600">
              <Search className="w-5 h-5" aria-hidden="true" />
            </div>
            <label htmlFor="portals-search-input" className="sr-only">
              {t.infoModal.portalsSearchPlaceholder}
            </label>
            <input
              id="portals-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.infoModal.portalsSearchPlaceholder}
              className="w-full px-3 py-3 text-sm text-slate-900 placeholder:text-slate-600 focus:outline-none bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.common.clearSearch}
                className="px-3 text-slate-600 hover:text-slate-900"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Pillar Filter Tabs (supports ArrowLeft / ArrowRight / Home / End) */}
        {(() => {
          const tabIds = ['all', ...PILLARS.map((p) => p.id)];
          const handleTabKeyDown = (e, currentIndex) => {
            let nextIndex = null;
            if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabIds.length;
            else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabIds.length) % tabIds.length;
            else if (e.key === 'Home') nextIndex = 0;
            else if (e.key === 'End') nextIndex = tabIds.length - 1;
            if (nextIndex !== null) {
              e.preventDefault();
              const nextId = tabIds[nextIndex];
              setActivePillar(nextId);
              document.getElementById(`pillar-tab-${nextId}`)?.focus();
            }
          };

          return (
            <div className="flex flex-wrap gap-2 mb-8" role="tablist" aria-label={t.common.pillarsTablist}>
              <button
                id="pillar-tab-all"
                type="button"
                role="tab"
                aria-selected={activePillar === 'all'}
                aria-controls="services-tabpanel"
                tabIndex={activePillar === 'all' ? 0 : -1}
                onClick={() => setActivePillar('all')}
                onKeyDown={(e) => handleTabKeyDown(e, 0)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-shadow ${
                  activePillar === 'all'
                    ? 'bg-ukNavy text-white border-ukNavy shadow-md underline underline-offset-4 decoration-2'
                    : 'bg-white text-slate-700 border-ukBorder hover:border-ukSaffron hover:text-ukSaffron'
                }`}
              >
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>{t.pillars.all} ({SERVICES.length})</span>
              </button>

              {PILLARS.map((pillar, idx) => {
                const Icon = ICON_MAP[pillar.icon];
                const isSelected = activePillar === pillar.id;
                return (
                  <button
                    key={pillar.id}
                    id={`pillar-tab-${pillar.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls="services-tabpanel"
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActivePillar(pillar.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx + 1)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-shadow ${
                      isSelected
                        ? 'bg-ukSaffron text-white border-ukSaffron shadow-md underline underline-offset-4 decoration-2'
                        : 'bg-white text-slate-700 border-ukBorder hover:border-ukSaffron hover:text-ukSaffron'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{t.pillars[pillar.key]}</span>
                  </button>
                );
              })}
            </div>
          );
        })()}

        {/* Service Cards Grid */}
        <div
          id="services-tabpanel"
          role="tabpanel"
          aria-labelledby={`pillar-tab-${activePillar}`}
        >
          {filteredServices.length === 0 ? (
            <div role="status" className="bg-white rounded-2xl border border-ukBorder p-10 text-center">
              <SearchX className="w-8 h-8 text-slate-600 mx-auto mb-2" aria-hidden="true" />
              <p className="text-slate-700 font-semibold">{t.pillars.noResults}</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActivePillar('all');
                }}
                className="mt-4 px-4 py-2 rounded-lg bg-ukSaffron text-white text-sm font-bold hover:bg-ukSaffronDark"
              >
                {t.pillars.clearSearch}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredServices.map((service) => {
                const pillarObj = PILLARS.find((p) => p.id === service.pillar);
                const PillarIcon = ICON_MAP[pillarObj?.icon || 'FileCheck2'];
                const localized = getLocalizedService(service, isDevanagari);
                return (
                  <article
                    key={service.id}
                    className="bg-white rounded-2xl border border-slate-200 hover:border-ukSaffron hover:shadow-lg p-5 flex flex-col justify-between transition-all group"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg border ${pillarObj?.accent}`}
                        >
                          <PillarIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.pillars[service.pillar]}</span>
                        </span>
                        {service.noAffidavit && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-emerald-50 text-ukEmerald border border-emerald-600 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.pillars.noAffidavitBadge}</span>
                          </span>
                        )}
                      </div>

                      <h2 className="text-lg font-extrabold text-ukNavy">
                        <button
                          type="button"
                          onClick={() => setActiveModal({ type: 'service', service })}
                          className="text-left group-hover:text-ukSaffron hover:underline transition-colors"
                        >
                          {localized.primaryName}
                        </button>
                      </h2>
                      <p className="text-xs font-semibold text-slate-600 mb-2">{localized.secondaryName}</p>
                      <p className="text-sm text-slate-600 leading-relaxed">{localized.shortDesc}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                        <Clock className="w-3.5 h-3.5 text-ukSaffron" aria-hidden="true" />
                        <span>{localized.sla}</span>
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={service.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-ukNavy hover:text-ukSaffron underline underline-offset-2"
                        >
                          <span>{t.common.officialSite}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-ukSaffron shrink-0" aria-hidden="true" />
                          <span className="sr-only"> ({t.common.opensInNewTab})</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setActiveModal({ type: 'service', service })}
                          className="inline-flex items-center gap-1 text-xs font-bold text-ukSaffron hover:text-ukSaffronDark hover:underline"
                        >
                          <span>{t.pillars.viewDetails}</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
