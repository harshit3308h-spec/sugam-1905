// Shared app state: language, accessibility settings, search/filter, complaints, surveys, demo session,
// active page, hash routes (#home, #portals, #voice?lang=XX, #care, #cert?id=...), and active modal.

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { TRANSLATIONS } from '../data/translations';
import { INITIAL_COMPLAINTS, INITIAL_VOICE_DEMO_COMPLAINTS } from '../data/complaints';
import { parseHashRoute, isValidLang } from '../utils/shareLink';
import { stopSpeech } from '../utils/speech';
import { clearAllMediaClips, deleteAudioClip, deletePhotoClip, deletePdfClip } from '../utils/voiceStorage';
import { computeSlaDueAt, nextEscalationLevel } from '../data/uttarakhandLocations';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
  submitComplaintRemote,
  submitSurveyRemote,
  getCurrentOfficerSession,
  signOutOfficerRemote,
  fetchOfficerComplaintsRemote,
  fetchOfficerSurveysRemote,
  updateComplaintRemote,
  deleteComplaintRemote,
} from '../services/apiAdapter';

const AppContext = createContext(null);

const STORAGE_KEY_COMPLAINTS = 'sugam_1905_complaints_v1';
const STORAGE_KEY_SURVEYS = 'sugam_1905_surveys_v1';
const STORAGE_KEY_DEMO_DISMISSED = 'sugam_1905_voice_demo_dismissed_v1';
const SESSION_KEY_USER = 'sugam_1905_demo_session_v1';
export const SESSION_KEY_FORM_DRAFT = 'sugam_1905_form_draft_v1';

// Regional UI keys use Devanagari script; map them to 'hi' so screen readers pick a Devanagari voice cleanly.
const HTML_LANG_MAP = {
  en: 'en',
  hi: 'hi',
  gar: 'hi',
  kum: 'hi',
  jau: 'hi',
};

function readInitialRoute() {
  if (typeof window === 'undefined') return { page: 'home', lang: null, certId: null };
  const parsed = parseHashRoute(window.location.hash);
  return {
    page: parsed.page || 'home',
    lang: parsed.lang,
    certId: parsed.certId || null,
  };
}

function isDemoDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY_DEMO_DISMISSED) === '1';
  } catch {
    return false;
  }
}

function readInitialUser() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY_USER);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.name) return null;
    // When Supabase Auth is configured, never trust an unsigned sessionStorage officer record.
    if (parsed.role === 'officer' && isSupabaseConfigured) {
      return null;
    }
    if (parsed.role === 'citizen' || parsed.role === 'officer') {
      return {
        role: parsed.role,
        name: parsed.name,
        identifier: parsed.identifier || '',
        departmentScope: parsed.departmentScope || 'all',
        districtScope: parsed.districtScope || 'all',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function stageLabel(stage) {
  if (stage === 4) return 'Resolved';
  if (stage === 3) return 'Field Verification';
  if (stage === 2) return 'Assigned to Dept';
  return 'Registered';
}

function stageLabelHi(stage) {
  if (stage === 4) return 'निस्तारित';
  if (stage === 3) return 'क्षेत्रीय सत्यापन';
  if (stage === 2) return 'विभाग को आवंटित';
  return 'पंजीकृत';
}

export function AppProvider({ children }) {
  const [initialRoute] = useState(readInitialRoute);

  // Bare `#voice` (without explicit `?lang=`) defaults to Hindi ('hi') for rural non-readers.
  const [lang, setLang] = useState(() => {
    if (initialRoute.lang && isValidLang(initialRoute.lang)) return initialRoute.lang;
    if (initialRoute.page === 'voice') return 'hi';
    return 'en';
  });
  const [highContrast, setHighContrast] = useState(false);
  const [fontScale, setFontScale] = useState('normal'); // 'small' | 'normal' | 'large'
  const [searchQuery, setSearchQuery] = useState('');
  const [activePillar, setActivePillar] = useState('all');
  const [grievanceTab, setGrievanceTab] = useState('register'); // 'register' | 'track'
  const [trackedId, setTrackedId] = useState('UK-1905-2026-1001');
  const [user, setUserState] = useState(readInitialUser);
  const [activePage, setActivePage] = useState(initialRoute.page); // 'home' | 'portals' | 'voice' | 'care'
  const [voiceDemosHidden, setVoiceDemosHidden] = useState(isDemoDismissed);
  const [officerLoading, setOfficerLoading] = useState(false);
  const [officerSyncError, setOfficerSyncError] = useState('');
  const [backendMode] = useState(isSupabaseConfigured ? 'supabase' : 'local');
  const pendingScrollRef = useRef(null);

  // Active modal object (or null when closed). See ModalContainer.jsx for supported `type` values.
  const [activeModal, setActiveModal] = useState(() =>
    initialRoute.certId
      ? { type: 'certificate', tab: 'verify', certId: initialRoute.certId }
      : null
  );

  // Persistent complaints in localStorage (merges clearly labeled sample voice demos once unless dismissed)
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

  const setUser = (nextUser) => {
    if (nextUser === null && user?.authMode === 'supabase') {
      signOutOfficerRemote();
      setOfficerSyncError('');
    }
    setUserState(nextUser);
    try {
      // Never cache Supabase-authenticated officer privilege in sessionStorage; Supabase manages JWT securely.
      if (nextUser && nextUser.authMode !== 'supabase') {
        sessionStorage.setItem(SESSION_KEY_USER, JSON.stringify(nextUser));
      } else {
        sessionStorage.removeItem(SESSION_KEY_USER);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const refreshOfficerData = useCallback(async () => {
    if (!isSupabaseConfigured) return { ok: false, reason: 'not_configured' };
    setOfficerLoading(true);
    setOfficerSyncError('');
    try {
      const [cRes, sRes] = await Promise.all([
        fetchOfficerComplaintsRemote(),
        fetchOfficerSurveysRemote(),
      ]);
      if (cRes.ok) {
        setComplaints(cRes.rows);
      } else {
        setOfficerSyncError(cRes.reason || 'Could not load complaints from server.');
      }
      if (sRes.ok) {
        setSurveys(sRes.rows);
      }
      return { ok: cRes.ok };
    } finally {
      setOfficerLoading(false);
    }
  }, []);

  // Hydrate real Supabase Officer session on page load when configured
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let active = true;
    getCurrentOfficerSession().then((officer) => {
      if (!active || !officer) return;
      setUserState(officer);
      refreshOfficerData();
    });
    return () => {
      active = false;
    };
  }, [refreshOfficerData]);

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

  // Stop speech synthesis whenever leaving the voice complaint page or switching modal
  useEffect(() => {
    stopSpeech();
  }, [activePage, activeModal]);

  const addComplaint = async (newComplaint, media = null) => {
    setComplaints((prev) => [newComplaint, ...prev]);
    setTrackedId(newComplaint.id);

    if (!isSupabaseConfigured) {
      return { ok: true, synced: false, mode: 'local' };
    }

    const remote = await submitComplaintRemote(newComplaint, media || {});
    if (remote.ok) {
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === newComplaint.id
            ? { ...c, ...remote.mediaPaths, synced: true }
            : c
        )
      );
      return { ok: true, synced: true, mode: 'supabase' };
    }
    return { ok: true, synced: false, mode: 'local', reason: remote.reason };
  };

  const updateComplaint = (id, patch, actorLabel = 'Officer Desk') => {
    const buildUpdated = (item) => {
      const nextStage = patch.stage ?? item.stage;
      const nextNoteEn = Object.prototype.hasOwnProperty.call(patch, 'officerNote')
        ? patch.officerNote
        : item.officerNote;
      const nextNoteHi = patch.hi?.officerNote ?? item.hi?.officerNote ?? nextNoteEn;
      const nextCallbackStatus = patch.callbackStatus ?? item.callbackStatus;
      const changedMeaningfully =
        nextStage !== item.stage ||
        nextNoteEn !== item.officerNote ||
        nextNoteHi !== (item.hi?.officerNote ?? item.officerNote) ||
        nextCallbackStatus !== item.callbackStatus;

      const existingHistory = Array.isArray(item.statusHistory) ? item.statusHistory : [];
      const isCalledBack = nextCallbackStatus === 'called' && nextStage === 3;
      const statusHistory = patch.statusHistory
        ? patch.statusHistory
        : changedMeaningfully
          ? [
              ...existingHistory,
              {
                stage: nextStage,
                status: isCalledBack ? 'Called Back' : stageLabel(nextStage),
                statusHi: isCalledBack ? 'कॉल हो चुकी' : stageLabelHi(nextStage),
                note: nextNoteEn,
                noteHi: nextNoteHi,
                timestamp: new Date().toISOString(),
                actor: actorLabel,
              },
            ]
          : existingHistory;

      return { ...item, ...patch, statusHistory };
    };

    const currentItem = complaints.find((item) => item.id === id);
    const updatedPreview = currentItem ? buildUpdated(currentItem) : null;

    setComplaints((prev) => prev.map((item) => (item.id === id ? buildUpdated(item) : item)));

    if (updatedPreview && isSupabaseConfigured && user?.authMode === 'supabase') {
      updateComplaintRemote(id, patch, updatedPreview.statusHistory).catch(() => {});
    }
  };

  const reopenComplaint = (id, reason = '') => {
    const cleanReason = String(reason || '').trim() || 'Citizen requested re-open and review.';
    setComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextLevel = nextEscalationLevel(item.escalationLevel || 'L1');
        const now = new Date();
        const nextDue = computeSlaDueAt(item.categoryId || 'other', now);
        const noteEn = `Re-opened & escalated to ${nextLevel}: ${cleanReason}`;
        const noteHi = `पुनः खोली गई एवं ${nextLevel} पर अग्रेषित: ${cleanReason}`;
        const existingHistory = Array.isArray(item.statusHistory) ? item.statusHistory : [];
        return {
          ...item,
          stage: 2,
          reopened: true,
          escalationLevel: nextLevel,
          callbackStatus: item.source === 'voice' ? 'pending_morning_call' : item.callbackStatus,
          slaDueAt: nextDue,
          officerNote: noteEn,
          hi: item.hi
            ? { ...item.hi, officerNote: noteHi }
            : { subject: item.subject, description: item.description, filedDate: item.filedDate, officerNote: noteHi },
          statusHistory: [
            ...existingHistory,
            {
              stage: 2,
              status: `Re-opened (${nextLevel})`,
              statusHi: `पुनः खोली गई (${nextLevel})`,
              note: noteEn,
              noteHi,
              timestamp: now.toISOString(),
              actor: 'Citizen Escalation',
            },
          ],
        };
      })
    );
  };

  const deleteComplaint = (id) => {
    const target = complaints.find((item) => item.id === id);
    if (target?.audioId) deleteAudioClip(target.audioId).catch(() => {});
    if (target?.photoId) deletePhotoClip(target.photoId).catch(() => {});
    if (target?.pdfId) deletePdfClip(target.pdfId).catch(() => {});
    if (target && isSupabaseConfigured && user?.authMode === 'supabase') {
      deleteComplaintRemote(target).catch(() => {});
    }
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

  const clearAllLocalData = async () => {
    try {
      localStorage.removeItem(STORAGE_KEY_COMPLAINTS);
      localStorage.removeItem(STORAGE_KEY_SURVEYS);
      localStorage.removeItem(STORAGE_KEY_DEMO_DISMISSED);
    } catch {
      // Ignore storage errors
    }
    try {
      sessionStorage.removeItem(SESSION_KEY_USER);
      sessionStorage.removeItem(SESSION_KEY_FORM_DRAFT);
    } catch {
      // Ignore storage errors
    }
    const mediaRes = await clearAllMediaClips();
    setUserState(null);
    setVoiceDemosHidden(false);
    setSurveys([]);
    setComplaints([...INITIAL_VOICE_DEMO_COMPLAINTS, ...INITIAL_COMPLAINTS]);
    setTrackedId('UK-1905-2026-1001');
    return { ok: true, mediaCleared: mediaRes.ok };
  };

  const addSurvey = (surveyEntry) => {
    setSurveys((prev) => [surveyEntry, ...prev]);
    if (isSupabaseConfigured) {
      submitSurveyRemote(surveyEntry).catch(() => {});
    }
  };

  // Keep active page, #voice?lang=XX, and #cert?id=XXXX in sync with browser Back / Forward & direct links
  useEffect(() => {
    const syncFromHash = () => {
      const { page, lang: hashLang, certId } = parseHashRoute(window.location.hash);
      if (hashLang && isValidLang(hashLang)) {
        setLang(hashLang);
      } else if (page === 'voice') {
        setLang('hi');
      }
      if (certId) {
        setActiveModal({ type: 'certificate', tab: 'verify', certId });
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

    if (
      ['#portals', '#care'].includes(window.location.hash) ||
      window.location.hash.startsWith('#voice') ||
      window.location.hash.startsWith('#cert')
    ) {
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
        reopenComplaint,
        deleteComplaint,
        voiceDemosHidden,
        dismissVoiceDemos,
        restoreVoiceDemos,
        clearAllLocalData,
        pendingVoiceCount,
        surveys,
        addSurvey,
        user,
        setUser,
        backendMode,
        officerLoading,
        officerSyncError,
        refreshOfficerData,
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
