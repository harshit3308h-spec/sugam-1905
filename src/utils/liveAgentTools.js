// Privacy-safe, bounded client-side tool executor for Gemini Live 1 / Gemini Live Duplex 1 sessions.
// Keeps tools fast (< 12s), grounded on local portal data, privacy-gated on complaint lookup,
// and strictly draft-only for grievance filing (never auto-submits without DPDP consent).

import { SERVICES } from '../data/services';
import { GRIEVANCE_CATEGORIES, UTTARAKHAND_DISTRICTS } from '../data/complaints';
import { getBlocksForDistrict, getSlaStatus } from '../data/uttarakhandLocations';
import { isSameMobileLast4, maskPhone } from './shareLink';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { trackComplaintRemote } from '../services/apiAdapter';
import { SESSION_KEY_FORM_DRAFT } from '../context/AppContext';

const TOOL_TIMEOUT_MS = 12_000;
const ALLOWED_NAV_SECTIONS = new Set(['home', 'portals', 'voice', 'track']);
const TICKET_PATTERN = /^UK-1905-\d{4}-V?[0-9A-Z]{4,8}$/;

function withTimeout(promise, ms = TOOL_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('tool_timeout')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function summarizeService(svc) {
  return {
    id: svc.id,
    name: svc.name,
    hindiName: svc.hindiName,
    department: svc.department,
    sla: svc.sla,
    noAffidavit: Boolean(svc.noAffidavit),
    portalUrl: svc.portalUrl,
    shortDesc: svc.shortDesc,
  };
}

function resolveService(rawIdOrName = '') {
  const needle = String(rawIdOrName || '').trim().toLowerCase();
  if (!needle) return null;
  return (
    SERVICES.find((s) => s.id.toLowerCase() === needle) ||
    SERVICES.find((s) => s.name.toLowerCase() === needle) ||
    SERVICES.find(
      (s) =>
        s.id.toLowerCase().includes(needle) ||
        s.name.toLowerCase().includes(needle) ||
        (s.hindiName || '').toLowerCase().includes(needle)
    ) ||
    null
  );
}

function resolveDistrict(rawDistrict = '') {
  const needle = String(rawDistrict || '').trim().toLowerCase();
  if (!needle) return '';
  return (
    UTTARAKHAND_DISTRICTS.find((d) => d.toLowerCase() === needle) ||
    UTTARAKHAND_DISTRICTS.find((d) => d.toLowerCase().includes(needle)) ||
    ''
  );
}

function resolveBlockId(district, rawBlock = '') {
  const needle = String(rawBlock || '').trim().toLowerCase();
  if (!district || !needle) return '';
  const blocks = getBlocksForDistrict(district);
  const found = blocks.find(
    (b) =>
      b.id.toLowerCase() === needle ||
      b.en.toLowerCase().includes(needle) ||
      (b.hi || '').toLowerCase().includes(needle)
  );
  return found ? found.id : '';
}

function stageName(stage) {
  if (stage === 4) return 'Resolved';
  if (stage === 3) return 'Field Verification';
  if (stage === 2) return 'Assigned to Dept';
  return 'Registered';
}

function formatTrackedSummary(complaint) {
  const sla = getSlaStatus(complaint.slaDueAt, complaint.stage);
  return {
    status: 'ok',
    id: complaint.id,
    district: complaint.district,
    department: complaint.department,
    category: complaint.category,
    maskedMobile: complaint.maskedMobile || maskPhone(complaint.mobile),
    stage: Number(complaint.stage || 1),
    stageLabel: stageName(Number(complaint.stage || 1)),
    escalationLevel: complaint.escalationLevel || 'L1',
    slaState: sla.state,
    filedDate: complaint.filedDate,
    officerNote: complaint.officerNote || '',
    subject: complaint.subject || '',
  };
}

function searchPortals(args) {
  const query = String(args?.query || '').trim().toLowerCase();
  const matches = query
    ? SERVICES.filter(
        (s) =>
          s.id.toLowerCase().includes(query) ||
          s.name.toLowerCase().includes(query) ||
          (s.hindiName || '').toLowerCase().includes(query) ||
          s.department.toLowerCase().includes(query) ||
          s.shortDesc.toLowerCase().includes(query) ||
          (s.hi?.shortDesc || '').toLowerCase().includes(query)
      )
    : SERVICES;

  return {
    count: matches.length,
    portals: matches.slice(0, 5).map(summarizeService),
  };
}

function getServiceChecklist(args) {
  const svc = resolveService(args?.serviceId || args?.service || '');
  if (!svc) {
    return {
      found: false,
      message: 'Service not found. Try search_portals first.',
      availableIds: SERVICES.map((s) => s.id),
    };
  }
  return {
    found: true,
    ...summarizeService(svc),
    purpose: svc.purpose,
    affidavitNote: svc.affidavitNote,
    documents: Array.isArray(svc.documents) ? svc.documents : [],
    supportsCertVerify: Boolean(svc.supportsCertVerify),
  };
}

async function trackComplaintTool(args, localComplaints = []) {
  const ticketId = String(args?.ticketId || '').trim().toUpperCase();
  const last4 = String(args?.last4 || '').replace(/\D/g, '').slice(0, 4);

  if (!TICKET_PATTERN.test(ticketId)) {
    return { status: 'invalid_ticket_id', message: 'Ticket ID should look like UK-1905-2026-1001.' };
  }

  if (isSupabaseConfigured) {
    const res = await trackComplaintRemote(ticketId, last4);
    if (res.status === 'ok' && res.complaint) {
      return formatTrackedSummary(res.complaint);
    }
    if (res.status === 'verification_required') {
      return {
        status: 'verification_required',
        id: ticketId,
        message: 'Ask the caller for only the last 4 digits of the registered mobile number.',
      };
    }
    if (res.status === 'invalid_last4') {
      return {
        status: 'invalid_last4',
        remainingAttempts: res.remainingAttempts ?? null,
        message: 'The last 4 digits did not match.',
      };
    }
    if (res.status === 'locked') {
      return { status: 'locked', message: 'Too many failed attempts. Please wait before retrying.' };
    }
    if (res.status === 'not_found') {
      return { status: 'not_found', message: `No complaint found matching ${ticketId}.` };
    }
    // Fall through to local lookup only if offline
    if (res.status !== 'offline') {
      return { status: 'error', message: res.error || res.status || 'lookup_failed' };
    }
  }

  const found = (Array.isArray(localComplaints) ? localComplaints : []).find(
    (c) => String(c.id || '').toUpperCase() === ticketId
  );
  if (!found) {
    return { status: 'not_found', message: `No complaint found matching ${ticketId}.` };
  }
  if (!found.isDemoSample) {
    if (last4.length !== 4) {
      return {
        status: 'verification_required',
        id: ticketId,
        message: 'Ask the caller for only the last 4 digits of the registered mobile number.',
      };
    }
    if (!isSameMobileLast4(found.mobile, last4)) {
      return { status: 'invalid_last4', message: 'The last 4 digits did not match.' };
    }
  }
  return formatTrackedSummary(found);
}

function prepareGrievanceDraft(args) {
  const categoryId = String(args?.categoryId || '').trim().toLowerCase();
  const category = GRIEVANCE_CATEGORIES.find((c) => c.id === categoryId);
  if (!category) {
    return {
      ok: false,
      error: 'invalid_category',
      allowedCategories: GRIEVANCE_CATEGORIES.map((c) => c.id),
    };
  }

  const district = resolveDistrict(args?.district || '');
  if (!district) {
    return {
      ok: false,
      error: 'invalid_district',
      allowedDistricts: UTTARAKHAND_DISTRICTS,
    };
  }

  const subject = String(args?.subject || '').trim().slice(0, 150);
  const description = String(args?.description || '').trim().slice(0, 2000);
  if (!subject || !description) {
    return { ok: false, error: 'missing_subject_or_description' };
  }

  const block = resolveBlockId(district, args?.block || '');
  const draftPayload = {
    step: 1,
    formData: {
      district,
      block,
      pincode: '',
      categoryId: category.id,
      citizenName: '',
      mobile: '',
      email: '',
      address: '',
      subject,
      description,
      attachmentName: '',
      declared: false, // Explicit DPDP consent must always be ticked manually by the citizen.
    },
  };

  try {
    sessionStorage.setItem(SESSION_KEY_FORM_DRAFT, JSON.stringify(draftPayload));
  } catch {
    return { ok: false, error: 'storage_unavailable' };
  }

  return {
    ok: true,
    draftSaved: true,
    submitted: false,
    categoryId: category.id,
    district,
    block,
    subject,
    nextStep:
      'Draft saved locally ONLY. Tell the citizen to click "Open Pre-Filled Form", enter their mobile number, tick the DPDP consent box, and click Submit.',
  };
}

export async function executeLiveTool(
  name,
  args = {},
  { complaints = [], navigateTo = null, setGrievanceTab = null, onDraftSaved = null, onNavigate = null } = {}
) {
  try {
    const safeArgs = args && typeof args === 'object' ? args : {};

    const run = async () => {
      switch (name) {
        case 'search_portals':
          return searchPortals(safeArgs);
        case 'get_service_checklist':
          return getServiceChecklist(safeArgs);
        case 'track_complaint':
          return trackComplaintTool(safeArgs, complaints);
        case 'prepare_grievance_draft': {
          const result = prepareGrievanceDraft(safeArgs);
          if (result.ok && typeof onDraftSaved === 'function') {
            onDraftSaved(result);
          }
          return result;
        }
        case 'open_portal_section': {
          const section = String(safeArgs.section || '').trim().toLowerCase();
          if (!ALLOWED_NAV_SECTIONS.has(section)) {
            return { ok: false, error: 'invalid_section' };
          }
          if (typeof onNavigate === 'function') {
            onNavigate(section);
          } else if (typeof navigateTo === 'function') {
            if (section === 'track') {
              if (typeof setGrievanceTab === 'function') setGrievanceTab('track');
              navigateTo('home', { scrollTo: 'grievance-section' });
            } else {
              navigateTo(section);
            }
          }
          return { ok: true, section };
        }
        default:
          return { ok: false, error: `unknown_tool:${String(name || '')}` };
      }
    };

    const result = await withTimeout(run());
    return { isError: false, result };
  } catch (err) {
    return {
      isError: true,
      result: {
        error: err instanceof Error ? err.message : 'tool_execution_failed',
      },
    };
  }
}
