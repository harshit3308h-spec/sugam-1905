// Shared app state: language, accessibility settings, search/filter, complaints, surveys, session,
// active page, hash routes (#home, #portals, #voice?lang=XX, #care, #cert?id=...), and active modal.
// Privacy rule: Supabase-authenticated officer PII stays strictly in memory and is purged on sign-out.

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
  fetchPublicSamplesRemote,
  getCurrentOfficerSession,
  subscribeToOfficerAuthChanges,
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

function buildPublicDefaults(dismissed = isDemoDismissed()) {
  return dismissed
    ? [...INITIAL_COMPLAINTS]
    : [...INITIAL_VOICE_DEMO_COMPLAINTS, ...INITIAL_COMPLAINTS];
}

function readPublicLocalComplaints() {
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
  return buildPublicDefaults(dismissed);
}

function readPublicLocalSurveys() {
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
  const userRef = useRef(user);

  // Keep userRef synchronized for async auth callbacks.
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Active modal object (or null when closed). See ModalContainer.jsx for supported `type` values.
  const [activeModal, setActiveModal] = useState(() =>
    initialRoute.certId
      ? { type: 'certificate', tab: 'verify', certId: initialRoute.certId }
      : null
  );

  // Citizen/public complaints live in localStorage; Supabase officer-fetched complaints stay memory-only.
  const [complaints, setComplaints] = useState(readPublicLocalComplaints);
  const [surveys, setSurveys] = useState(readPublicLocalSurveys);

  const purgeOfficerSessionData = useCallback(() => {
    setOfficerSyncError('');
    setOfficerLoading(false);
    setComplaints(readPublicLocalComplaints());
    setSurveys(readPublicLocalSurveys());
  }, []);

  const setUser = useCallback(
    (nextUser) => {
      const wasSupabaseOfficer = userRef.current?.authMode === 'supabase';
      if (nextUser === null && wasSupabaseOfficer) {
        signOutOfficerRemote();
        purgeOfficerSessionData();
      }
      userRef.current = nextUser;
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
    },
    [purgeOfficerSessionData]
  );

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
      } else if (cRes.ok) {
        setOfficerSyncError(sRes.reason || 'Could not load citizen ratings from server.');
      }
      return { ok: cRes.ok && sRes.ok };
    } finally {
      setOfficerLoading(false);
    }
  }, []);

  // Hydrate real Supabase Officer session & subscribe to session expiry/sign-out events
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let active = true;

    getCurrentOfficerSession().then((officer) => {
      if (!active) return;
      if (officer) {
        userRef.current = officer;
        setUserState(officer);
        refreshOfficerData();
      } else {
        // Fetch sanitized public sample demo complaints from the live backend (masked phones).
        fetchPublicSamplesRemote().then((remoteSamples) => {
          if (!active || !remoteSamples || userRef.current?.authMode === 'supabase') return;
          const dismissed = isDemoDismissed();
          const filteredSamples = dismissed
            ? remoteSamples.filter((s) => !s.isDemoSample)
            : remoteSamples;
          setComplaints((prev) => {
            const nonDemoLocal = prev.filter((c) => !c.isDemoSample);
            return [...filteredSamples, ...nonDemoLocal];
          });
        });
      }
    });

    const unsubscribe = subscribeToOfficerAuthChanges(() => {
      if (!active || userRef.current?.authMode !== 'supabase') return;
      userRef.current = null;
      setUserState(null);
      purgeOfficerSessionData();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [refreshOfficerData, purgeOfficerSessionData]);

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

  // Persist ONLY non-officer-Supabase complaints so unmasked citizen PII fetched by officers
  // is never dumped into localStorage on shared office computers.
  useEffect(() => {
    if (user?.authMode === 'supabase') return;
    try {
      localStorage.setItem(STORAGE_KEY_COMPLAINTS, JSON.stringify(complaints));
    } catch {
      // Ignore quota errors
    }
  }, [complaints, user?.authMode]);

  useEffect(() => {
    if (user?.authMode === 'supabase') return;
    try {
      localStorage.setItem(STORAGE_KEY_SURVEYS, JSON.stringify(surveys));
    } catch {
      // Ignore quota errors
    }
  }, [surveys, user?.authMode]);

  // Stop speech synthesis whenever leaving the voice complaint page or switching modal
  useEffect(() => {
    stopSpeech();
  }, [activePage, activeModal]);

  const addComplaint = async (newComplaint, media = null) => {
    if (!isSupabaseConfigured) {
      setComplaints((prev) => [newComplaint, ...prev]);
      setTrackedId(newComplaint.id);
      return { ok: true, synced: false, mode: 'local', id: newComplaint.id, complaint: newComplaint, mediaErrors: [] };
    }

    const remote = await submitComplaintRemote(newComplaint, media || {});
    if (remote.ok) {
      const canonicalId = remote.id || newComplaint.id;
      const merged = {
        ...newComplaint,
        ...(remote.complaint || {}),
        ...remote.mediaPaths,
        id: canonicalId,
        synced: true,
        mediaErrors: remote.mediaErrors || [],
      };
      setComplaints((prev) => [merged, ...prev]);
      setTrackedId(canonicalId);
      return {
        ok: true,
        synced: true,
        mode: 'supabase',
        id: canonicalId,
        complaint: merged,
        mediaErrors: remote.mediaErrors || [],
      };
    }

    // Explicit 4xx validation / rate-limit rejection: do NOT fake-save locally.
    if (remote.httpStatus >= 400 && remote.httpStatus < 500) {
      return {
        ok: false,
        synced: false,
        rejected: true,
        httpStatus: remote.httpStatus,
        mode: 'supabase',
        reason: remote.reason,
        retryAfterSec: remote.retryAfterSec || null,
      };
    }

    // Network/offline or 5xx error: keep locally marked pending so rural hill users never lose their report.
    const offlineRecord = { ...newComplaint, synced: false, syncError: remote.reason || 'offline' };
    setComplaints((prev) => [offlineRecord, ...prev]);
    setTrackedId(offlineRecord.id);
    return {
      ok: true,
      synced: false,
      mode: 'local',
      id: offlineRecord.id,
      complaint: offlineRecord,
      reason: remote.reason || 'offline',
      mediaErrors: [],
    };
  };

  const applyRemoteComplaintUpdate = useCallback((updatedComplaint) => {
    if (!updatedComplaint?.id) return;
    setComplaints((prev) =>
      prev.map((item) =>
        item.id === updatedComplaint.id
          ? { ...item, ...updatedComplaint, synced: true }
          : item
      )
    );
  }, []);

  const updateComplaint = async (id, patch, actorLabel = 'Officer Desk') => {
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
    if (!currentItem) return { ok: false, reason: 'not_found' };
    const updatedPreview = buildUpdated(currentItem);

    if (isSupabaseConfigured && user?.authMode === 'supabase') {
      setOfficerSyncError('');
      const res = await updateComplaintRemote(id, patch, updatedPreview.statusHistory);
      if (!res.ok) {
        setOfficerSyncError(res.reason || 'Could not save update to server.');
        return { ok: false, reason: res.reason };
      }
    }

    setComplaints((prev) => prev.map((item) => (item.id === id ? buildUpdated(item) : item)));
    return { ok: true };
  };

  const reopenComplaint = (id, reason = '') => {
    const cleanReason = String(reason || '').trim() || 'Citizen requested re-open and review.';
    setComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        // Never silently mutate a server-synced complaint without a verified Edge Function response.
        if (isSupabaseConfigured && item.synced) return item;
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

  const deleteComplaint = async (id) => {
    const target = complaints.find((item) => item.id === id);
    if (!target) return { ok: false, reason: 'not_found' };

    let storageWarning = null;
    if (isSupabaseConfigured && user?.authMode === 'supabase') {
      setOfficerSyncError('');
      const res = await deleteComplaintRemote(target);
      if (!res.ok) {
        setOfficerSyncError(res.reason || 'Could not delete complaint from server.');
        return { ok: false, reason: res.reason };
      }
      storageWarning = res.storageWarning || null;
      if (storageWarning) {
        setOfficerSyncError(`Record deleted, but media cleanup reported: ${storageWarning}`);
      }
    }

    if (target.audioId) deleteAudioClip(target.audioId).catch(() => {});
    if (target.photoId) deletePhotoClip(target.photoId).catch(() => {});
    if (target.pdfId) deletePdfClip(target.pdfId).catch(() => {});
    setComplaints((prev) => prev.filter((item) => item.id !== id));
    return { ok: true, storageWarning };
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
    if (userRef.current?.authMode === 'supabase') {
      signOutOfficerRemote();
    }
    const mediaRes = await clearAllMediaClips();
    userRef.current = null;
    setUserState(null);
    setOfficerSyncError('');
    setVoiceDemosHidden(false);
    setSurveys([]);
    setComplaints(buildPublicDefaults(false));
    setTrackedId('UK-1905-2026-1001');
    return { ok: true, mediaCleared: mediaRes.ok };
  };

  const addSurvey = async (surveyEntry) => {
    if (!isSupabaseConfigured) {
      setSurveys((prev) => [surveyEntry, ...prev]);
      return { ok: true, synced: false, mode: 'local' };
    }
    const res = await submitSurveyRemote(surveyEntry);
    if (res.ok) {
      setSurveys((prev) => [{ ...surveyEntry, synced: true }, ...prev]);
      return { ok: true, synced: true, mode: 'supabase' };
    }
    if (res.httpStatus >= 400 && res.httpStatus < 500) {
      return { ok: false, synced: false, rejected: true, mode: 'supabase', reason: res.reason };
    }
    setSurveys((prev) => [{ ...surveyEntry, synced: false }, ...prev]);
    return { ok: true, synced: false, mode: 'local', reason: res.reason };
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

    if (page === 'live') {
      if (window.location.hash !== '#live') {
        window.location.hash = 'live';
      }
      setActivePage('live');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (
      ['#portals', '#care', '#live'].includes(window.location.hash) ||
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
        applyRemoteComplaintUpdate,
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
