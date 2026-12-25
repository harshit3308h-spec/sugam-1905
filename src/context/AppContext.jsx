// Shared app state: language, accessibility settings, search/filter, complaints, surveys, login, and active modal.

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { TRANSLATIONS } from '../data/translations';
import { INITIAL_COMPLAINTS } from '../data/complaints';

const AppContext = createContext(null);

const STORAGE_KEY_COMPLAINTS = 'sugam_1905_complaints_v1';
const STORAGE_KEY_SURVEYS = 'sugam_1905_surveys_v1';

// Regional UI keys use Devanagari script; map them to 'hi' so screen readers pick a Devanagari voice cleanly.
const HTML_LANG_MAP = {
  en: 'en',
  hi: 'hi',
  gar: 'hi',
  kum: 'hi',
  jau: 'hi',
};

export function AppProvider({ children }) {
  const [lang, setLang] = useState('en');
  const [highContrast, setHighContrast] = useState(false);
  const [fontScale, setFontScale] = useState('normal'); // 'small' | 'normal' | 'large'
  const [searchQuery, setSearchQuery] = useState('');
  const [activePillar, setActivePillar] = useState('all');
  const [grievanceTab, setGrievanceTab] = useState('register'); // 'register' | 'track'
  const [trackedId, setTrackedId] = useState('UK-1905-2026-1001');
  const [user, setUser] = useState(null); // { role: 'citizen' | 'officer', name, identifier }
  const [activePage, setActivePage] = useState(() => (
    typeof window !== 'undefined' && window.location.hash === '#portals' ? 'portals' : 'home'
  ));
  const pendingScrollRef = useRef(null);

  // Active modal object (or null when closed). See ModalContainer.jsx for all supported `type` values.
  const [activeModal, setActiveModal] = useState(null);

  // Persistent complaints in localStorage
  const [complaints, setComplaints] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_COMPLAINTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to initial sample complaints
    }
    return INITIAL_COMPLAINTS;
  });

  // Persistent surveys in localStorage
  const [surveys, setSurveys] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SURVEYS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  // Sync <html lang="..."> when switching languages
  useEffect(() => {
    document.documentElement.lang = HTML_LANG_MAP[lang] || 'en';
  }, [lang]);

  // Sync High Contrast class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }
  }, [highContrast]);

  // Sync Font Size to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (fontScale === 'small') root.style.fontSize = '14px';
    else if (fontScale === 'large') root.style.fontSize = '18px';
    else root.style.fontSize = '16px';
  }, [fontScale]);

  // Persist complaints
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_COMPLAINTS, JSON.stringify(complaints));
    } catch {
      // Ignore quota errors
    }
  }, [complaints]);

  // Persist surveys
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SURVEYS, JSON.stringify(surveys));
    } catch {
      // Ignore quota errors
    }
  }, [surveys]);

  const addComplaint = (newComplaint) => {
    setComplaints((prev) => [newComplaint, ...prev]);
    setTrackedId(newComplaint.id);
  };

  const addSurvey = (surveyEntry) => {
    setSurveys((prev) => [surveyEntry, ...prev]);
  };

  // Keep active page in sync with browser Back / Forward and #portals hash
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === '#portals') {
        setActivePage('portals');
      } else if (hash === '' || hash === '#' || hash === '#home' || hash === '#grievance-section') {
        setActivePage('home');
      }
      // Leave `#main-content` skip link on whichever page is currently open
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  // Scroll to target section after switching back to the home page
  useEffect(() => {
    if (pendingScrollRef.current) {
      const targetId = pendingScrollRef.current;
      pendingScrollRef.current = null;
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [activePage]);

  const scrollToSection = (elementId) => {
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Switch between 'home' (complaint portal) and 'portals' (all 15 essential government links)
  const navigateTo = (page, { pillar, scrollTo } = {}) => {
    if (pillar) setActivePillar(pillar);

    if (page === 'portals') {
      if (window.location.hash !== '#portals') {
        window.location.hash = 'portals';
      }
      setActivePage('portals');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (window.location.hash === '#portals') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }

    if (scrollTo) {
      if (activePage === 'home') {
        scrollToSection(scrollTo);
      } else {
        pendingScrollRef.current = scrollTo;
        setActivePage('home');
      }
    } else {
      setActivePage('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isDevanagari = lang !== 'en';

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        isDevanagari,
        highContrast,
        setHighContrast,
        fontScale,
        setFontScale,
        searchQuery,
        setSearchQuery,
        activePillar,
        setActivePillar,
        grievanceTab,
        setGrievanceTab,
        trackedId,
        setTrackedId,
        complaints,
        addComplaint,
        surveys,
        addSurvey,
        user,
        setUser,
        activeModal,
        setActiveModal,
        activePage,
        navigateTo,
        scrollToSection,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
