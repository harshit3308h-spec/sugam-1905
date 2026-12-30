// Customer Care / Officer Voice Callback Queue (`#care`):
// Lets officers listen to citizen voice complaints (from IndexedDB or labeled Sample Demo WAV clips),
// place one-tap morning callbacks (`tel:+91XXXXXXXXXX`), add notes, and sync status back to Track Complaints.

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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LANGUAGES } from '../../data/translations';
import { VOICE_DEPARTMENTS, getVoiceDepartmentById } from '../../data/voiceDepartments';
import { VOICE_TRANSLATIONS } from '../../data/voiceTranslations';
import { formatPhoneDisplay, formatDuration } from '../../utils/shareLink';
import { deleteAudioClip, deletePhotoClip } from '../../utils/voiceStorage';
import VoiceAudioPlayer from '../voice/VoiceAudioPlayer';
import VoicePhotoViewer from '../voice/VoicePhotoViewer';

const URGENCY_RANK = { urgent: 0, many: 1, one: 2 };
const STATUS_RANK = { pending_morning_call: 0, called: 1, resolved: 2 };

function statusToStage(callbackStatus) {
  if (callbackStatus === 'resolved') return 4;
  if (callbackStatus === 'called') return 3;
  return 1;
}

export default function VoiceQueuePage() {
  const {
    lang,
    complaints,
    updateComplaint,
    deleteComplaint,
    voiceDemosHidden,
    dismissVoiceDemos,
    restoreVoiceDemos,
    setActiveModal,
    navigateTo,
  } = useApp();

  const vt = VOICE_TRANSLATIONS[lang] || VOICE_TRANSLATIONS.en;

  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending_morning_call' | 'called' | 'resolved'
  const [deptFilter, setDeptFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [savedNoticeId, setSavedNoticeId] = useState(null);

  const voiceComplaints = useMemo(
    () => complaints.filter((c) => c.source === 'voice'),
    [complaints]
  );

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
  }, [voiceComplaints, statusFilter, deptFilter, search]);

  const handleStatusChange = (item, nextStatus) => {
    const nextStage = statusToStage(nextStatus);
    updateComplaint(item.id, {
      callbackStatus: nextStatus,
      stage: nextStage,
    });
  };

  const handleSaveNote = (item) => {
    const draft = (noteDrafts[item.id] ?? item.officerNote ?? '').trim();
    updateComplaint(item.id, {
      officerNote: draft || item.officerNote,
      hi: item.hi
        ? { ...item.hi, officerNote: draft || item.hi.officerNote }
        : undefined,
    });
    setSavedNoticeId(item.id);
    setTimeout(() => {
      setSavedNoticeId((prev) => (prev === item.id ? null : prev));
    }, 2000);
  };

  const handleDelete = async (item) => {
    if (item.audioId) {
      await deleteAudioClip(item.audioId);
    }
    if (item.photoId) {
      await deletePhotoClip(item.photoId);
    }
    deleteComplaint(item.id);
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

  return (
    <section className="py-8 sm:py-10 bg-slate-50 min-h-[70vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Heading & Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ukNavy tracking-tight">
              {vt.care.pageTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 mt-1">
              {vt.care.pageSub}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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

        {/* Officer Demo Info Banner */}
        <div className="rounded-2xl bg-sky-50 border border-sky-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-sky-950">
            <Info className="w-5 h-5 text-sky-800 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-medium">{vt.care.demoNotice}</p>
          </div>
          {hasDemoEntries ? (
            <button
              type="button"
              onClick={dismissVoiceDemos}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-ukBorder text-ukNavy text-xs font-bold shrink-0"
            >
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{vt.care.dismissDemosBtn}</span>
            </button>
          ) : voiceDemosHidden ? (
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
                  onClick={() => setStatusFilter(chip.id)}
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <label htmlFor="care-search" className="sr-only">{vt.care.searchPlaceholder}</label>
              <input
                id="care-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={vt.care.searchPlaceholder}
                className="w-full rounded-xl border border-ukBorder bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-600"
              />
            </div>

            <select
              aria-label={vt.care.allDepts}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-bold text-ukNavy"
            >
              <option value="all">{vt.care.allDepts}</option>
              {VOICE_DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {vt.dept.labels[d.id]}
                </option>
              ))}
            </select>
          </div>
          <p className="text-[11px] font-semibold text-slate-600">{vt.care.sortUrgentHint}</p>
        </div>

        {/* Queue List */}
        {filtered.length === 0 ? (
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
            {filtered.map((item) => {
              const dept = getVoiceDepartmentById(item.categoryId);
              const langMeta = LANGUAGES.find((l) => l.code === item.voiceLang);
              const noteValue = noteDrafts[item.id] ?? item.officerNote ?? '';

              return (
                <article
                  key={item.id}
                  className="bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    {/* Left: Department thumbnail & metadata */}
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
                          {vt.dept.labels[dept.id]}
                        </h2>

                        <p className="text-xs text-slate-600 flex items-center gap-1.5 flex-wrap">
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{item.filedDate}</span>
                          {item.audioDurationSec > 0 && (
                            <span>• {formatDuration(item.audioDurationSec)}</span>
                          )}
                          <span>• {vt.care.districtConfirm}</span>
                        </p>
                      </div>
                    </div>

                    {/* Right: Prominent Phone + One-Tap Call Back */}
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

                  {/* Audio Player */}
                  <VoiceAudioPlayer
                    audioId={item.audioId}
                    isDemoSample={Boolean(item.isDemoSample)}
                    demoAudioVariant={item.demoAudioVariant || 'water'}
                    durationSec={item.audioDurationSec || 0}
                    vt={vt}
                    compact
                  />

                  {/* Citizen Photo + GPS Map Link (when provided) */}
                  {(item.photoId || item.location) && (
                    <div className="flex flex-wrap items-center gap-3">
                      {item.photoId && (
                        <VoicePhotoViewer
                          photoId={item.photoId}
                          sizeBytes={item.photoSizeBytes || 0}
                          vt={vt}
                          compact
                        />
                      )}
                      {item.location && (
                        <a
                          href={`https://www.google.com/maps?q=${item.location.lat},${item.location.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-ukEmerald text-emerald-950 text-xs font-extrabold shadow-sm"
                        >
                          <MapPin className="w-4 h-4 text-ukEmerald shrink-0" aria-hidden="true" />
                          <span>{vt.care.openInMapsBtn}</span>
                          <span className="font-mono text-[11px] text-slate-700 hidden sm:inline">
                            ({item.location.lat.toFixed(4)}, {item.location.lng.toFixed(4)})
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-ukEmerald shrink-0" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Status Switcher + Officer Note + Delete */}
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

                    <div className="lg:col-span-7">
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

                    <div className="lg:col-span-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-700 text-rose-900 text-xs font-bold"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{vt.care.deleteBtn}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
