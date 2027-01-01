// Main site header: branding, navigation links, toll-free 1905 badge, and quick action strip.

import React, { useState } from 'react';
import {
  PhoneCall,
  Menu,
  X,
  FilePlus2,
  ClipboardList,
  Globe2,
  BookOpen,
  Landmark,
  Mic,
  Headphones,
  Lock,
  AudioLines,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import UttarakhandEmblem from '../common/UttarakhandEmblem';

export default function Header() {
  const {
    t,
    user,
    activePage,
    activeModal,
    grievanceTab,
    setActiveModal,
    setGrievanceTab,
    setSearchQuery,
    navigateTo,
    pendingVoiceCount,
    lang,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hoveredAction, setHoveredAction] = useState(null);
  const [pressedAction, setPressedAction] = useState(null);

  let activeAction = 'register';
  if (activeModal?.type === 'manual') {
    activeAction = activeModal.tab === 'cpgrams' ? 'cpgrams' : 'manual';
  } else if (activePage === 'portals') {
    activeAction = 'allServices';
  } else if (activePage === 'care') {
    activeAction = 'careQueue';
  } else if (activePage === 'voice') {
    activeAction = 'voiceComplaint';
  } else if (activePage === 'live') {
    activeAction = 'liveAgent';
  } else if (grievanceTab === 'track') {
    activeAction = 'myComplaints';
  }

  // Only one action-strip button can be highlighted at a time (press > hover > current page/tab/modal)
  const highlightedAction = pressedAction ?? hoveredAction ?? activeAction;

  const isOfficer = user?.role === 'officer';
  const actionItems = [
    { id: 'register', label: t.actionStrip.register, Icon: FilePlus2 },
    { id: 'voiceComplaint', label: t.actionStrip.voiceComplaint, Icon: Mic },
    { id: 'liveAgent', label: t.actionStrip.liveAgent, Icon: AudioLines },
    { id: 'myComplaints', label: t.actionStrip.myComplaints, Icon: ClipboardList },
    {
      id: 'careQueue',
      label: t.actionStrip.careQueue,
      Icon: isOfficer ? Headphones : Lock,
      badge: isOfficer ? pendingVoiceCount : 0,
    },
    { id: 'cpgrams', label: t.actionStrip.cpgrams, Icon: Globe2 },
    { id: 'manual', label: t.actionStrip.manual, Icon: BookOpen },
    { id: 'allServices', label: t.actionStrip.allServices, Icon: Landmark },
  ];

  const handleNavClick = (action) => {
    setMobileMenuOpen(false);
    if (action === 'home') {
      navigateTo('home');
    } else {
      setActiveModal({ type: 'info', page: action });
    }
  };

  const handleActionClick = (action) => {
    setMobileMenuOpen(false);
    setHoveredAction(null);
    setPressedAction(null);
    if (action === 'register') {
      setGrievanceTab('register');
      navigateTo('home', { scrollTo: 'grievance-section' });
    } else if (action === 'myComplaints') {
      setGrievanceTab('track');
      navigateTo('home', { scrollTo: 'grievance-section' });
    } else if (action === 'cpgrams') {
      setActiveModal({ type: 'manual', tab: 'cpgrams' });
    } else if (action === 'manual') {
      setActiveModal({ type: 'manual', tab: 'manual' });
    } else if (action === 'allServices') {
      setSearchQuery('');
      navigateTo('portals', { pillar: 'all' });
    } else if (action === 'voiceComplaint') {
      navigateTo('voice', { lang });
    } else if (action === 'liveAgent') {
      navigateTo('live');
    } else if (action === 'careQueue') {
      navigateTo('care');
    }
  };

  return (
    <header className="bg-white shadow-sm lg:sticky lg:top-0 z-40 border-b border-slate-200">
      {/* Main Brand & Primary Nav Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex items-center justify-between gap-4">
          {/* Official Branding */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-3 text-left group"
          >
            <UttarakhandEmblem />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg sm:text-xl font-extrabold text-ukNavy tracking-tight group-hover:text-ukSaffron transition-colors">
                  {t.portalName}
                </span>
                <span className="hidden md:inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-ukEmerald border border-emerald-600">
                  {t.portalTag}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-600">
                {t.govTitle} <span className="text-slate-600" aria-hidden="true">|</span> {t.govSubtitle}
              </p>
            </div>
          </button>

          {/* Desktop Main Nav + 1905 Badge */}
          <div className="hidden lg:flex items-center gap-5">
            <nav aria-label={t.common.mainNav} className="flex items-center gap-4 text-xs font-bold text-ukNavy">
              <button
                type="button"
                onClick={() => handleNavClick('home')}
                className="hover:text-ukSaffron transition-colors py-1"
              >
                {t.nav.home}
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('about')}
                className="hover:text-ukSaffron transition-colors py-1"
              >
                {t.nav.about}
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('govOrder')}
                className="hover:text-ukSaffron transition-colors py-1"
              >
                {t.nav.govOrder}
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('privacy')}
                className="hover:text-ukSaffron transition-colors py-1"
              >
                {t.nav.privacy}
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('contact')}
                className="hover:text-ukSaffron transition-colors py-1"
              >
                {t.nav.contact}
              </button>
            </nav>

            {/* Toll-Free 1905 Badge */}
            <a
              href="tel:1905"
              className="flex items-center gap-2 bg-orange-50 border-2 border-ukSaffron text-ukSaffron hover:bg-orange-100 hover:border-ukSaffronDark hover:text-ukSaffronDark px-3.5 py-1.5 rounded-lg transition-colors shadow-sm"
            >
              <PhoneCall className="w-4 h-4 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              <div className="leading-tight">
                <span className="block text-[10px] uppercase font-bold tracking-wider">
                  {t.tollFree}
                </span>
                <span className="block text-base font-extrabold leading-none">1905</span>
              </div>
            </a>
          </div>

          {/* Mobile Menu Button & 1905 Pill */}
          <div className="flex lg:hidden items-center gap-2">
            <a
              href="tel:1905"
              className="inline-flex items-center gap-1 bg-ukSaffron text-white font-extrabold text-sm px-2.5 py-1.5 rounded-md"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>1905</span>
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={t.common.toggleMenu}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav"
              className="p-2 rounded-md border border-ukBorder text-ukNavy hover:bg-slate-100 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Nav */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav"
            aria-label={t.common.mobileNav}
            className="lg:hidden mt-3 pt-3 border-t border-slate-200 grid grid-cols-2 gap-2 text-xs font-bold text-ukNavy"
          >
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="text-left px-3 py-2 rounded bg-slate-50 hover:bg-orange-50 hover:text-ukSaffron"
            >
              {t.nav.home}
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('about')}
              className="text-left px-3 py-2 rounded bg-slate-50 hover:bg-orange-50 hover:text-ukSaffron"
            >
              {t.nav.about}
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('govOrder')}
              className="text-left px-3 py-2 rounded bg-slate-50 hover:bg-orange-50 hover:text-ukSaffron"
            >
              {t.nav.govOrder}
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('privacy')}
              className="text-left px-3 py-2 rounded bg-slate-50 hover:bg-orange-50 hover:text-ukSaffron"
            >
              {t.nav.privacy}
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('contact')}
              className="col-span-2 text-left px-3 py-2 rounded bg-slate-50 hover:bg-orange-50 hover:text-ukSaffron"
            >
              {t.nav.contact}
            </button>
          </nav>
        )}
      </div>

      {/* Official Action Strip (Deep Navy with Saffron Accent) */}
      <div className="bg-ukNavy text-white border-t-2 border-ukSaffronLight">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className="flex flex-wrap xl:flex-nowrap items-center justify-center xl:justify-between gap-1 py-1.5 text-[11px] xl:text-xs font-bold"
            onPointerLeave={(e) => {
              if (e.pointerType !== 'touch') setHoveredAction(null);
              setPressedAction(null);
            }}
          >
            {actionItems.map(({ id, label, Icon, badge }) => {
              const isActive = activeAction === id;
              const isHighlighted = highlightedAction === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleActionClick(id)}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'touch') setHoveredAction(id);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== 'touch') {
                      setHoveredAction((prev) => (prev === id ? null : prev));
                    }
                    setPressedAction((prev) => (prev === id ? null : prev));
                  }}
                  onPointerDown={() => setPressedAction(id)}
                  onPointerUp={() => setPressedAction((prev) => (prev === id ? null : prev))}
                  onPointerCancel={() => setPressedAction((prev) => (prev === id ? null : prev))}
                  aria-current={
                    isActive
                      ? ((id === 'allServices' && activePage === 'portals') ||
                          (id === 'careQueue' && activePage === 'care') ||
                          (id === 'liveAgent' && activePage === 'live')
                          ? 'page'
                          : 'true')
                      : undefined
                  }
                  className={`inline-flex items-center gap-1 px-2 xl:px-2.5 py-2 rounded whitespace-nowrap ${
                    isHighlighted
                      ? 'bg-ukSaffronLight text-ukNavyDark'
                      : 'text-white'
                  } ${isActive ? 'underline underline-offset-4 decoration-2' : ''}`}
                >
                  <Icon
                    className={`w-4 h-4 ${isHighlighted ? 'text-ukNavyDark' : 'text-ukSaffronLight'}`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                  {badge > 0 && (
                    <span
                      className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold ${
                        isHighlighted ? 'bg-ukNavyDark text-white' : 'bg-ukSaffronLight text-ukNavyDark'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
