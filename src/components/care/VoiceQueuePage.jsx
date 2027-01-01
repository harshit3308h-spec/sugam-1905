// Customer Care / Officer Voice Callback Queue & Analytics Dashboard (`#care`):
// - Protected by frontend demo RBAC gate (requires `user?.role === 'officer'`; production uses MeriPehchaan / JanParichay SSO).
// - Enforces Officer department & district scope, SLA badges, urgency/district filters, pagination,
//   inline delete confirmation (no window.confirm), CSV formula-injection-safe export, and 2-tab Analytics view.

import React, { useMemo, useState } from 'react';
import {
  PhoneCall,
  Mic,
  Share2,
  Search,
  Trash2,
  Sunrise,
  CheckCircle2,
  Clock,
  Info,
  RotateCcw,
  EyeOff,
  Save,
  MapPin,
  ExternalLink,
  AlertTriangle,
  Users,
  Lock,
  Download,
  BarChart3,
  FileText,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LANGUAGES } from '../../data/translations';
import {
  UTTARAKHAND_DISTRICTS,
  getDistrictDisplay,
  getDepartmentDisplay,
} from '../../data/complaints';
import { getSlaStatus } from '../../data/uttarakhandLocations';
import { VOICE_DEPARTMENTS, getVoiceDepartmentById } from '../../data/voiceDepartments';
import { VOICE_TRANSLATIONS } from '../../data/voiceTranslations';
import {
  formatPhoneDisplay,
  formatDuration,
  escapeCsvCell,
  maskPhone,
  isValidCoordinates,
} from '../../utils/shareLink';
import VoiceAudioPlayer from '../voice/VoiceAudioPlayer';
import VoicePhotoViewer from '../voice/VoicePhotoViewer';
import PdfAttachmentLink from '../common/PdfAttachmentLink';
import AnalyticsDashboard from './AnalyticsDashboard';

const URGENCY_RANK = { urgent: 0, many: 1, one: 2 };
const STATUS_RANK = { pending_morning_call: 0, called: 1, resolved: 2 };
const PAGE_SIZE = 10;

function statusToStage(callbackStatus) {
  if (callbackStatus === 'resolved') return 4;
  if (callbackStatus === 'called') return 3;
  return 1;
}

export default function VoiceQueuePage() {
  const {
    lang,
    isDevanagari,
    t,
    user,
    backendMode,
    officerLoading,
    officerSyncError,
    refreshOfficerData,
    complaints,
    surveys,
    updateComplaint,
    deleteComplaint,
    voiceDemosHidden,
    dismissVoiceDemos,
    restoreVoiceDemos,
    setActiveModal,
    navigateTo,
  } = useApp();

  const vt = VOICE_TRANSLATIONS[lang] || VOICE_TRANSLATIONS.en;

  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'web' | 'analytics'
  const [statusFilter, setStatusFilter] = useState('all');
  const [webStageFilter, setWebStageFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [urgencyFilter, setUrgencyFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [savedNoticeId, setSavedNoticeId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [includeUnmaskedCsv, setIncludeUnmaskedCsv] = useState(false);

  const isOfficer = user?.role === 'officer';
  const officerDeptScope = user?.departmentScope || 'all';
  const officerDistrictScope = user?.districtScope || 'all';
  const isNodalOfficer = officerDistrictScope === 'all';

  // Scoped complaints for voice queue, web grievances, and analytics.
  // Unassigned 'Confirm on Call' voice complaints stay scoped to Nodal (all-district) officers to avoid cross-district PII leakage.
  const scopedAllComplaints = useMemo(() => {
    if (!isOfficer) return [];
    return complaints.filter((c) => {
      if (officerDeptScope !== 'all' && c.categoryId !== officerDeptScope) return false;
      if (officerDistrictScope !== 'all' && c.district !== officerDistrictScope) {
        return false;
      }
      return true;
    });
  }, [complaints, isOfficer, officerDeptScope, officerDistrictScope]);

  const voiceComplaints = useMemo(
    () => scopedAllComplaints.filter((c) => c.source === 'voice'),
    [scopedAllComplaints]
  );

  const webComplaints = useMemo(
    () => scopedAllComplaints.filter((c) => c.source !== 'voice'),
    [scopedAllComplaints]
  );

  const filteredWeb = useMemo(() => {
    const q = search.trim().toLowerCase();
    return webComplaints
      .filter((item) => {
        if (webStageFilter !== 'all' && String(item.stage) !== webStageFilter) return false;
        if (deptFilter !== 'all' && item.categoryId !== deptFilter) return false;
        if (districtFilter !== 'all' && item.district !== districtFilter) return false;
        if (q) {
          const hit =
            item.id.toLowerCase().includes(q) ||
            (item.subject || '').toLowerCase().includes(q) ||
            (item.mobile || '').includes(q.replace(/\D/g, '') || q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => (b.filedAt || '').localeCompare(a.filedAt || ''));
  }, [webComplaints, webStageFilter, deptFilter, districtFilter, search]);

  const webTotalPages = Math.max(1, Math.ceil(filteredWeb.length / PAGE_SIZE));
  const safeWebPage = Math.min(page, webTotalPages);
  const paginatedWeb = filteredWeb.slice((safeWebPage - 1) * PAGE_SIZE, safeWebPage * PAGE_SIZE);

  const hasDemoEntries = voiceComplaints.some((c) => c.isDemoSample);

  const stats = useMemo(
    () => ({
      pending: voiceComplaints.filter((c) => c.callbackStatus === 'pending_morning_call').length,
      called: voiceComplaints.filter((c) => c.callbackStatus === 'called').length,
      resolved: voiceComplaints.filter((c) => c.callbackStatus === 'resolved').length,
    }),
    [voiceComplaints]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return voiceComplaints
      .filter((item) => {
        if (statusFilter !== 'all' && item.callbackStatus !== statusFilter) return false;
        if (deptFilter !== 'all' && item.categoryId !== deptFilter) return false;
        if (urgencyFilter !== 'all' && (item.urgency || 'one') !== urgencyFilter) return false;
        if (districtFilter !== 'all' && item.district !== districtFilter) return false;
        if (q) {
          const hit =
            item.id.toLowerCase().includes(q) ||
            (item.mobile || '').includes(q.replace(/\D/g, '') || q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sDiff = (STATUS_RANK[a.callbackStatus] ?? 9) - (STATUS_RANK[b.callbackStatus] ?? 9);
        if (sDiff !== 0) return sDiff;
        const uDiff = (URGENCY_RANK[a.urgency || 'one'] ?? 2) - (URGENCY_RANK[b.urgency || 'one'] ?? 2);
        if (uDiff !== 0) return uDiff;
        return (b.filedAt || '').localeCompare(a.filedAt || '');
      });
  }, [voiceComplaints, statusFilter, deptFilter, urgencyFilter, districtFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Strict Officer RBAC Gate — never render PII/audio/GPS/photos when signed out or citizen.
  if (!isOfficer) {
    return (
      <section className="py-16 bg-slate-50 min-h-[65vh] flex items-center justify-center px-4">
        <div className="max-w-lg w-full bg-white rounded-3xl border-2 border-ukNavy shadow-lg p-6 sm:p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-orange-100 text-ukSaffron flex items-center justify-center mx-auto border-2 border-ukSaffron/40">
            <Lock className="w-8 h-8" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold text-ukNavy">{vt.care.gateTitle}</h1>
          <p className="text-sm text-slate-700 leading-relaxed">{vt.care.gateSub}</p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setActiveModal({ type: 'login', defaultRole: 'officer' })}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-sm font-extrabold shadow-md"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>{vt.care.gateBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('voice', { lang })}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border-2 border-ukNavy bg-white hover:bg-slate-50 text-ukNavy text-sm font-bold"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>{vt.care.openVoiceBtn}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleStatusChange = async (item, nextStatus) => {
    const nextStage = statusToStage(nextStatus);
    await updateComplaint(
      item.id,
      { callbackStatus: nextStatus, stage: nextStage },
      `${user.name} (${user.identifier})`
    );
  };

  const handleSaveNote = async (item) => {
    const fallbackNote = isDevanagari && item.hi?.officerNote ? item.hi.officerNote : (item.officerNote || '');
    const draft = (noteDrafts[item.id] ?? fallbackNote).trim();
    if (!draft) return;

    const patch = isDevanagari
      ? {
          hi: item.hi
            ? { ...item.hi, officerNote: draft }
            : {
                subject: item.subject,
                description: item.description,
                filedDate: item.filedDate,
                officerNote: draft,
              },
        }
      : { officerNote: draft };

    const res = await updateComplaint(
      item.id,
      patch,
      `${user.name} (${user.identifier})`
    );
    if (!res?.ok) return;
    setSavedNoticeId(item.id);
    setTimeout(() => {
      setSavedNoticeId((prev) => (prev === item.id ? null : prev));
    }, 2000);
  };

  const handleWebStageChange = async (item, nextStageNum) => {
    await updateComplaint(
      item.id,
      { stage: Number(nextStageNum) },
      `${user.name} (${user.identifier})`
    );
  };

  const handleExportCsv = () => {
    const isWebTab = activeTab === 'web';
    const exportRows = isWebTab ? filteredWeb : filtered;
    const exportUnmasked = isNodalOfficer && includeUnmaskedCsv;
    const headers = [
      'Ticket ID',
      'Source',
      'Status / Stage',
      'Urgency',
      'Department',
      'District',
      'Mobile',
      'Language',
      'Filed Date',
      'SLA Due At',
      'Escalation',
      'Officer Note',
    ];
    const rows = exportRows.map((item) => [
      item.id,
      item.source || 'web',
      item.source === 'voice' ? item.callbackStatus : `stage_${item.stage}`,
      item.urgency || 'one',
      item.department,
      item.district,
      exportUnmasked ? item.mobile : maskPhone(item.mobile),
      item.voiceLang || 'web',
      item.filedDate,
      item.slaDueAt || '',
      item.escalationLevel || 'L1',
      isDevanagari && item.hi?.officerNote ? item.hi.officerNote : (item.officerNote || ''),
    ]);
    const csvLines = [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csvLines}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sugam-1905-${isWebTab ? 'web-grievances' : 'voice-queue'}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status) => {
    if (status === 'resolved') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-ukEmerald border border-ukEmerald">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{vt.care.filterResolved}</span>
        </span>
      );
    }
    if (status === 'called') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-sky-100 text-sky-900 border border-sky-700">
          <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{vt.care.filterCalled}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-950 border border-amber-600">
        <Sunrise className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{vt.care.filterPending}</span>
      </span>
    );
  };

  const renderSlaBadge = (item) => {
    const sla = getSlaStatus(item.slaDueAt, item.stage);
    if (sla.state === 'resolved' || sla.state === 'none') return null;
    if (sla.state === 'overdue') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-900 border border-rose-700">
          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
          <span>{t.grievanceExtra.slaOverdue} {sla.daysDelta} {t.grievanceExtra.slaDaysWord}</span>
        </span>
      );
    }
    if (sla.state === 'due_soon') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-950 border border-amber-600">
          <Clock className="w-3 h-3" aria-hidden="true" />
          <span>{t.grievanceExtra.slaDueSoon} {sla.daysDelta} {t.grievanceExtra.slaHoursWord}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-ukEmerald border border-ukEmerald">
        <Clock className="w-3 h-3" aria-hidden="true" />
        <span>{t.grievanceExtra.slaOnTrack} {sla.daysDelta} {t.grievanceExtra.slaDaysWord}</span>
      </span>
    );
  };

  const scopeLabel = `${
    officerDeptScope === 'all' ? t.loginModal.deptScopeAll : (vt.dept.labels[officerDeptScope] || officerDeptScope)
  } • ${
    officerDistrictScope === 'all' ? t.loginModal.districtScopeAll : getDistrictDisplay(officerDistrictScope, isDevanagari)
  }`;

  const handleTabKeyDown = (e, currentTab) => {
    const order = ['queue', 'web', 'analytics'];
    const idx = order.indexOf(currentTab);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % order.length : (idx - 1 + order.length) % order.length;
      const next = order[nextIdx];
      setActiveTab(next);
      setPage(1);
      document.getElementById(`care-tab-${next}`)?.focus();
    }
  };

  return (
    <section className="py-8 sm:py-10 bg-slate-50 min-h-[70vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Heading & Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ukNavy tracking-tight">
              {vt.care.pageTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600">
              {vt.care.pageSub}
            </p>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-ukEmerald bg-emerald-50 border border-ukEmerald/40 px-2.5 py-1 rounded-full">
              <span>{vt.care.scopePrefix}</span>
              <span>{scopeLabel}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {backendMode === 'supabase' && (
              <button
                type="button"
                disabled={officerLoading}
                onClick={() => refreshOfficerData()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-ukEmerald text-ukEmerald text-sm font-extrabold shadow-sm disabled:opacity-60"
              >
                <RotateCcw className={`w-4 h-4 ${officerLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{officerLoading ? (isDevanagari ? 'लोड हो रहा...' : 'Syncing…') : (isDevanagari ? 'रीफ़्रेश करें' : 'Refresh Live')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border-2 border-ukNavy text-ukNavy text-sm font-extrabold shadow-sm"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{vt.care.exportCsvBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('voice', { lang })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-sm font-extrabold shadow-sm"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>{vt.care.openVoiceBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveModal({ type: 'shareVoice', initialLang: lang })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-sm font-extrabold shadow-sm"
            >
              <Share2 className="w-4 h-4 text-ukSaffronLight" aria-hidden="true" />
              <span>{vt.care.shareVoiceBtn}</span>
            </button>
          </div>
        </div>

        {/* 3-Tab Switcher: Voice Callback Queue | Web Grievances | Analytics & Citizen Ratings */}
        {officerSyncError && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-400 px-4 py-2.5 text-xs font-bold text-rose-900">
            {officerSyncError}
          </div>
        )}
        <div className="space-y-2.5">
          <div role="tablist" aria-label={vt.care.pageTitle} className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            <button
              id="care-tab-queue"
              type="button"
              role="tab"
              aria-selected={activeTab === 'queue'}
              aria-controls="care-panel-queue"
              tabIndex={activeTab === 'queue' ? 0 : -1}
              onClick={() => {
                setActiveTab('queue');
                setPage(1);
              }}
              onKeyDown={(e) => handleTabKeyDown(e, 'queue')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-extrabold border-2 ${
                activeTab === 'queue'
                  ? 'bg-ukNavy text-white border-ukNavy underline underline-offset-4 decoration-2'
                  : 'bg-white text-ukNavy border-ukBorder hover:bg-slate-100'
              }`}
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>{vt.care.tabQueue} ({voiceComplaints.length})</span>
            </button>

            <button
              id="care-tab-web"
              type="button"
              role="tab"
              aria-selected={activeTab === 'web'}
              aria-controls="care-panel-web"
              tabIndex={activeTab === 'web' ? 0 : -1}
              onClick={() => {
                setActiveTab('web');
                setPage(1);
              }}
              onKeyDown={(e) => handleTabKeyDown(e, 'web')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-extrabold border-2 ${
                activeTab === 'web'
                  ? 'bg-ukEmerald text-white border-ukEmerald underline underline-offset-4 decoration-2'
                  : 'bg-white text-ukNavy border-ukBorder hover:bg-slate-100'
              }`}
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>{vt.care.tabWebQueue} ({webComplaints.length})</span>
            </button>

            <button
              id="care-tab-analytics"
              type="button"
              role="tab"
              aria-selected={activeTab === 'analytics'}
              aria-controls="care-panel-analytics"
              tabIndex={activeTab === 'analytics' ? 0 : -1}
              onClick={() => setActiveTab('analytics')}
              onKeyDown={(e) => handleTabKeyDown(e, 'analytics')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-extrabold border-2 ${
                activeTab === 'analytics'
                  ? 'bg-ukSaffron text-white border-ukSaffron underline underline-offset-4 decoration-2'
                  : 'bg-white text-ukNavy border-ukBorder hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
              <span>{vt.care.tabAnalytics}</span>
            </button>
          </div>

          {isNodalOfficer && activeTab !== 'analytics' && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeUnmaskedCsv}
                onChange={(e) => setIncludeUnmaskedCsv(e.target.checked)}
                className="h-4 w-4 rounded border-ukBorder accent-ukSaffron"
              />
              <span>{vt.care.exportUnmaskedLabel}</span>
            </label>
          )}
        </div>

        {activeTab === 'analytics' ? (
          <div id="care-panel-analytics" role="tabpanel" aria-labelledby="care-tab-analytics">
            <AnalyticsDashboard
              complaints={scopedAllComplaints}
              surveys={surveys}
              isDevanagari={isDevanagari}
              vt={vt}
            />
          </div>
        ) : activeTab === 'web' ? (
          <div id="care-panel-web" role="tabpanel" aria-labelledby="care-tab-web" className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: vt.care.filterAll },
                  { id: '1', label: vt.care.stage1 },
                  { id: '2', label: vt.care.stage2 },
                  { id: '3', label: vt.care.stage3 },
                  { id: '4', label: vt.care.stage4 },
                ].map((chip) => {
                  const active = webStageFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setWebStageFilter(chip.id);
                        setPage(1);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border-2 transition-colors ${
                        active
                          ? 'bg-ukEmerald text-white border-ukEmerald'
                          : 'bg-slate-50 hover:bg-slate-100 text-ukNavy border-ukBorder'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <label htmlFor="care-web-search" className="sr-only">{vt.care.searchPlaceholder}</label>
                  <input
                    id="care-web-search"
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={vt.care.searchPlaceholder}
                    className="w-full rounded-xl border border-ukBorder bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-600"
                  />
                </div>

                <select
                  aria-label={vt.care.allDepts}
                  value={deptFilter}
                  onChange={(e) => {
                    setDeptFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-bold text-ukNavy"
                >
                  <option value="all">{vt.care.allDepts}</option>
                  {VOICE_DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {vt.dept.labels[d.id]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={vt.care.allDistricts}
                  value={districtFilter}
                  onChange={(e) => {
                    setDistrictFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-bold text-ukNavy"
                >
                  <option value="all">{vt.care.allDistricts}</option>
                  {UTTARAKHAND_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
                      {getDistrictDisplay(dist, isDevanagari)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {paginatedWeb.length === 0 ? (
              <div className="bg-white rounded-2xl border-2 border-dashed border-ukBorder p-10 text-center space-y-3">
                <FileText className="w-10 h-10 text-slate-500 mx-auto" aria-hidden="true" />
                <h2 className="text-lg font-extrabold text-ukNavy">{vt.care.webEmptyTitle}</h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">{vt.care.webEmptySub}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {paginatedWeb.map((item) => {
                  const displaySubject = isDevanagari && item.hi?.subject ? item.hi.subject : item.subject;
                  const displayDesc = isDevanagari && item.hi?.description ? item.hi.description : item.description;
                  const displayFiledDate = isDevanagari && item.hi?.filedDate ? item.hi.filedDate : item.filedDate;
                  const activeNote = isDevanagari && item.hi?.officerNote ? item.hi.officerNote : (item.officerNote || '');
                  const noteValue = noteDrafts[item.id] ?? activeNote;

                  return (
                    <article
                      key={item.id}
                      className="bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-extrabold text-ukSaffron bg-orange-50 px-2 py-0.5 rounded border border-ukSaffron">
                              {item.id}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-100 text-sky-900 border border-sky-700">
                              {t.grievanceExtra.escalationLabel} {item.escalationLevel || 'L1'}
                            </span>
                            {renderSlaBadge(item)}
                            {item.isDemoSample && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-200 text-slate-900 border border-slate-400">
                                {vt.care.sampleBadge}
                              </span>
                            )}
                          </div>
                          <h2 className="text-base sm:text-lg font-extrabold text-ukNavy">{displaySubject}</h2>
                          <p className="text-sm text-slate-700">{displayDesc}</p>
                          <p className="text-xs text-slate-600 flex items-center gap-1.5 flex-wrap">
                            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{displayFiledDate}</span>
                            <span>• {getDistrictDisplay(item.district, isDevanagari)}</span>
                            <span>• {getDepartmentDisplay(item.department, isDevanagari)}</span>
                          </p>
                        </div>

                        {item.mobile && (
                          <div className="flex items-center gap-2.5 shrink-0 bg-emerald-50 border-2 border-ukEmerald rounded-2xl p-2.5">
                            <span className="font-mono text-sm font-extrabold text-ukNavy pl-1">
                              {formatPhoneDisplay(item.mobile)}
                            </span>
                            <a
                              href={`tel:+91${item.mobile}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-xs font-extrabold shadow-sm"
                            >
                              <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{vt.care.callBackBtn}</span>
                            </a>
                          </div>
                        )}
                      </div>

                      {(item.photoId || item.photoPath || item.pdfId || item.pdfPath) && (
                        <div className="flex flex-wrap items-center gap-3">
                          {(item.photoId || item.photoPath) && (
                            <VoicePhotoViewer
                              photoId={item.photoId}
                              photoPath={item.photoPath}
                              sizeBytes={item.photoSizeBytes || 0}
                              vt={vt}
                              compact
                            />
                          )}
                          {(item.pdfId || item.pdfPath) && (
                            <PdfAttachmentLink
                              pdfId={item.pdfId}
                              pdfPath={item.pdfPath}
                              fileName={item.attachmentName || `${item.id}.pdf`}
                              sizeBytes={item.pdfSizeBytes || 0}
                              label={t.grievanceExtra.pdfDownloadLabel}
                              unavailableLabel={t.grievanceExtra.pdfUnavailableLabel}
                            />
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-slate-100 items-end">
                        <div className="lg:col-span-3">
                          <label htmlFor={`web-stage-${item.id}`} className="block text-xs font-bold text-slate-600 mb-1">
                            {vt.care.stageLabel}
                          </label>
                          <select
                            id={`web-stage-${item.id}`}
                            value={String(item.stage || 1)}
                            onChange={(e) => handleWebStageChange(item, e.target.value)}
                            className="w-full rounded-xl border border-ukBorder bg-white px-3 py-2 text-xs sm:text-sm font-bold text-ukNavy"
                          >
                            <option value="1">{vt.care.stage1}</option>
                            <option value="2">{vt.care.stage2}</option>
                            <option value="3">{vt.care.stage3}</option>
                            <option value="4">{vt.care.stage4}</option>
                          </select>
                        </div>

                        <div className="lg:col-span-6">
                          <label htmlFor={`note-${item.id}`} className="block text-xs font-bold text-slate-600 mb-1">
                            {vt.care.noteLabel}
                          </label>
                          <div className="flex gap-2">
                            <input
                              id={`note-${item.id}`}
                              type="text"
                              value={noteValue}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              placeholder={vt.care.notePlaceholder}
                              className="flex-1 rounded-xl border border-ukBorder bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-600"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveNote(item)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-xs font-bold shrink-0"
                            >
                              <Save className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{savedNoticeId === item.id ? vt.care.savedBadge : vt.care.saveNoteBtn}</span>
                            </button>
                          </div>
                        </div>

                        <div className="lg:col-span-3 flex justify-end gap-2">
                          {confirmDeleteId === item.id ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await deleteComplaint(item.id);
                                  if (res?.ok) setConfirmDeleteId(null);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{vt.care.confirmDeleteBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-3 py-2 rounded-xl bg-white border border-ukBorder text-ukNavy text-xs font-bold"
                              >
                                {vt.care.cancelBtn}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-700 text-rose-900 text-xs font-bold"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{vt.care.deleteBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}

                {webTotalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={safeWebPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-4 py-2 rounded-xl border border-ukBorder bg-white text-ukNavy text-xs font-bold disabled:opacity-50"
                    >
                      {vt.care.prevPage}
                    </button>
                    <span className="text-xs font-bold text-ukNavy">
                      {vt.care.pageLabel} {safeWebPage} / {webTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeWebPage >= webTotalPages}
                      onClick={() => setPage((p) => Math.min(webTotalPages, p + 1))}
                      className="px-4 py-2 rounded-xl border border-ukBorder bg-white text-ukNavy text-xs font-bold disabled:opacity-50"
                    >
                      {vt.care.nextPage}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div id="care-panel-queue" role="tabpanel" aria-labelledby="care-tab-queue" className="space-y-6">
            {!isNodalOfficer && (
              <div className="rounded-2xl bg-amber-50 border border-amber-400 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-950">
                {vt.care.confirmCallScopeNote}
              </div>
            )}
            {/* Officer Demo Info Banner */}
            <div className="rounded-2xl bg-sky-50 border border-sky-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-sky-950">
                <Info className="w-5 h-5 text-sky-800 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-medium">{vt.care.demoNotice}</p>
              </div>
              {backendMode !== 'supabase' && hasDemoEntries ? (
                <button
                  type="button"
                  onClick={dismissVoiceDemos}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-ukBorder text-ukNavy text-xs font-bold shrink-0"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{vt.care.dismissDemosBtn}</span>
                </button>
              ) : backendMode !== 'supabase' && voiceDemosHidden ? (
                <button
                  type="button"
                  onClick={restoreVoiceDemos}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-ukBorder text-ukNavy text-xs font-bold shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{vt.care.restoreDemosBtn}</span>
                </button>
              ) : null}
            </div>

            {/* Stats Strip */}
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="rounded-2xl bg-white border-2 border-amber-400 p-4 shadow-sm">
                <span className="block text-xs font-bold text-slate-600">{vt.care.statPending}</span>
                <span className="block text-2xl sm:text-3xl font-extrabold text-ukSaffron mt-1">
                  {stats.pending}
                </span>
              </div>
              <div className="rounded-2xl bg-white border-2 border-sky-400 p-4 shadow-sm">
                <span className="block text-xs font-bold text-slate-600">{vt.care.statCalled}</span>
                <span className="block text-2xl sm:text-3xl font-extrabold text-sky-800 mt-1">
                  {stats.called}
                </span>
              </div>
              <div className="rounded-2xl bg-white border-2 border-ukEmerald p-4 shadow-sm">
                <span className="block text-xs font-bold text-slate-600">{vt.care.statResolved}</span>
                <span className="block text-2xl sm:text-3xl font-extrabold text-ukEmerald mt-1">
                  {stats.resolved}
                </span>
              </div>
            </div>

            {/* Filters & Search */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: vt.care.filterAll },
                  { id: 'pending_morning_call', label: vt.care.filterPending },
                  { id: 'called', label: vt.care.filterCalled },
                  { id: 'resolved', label: vt.care.filterResolved },
                ].map((chip) => {
                  const active = statusFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setStatusFilter(chip.id);
                        setPage(1);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border-2 transition-colors ${
                        active
                          ? 'bg-ukNavy text-white border-ukNavy'
                          : 'bg-slate-50 hover:bg-slate-100 text-ukNavy border-ukBorder'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <label htmlFor="care-search" className="sr-only">{vt.care.searchPlaceholder}</label>
                  <input
                    id="care-search"
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={vt.care.searchPlaceholder}
                    className="w-full rounded-xl border border-ukBorder bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-600"
                  />
                </div>

                <select
                  aria-label={vt.care.allDepts}
                  value={deptFilter}
                  onChange={(e) => {
                    setDeptFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-bold text-ukNavy"
                >
                  <option value="all">{vt.care.allDepts}</option>
                  {VOICE_DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {vt.dept.labels[d.id]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={vt.care.allUrgency}
                  value={urgencyFilter}
                  onChange={(e) => {
                    setUrgencyFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-bold text-ukNavy"
                >
                  <option value="all">{vt.care.allUrgency}</option>
                  <option value="urgent">{vt.record.urgencyUrgent}</option>
                  <option value="many">{vt.record.urgencyMany}</option>
                  <option value="one">{vt.record.urgencyOne}</option>
                </select>

                <select
                  aria-label={vt.care.allDistricts}
                  value={districtFilter}
                  onChange={(e) => {
                    setDistrictFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-bold text-ukNavy"
                >
                  <option value="all">{vt.care.allDistricts}</option>
                  <option value="Confirm on Call">{vt.care.districtConfirm}</option>
                  {UTTARAKHAND_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
                      {getDistrictDisplay(dist, isDevanagari)}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] font-semibold text-slate-600">{vt.care.sortUrgentHint}</p>
            </div>

            {/* Queue List */}
            {paginated.length === 0 ? (
              <div className="bg-white rounded-2xl border-2 border-dashed border-ukBorder p-10 text-center space-y-3">
                <Mic className="w-10 h-10 text-slate-500 mx-auto" aria-hidden="true" />
                <h2 className="text-lg font-extrabold text-ukNavy">{vt.care.emptyTitle}</h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">{vt.care.emptySub}</p>
                <button
                  type="button"
                  onClick={() => navigateTo('voice', { lang })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-sm font-extrabold"
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>{vt.care.openVoiceBtn}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {paginated.map((item) => {
                  const dept = getVoiceDepartmentById(item.categoryId);
                  const langMeta = LANGUAGES.find((l) => l.code === item.voiceLang);
                  const noteValue =
                    noteDrafts[item.id] ??
                    (isDevanagari && item.hi?.officerNote ? item.hi.officerNote : (item.officerNote || ''));
                  const displayFiledDate =
                    isDevanagari && item.hi?.filedDate ? item.hi.filedDate : item.filedDate;

                  return (
                    <article
                      key={item.id}
                      className="bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <img
                            src={dept.image}
                            alt={vt.dept.labels[dept.id]}
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-ukBorder shrink-0"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-extrabold text-ukSaffron bg-orange-50 px-2 py-0.5 rounded border border-ukSaffron">
                                {item.id}
                              </span>
                              {getStatusBadge(item.callbackStatus)}
                              {renderSlaBadge(item)}
                              {item.urgency === 'urgent' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-900 border border-rose-700">
                                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                  <span>{vt.record.urgencyUrgent}</span>
                                </span>
                              )}
                              {item.urgency === 'many' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-950 border border-amber-600">
                                  <Users className="w-3 h-3" aria-hidden="true" />
                                  <span>{vt.record.urgencyMany}</span>
                                </span>
                              )}
                              {item.isDemoSample && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-200 text-slate-900 border border-slate-400">
                                  {vt.care.sampleBadge}
                                </span>
                              )}
                              {langMeta && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-900 border border-indigo-300">
                                  {langMeta.native}
                                </span>
                              )}
                            </div>

                            <h2 className="text-base sm:text-lg font-extrabold text-ukNavy">
                              {vt.dept.labels[dept.id]}{' '}
                              <span className="text-xs font-semibold text-slate-600">
                                ({getDepartmentDisplay(item.department, isDevanagari)})
                              </span>
                            </h2>

                            <p className="text-xs text-slate-600 flex items-center gap-1.5 flex-wrap">
                              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{displayFiledDate}</span>
                              {item.audioDurationSec > 0 && (
                                <span>• {formatDuration(item.audioDurationSec)}</span>
                              )}
                              <span>• {item.district === 'Confirm on Call' ? vt.care.districtConfirm : getDistrictDisplay(item.district, isDevanagari)}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 bg-emerald-50 border-2 border-ukEmerald rounded-2xl p-2.5">
                          <span className="font-mono text-sm sm:text-base font-extrabold text-ukNavy pl-1">
                            {formatPhoneDisplay(item.mobile)}
                          </span>
                          <a
                            href={`tel:+91${item.mobile}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold shadow-sm"
                          >
                            <PhoneCall className="w-4 h-4" aria-hidden="true" />
                            <span>{vt.care.callBackBtn}</span>
                          </a>
                        </div>
                      </div>

                      <VoiceAudioPlayer
                        audioId={item.audioId}
                        audioPath={item.audioPath}
                        isDemoSample={Boolean(item.isDemoSample)}
                        demoAudioVariant={item.demoAudioVariant || 'water'}
                        durationSec={item.audioDurationSec || 0}
                        vt={vt}
                        compact
                      />

                      {(item.photoId || item.photoPath || isValidCoordinates(item.location)) && (
                        <div className="flex flex-wrap items-center gap-3">
                          {(item.photoId || item.photoPath) && (
                            <VoicePhotoViewer
                              photoId={item.photoId}
                              photoPath={item.photoPath}
                              sizeBytes={item.photoSizeBytes || 0}
                              vt={vt}
                              compact
                            />
                          )}
                          {isValidCoordinates(item.location) && (
                            <a
                              href={`https://www.google.com/maps?q=${Number(item.location.lat)},${Number(item.location.lng)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-ukEmerald text-emerald-950 text-xs font-extrabold shadow-sm"
                            >
                              <MapPin className="w-4 h-4 text-ukEmerald shrink-0" aria-hidden="true" />
                              <span>{vt.care.openInMapsBtn}</span>
                              <span className="font-mono text-[11px] text-slate-700 hidden sm:inline">
                                ({Number(item.location.lat).toFixed(4)}, {Number(item.location.lng).toFixed(4)})
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 text-ukEmerald shrink-0" aria-hidden="true" />
                              <span className="sr-only"> ({t.common.opensInNewTab})</span>
                            </a>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-slate-100 items-end">
                        <div className="lg:col-span-3">
                          <label
                            htmlFor={`status-${item.id}`}
                            className="block text-xs font-bold text-slate-600 mb-1"
                          >
                            {vt.care.statusLabel}
                          </label>
                          <select
                            id={`status-${item.id}`}
                            value={item.callbackStatus}
                            onChange={(e) => handleStatusChange(item, e.target.value)}
                            className="w-full rounded-xl border border-ukBorder bg-white px-3 py-2 text-xs sm:text-sm font-bold text-ukNavy"
                          >
                            <option value="pending_morning_call">{vt.care.filterPending}</option>
                            <option value="called">{vt.care.filterCalled}</option>
                            <option value="resolved">{vt.care.filterResolved}</option>
                          </select>
                        </div>

                        <div className="lg:col-span-6">
                          <label
                            htmlFor={`note-${item.id}`}
                            className="block text-xs font-bold text-slate-600 mb-1"
                          >
                            {vt.care.noteLabel}
                          </label>
                          <div className="flex gap-2">
                            <input
                              id={`note-${item.id}`}
                              type="text"
                              value={noteValue}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              placeholder={vt.care.notePlaceholder}
                              className="flex-1 rounded-xl border border-ukBorder bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-600"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveNote(item)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-xs font-bold shrink-0"
                            >
                              <Save className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{savedNoticeId === item.id ? vt.care.savedBadge : vt.care.saveNoteBtn}</span>
                            </button>
                          </div>
                        </div>

                        <div className="lg:col-span-3 flex justify-end gap-2">
                          {confirmDeleteId === item.id ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await deleteComplaint(item.id);
                                  if (res?.ok) setConfirmDeleteId(null);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{vt.care.confirmDeleteBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-3 py-2 rounded-xl bg-white border border-ukBorder text-ukNavy text-xs font-bold"
                              >
                                {vt.care.cancelBtn}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-700 text-rose-900 text-xs font-bold"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{vt.care.deleteBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-4 py-2 rounded-xl border border-ukBorder bg-white text-ukNavy text-xs font-bold disabled:opacity-50"
                    >
                      {vt.care.prevPage}
                    </button>
                    <span className="text-xs font-bold text-ukNavy">
                      {vt.care.pageLabel} {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="px-4 py-2 rounded-xl border border-ukBorder bg-white text-ukNavy text-xs font-bold disabled:opacity-50"
                    >
                      {vt.care.nextPage}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
