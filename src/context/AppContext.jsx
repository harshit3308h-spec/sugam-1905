// Shared app state: language, accessibility settings, search/filter, complaints, surveys, login, active page, and active modal.

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { TRANSLATIONS } from '../data/translations';
import { INITIAL_COMPLAINTS, INITIAL_VOICE_DEMO_COMPLAINTS } from '../data/complaints';
import { parseHashRoute, isValidLang } from '../utils/shareLink';
import { stopSpeech } from '../utils/speech';

const AppContext = createContext(null);

const STORAGE_KEY_COMPLAINTS = 'sugam_1905_complaints_v1';
const STORAGE_KEY_SURVEYS = 'sugam_1905_surveys_v1';
const STORAGE_KEY_DEMO_DISMISSED = 'sugam_1905_voice_demo_dismissed_v1';

// Regional UI keys use Devanagari script; map them to 'hi' so screen readers pick a Devanagari voice cleanly.
const HTML_LANG_MAP = {
  en: 'en',
  hi: 'hi',
  gar: 'hi',
  kum: 'hi',
  jau: 'hi',
};

function readInitialRoute() {
  if (typeof window === 'undefined') return { page: 'home', lang: null };
  const parsed = parseHashRoute(window.location.hash);
  return { page: parsed.page || 'home', lang: parsed.lang };
}

function isDemoDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY_DEMO_DISMISSED) === '1';
  } catch {
    return false;
  }
}

export function AppProvider({ children }) {
  const initialRoute = useRef(readInitialRoute()).current;

  const [lang, setLang] = useState(() => (initialRoute.lang && isValidLang(initialRoute.lang) ? initialRoute.lang : 'en'));
  const [highContrast, setHighContrast] = useState(false);
  const [fontScale, setFontScale] = useState('normal'); // 'small' | 'normal' | 'large'
  const [searchQuery, setSearchQuery] = useState('');
  const [activePillar, setActivePillar] = useState('all');
  const [grievanceTab, setGrievanceTab] = useState('register'); // 'register' | 'track'
  const [trackedId, setTrackedId] = useState('UK-1905-2026-1001');
  const [user, setUser] = useState(null); // { role: 'citizen' | 'officer', name, identifier }
  const [activePage, setActivePage] = useState(initialRoute.page); // 'home' | 'portals' | 'voice' | 'care'
  const [voiceDemosHidden, setVoiceDemosHidden] = useState(isDemoDismissed);
  const pendingScrollRef = useRef(null);

  // Active modal object (or null when closed). See ModalContainer.jsx for all supported `type` values.
  const [activeModal, setActiveModal] = useState(null);

  // Persistent complaints in localStorage (merges 2 clearly labeled sample voice demos once unless dismissed)
  const [complaints, setComplaints] = useState(() => {
    const dismissed = isDemoDismissed();
    try {
      const saved = localStorage.getItem(STORAGE_KEY_COMPLAINTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (dismissed) {
            return parsed.filter((c) => !c.isDemoSample);
          }
          const hasAnyDemo = parsed.some((c) => c.isDemoSample);
          return hasAnyDemo ? parsed : [...INITIAL_VOICE_DEMO_COMPLAINTS, ...parsed];
        }
      }
    } catch {
      // Fallback to initial sample complaints
    }
    return dismissed
      ? INITIAL_COMPLAINTS
      : [...INITIAL_VOICE_DEMO_COMPLAINTS, ...INITIAL_COMPLAINTS];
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

  // Stop speech synthesis whenever leaving the voice complaint page
  useEffect(() => {
    if (activePage !== 'voice') {
      stopSpeech();
    }
  }, [activePage]);

  const addComplaint = (newComplaint) => {
    setComplaints((prev) => [newComplaint, ...prev]);
    setTrackedId(newComplaint.id);
  };

  const updateComplaint = (id, patch) => {
    setComplaints((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const deleteComplaint = (id) => {
    setComplaints((prev) => prev.filter((item) => item.id !== id));
  };

  const dismissVoiceDemos = () => {
    try {
      localStorage.setItem(STORAGE_KEY_DEMO_DISMISSED, '1');
    } catch {
      // Ignore storage errors
    }
    setVoiceDemosHidden(true);
    setComplaints((prev) => prev.filter((item) => !item.isDemoSample));
  };

  const restoreVoiceDemos = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_DEMO_DISMISSED);
    } catch {
      // Ignore storage errors
    }
    setVoiceDemosHidden(false);
    setComplaints((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const missing = INITIAL_VOICE_DEMO_COMPLAINTS.filter((d) => !existingIds.has(d.id));
      return missing.length > 0 ? [...missing, ...prev] : prev;
    });
  };

  const addSurvey = (surveyEntry) => {
    setSurveys((prev) => [surveyEntry, ...prev]);
  };

  // Keep active page (and #voice?lang=XX language) in sync with browser Back / Forward & direct links
  useEffect(() => {
    const syncFromHash = () => {
      const { page, lang: hashLang } = parseHashRoute(window.location.hash);
      if (hashLang && isValidLang(hashLang)) {
        setLang(hashLang);
      }
      if (page) {
        setActivePage(page);
      }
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

  // Update language and keep #voice?lang=XX hash synchronized when on the voice page
  const setLangSynced = (nextLang) => {
    if (!isValidLang(nextLang)) return;
    setLang(nextLang);
    if (activePage === 'voice' && typeof window !== 'undefined') {
      const nextHash = `#voice?lang=${nextLang}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
      }
    }
  };

  // Switch between 'home', 'portals', 'voice', and 'care'
  const navigateTo = (page, { pillar, scrollTo, lang: targetLang } = {}) => {
    if (pillar) setActivePillar(pillar);

    if (targetLang && isValidLang(targetLang)) {
      setLang(targetLang);
    }

    if (page === 'portals') {
      if (window.location.hash !== '#portals') {
        window.location.hash = 'portals';
      }
      setActivePage('portals');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (page === 'voice') {
      const safeLang = targetLang && isValidLang(targetLang) ? targetLang : lang;
      const nextHash = `#voice?lang=${safeLang}`;
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
      setActivePage('voice');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (page === 'care') {
      if (window.location.hash !== '#care') {
        window.location.hash = 'care';
      }
      setActivePage('care');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (['#portals', '#care'].includes(window.location.hash) || window.location.hash.startsWith('#voice')) {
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
  const pendingVoiceCount = complaints.filter(
    (c) => c.source === 'voice' && c.callbackStatus === 'pending_morning_call'
  ).length;

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang: setLangSynced,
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
        updateComplaint,
        deleteComplaint,
        voiceDemosHidden,
        dismissVoiceDemos,
        restoreVoiceDemos,
        pendingVoiceCount,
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
