import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const mockState = vi.hoisted(() => ({
  calls: [],
  updateResult: { data: { id: 'UK-1905-2027-ABCDEF' }, error: null },
  deleteResult: { data: { id: 'UK-1905-2027-ABCDEF' }, error: null },
  storageRemoveResult: { error: null },
  officerSession: null,
  officerComplaints: [],
  officerSurveys: [],
  authCallback: null,
}));

vi.mock('../services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  SUPABASE_FUNCTIONS_URL: 'https://test.supabase.co/functions/v1',
  supabase: {
    from: (table) => ({
      update: () => ({
        eq: () => ({
          select: () => ({
            maybeSingle: async () => {
              mockState.calls.push(`db:update:${table}`);
              return mockState.updateResult;
            },
          }),
        }),
      }),
      delete: () => ({
        eq: () => ({
          select: () => ({
            maybeSingle: async () => {
              mockState.calls.push(`db:delete:${table}`);
              return mockState.deleteResult;
            },
          }),
        }),
      }),
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: mockState.officerSession,
            error: null,
          }),
        }),
        order: async () => ({
          data: table === 'complaints' ? mockState.officerComplaints : mockState.officerSurveys,
          error: null,
        }),
      }),
    }),
    storage: {
      from: (bucket) => ({
        remove: async (paths) => {
          mockState.calls.push(`storage:remove:${bucket}:${paths.length}`);
          return mockState.storageRemoveResult;
        },
        createSignedUrl: async (path) => ({
          data: { signedUrl: `https://test.supabase.co/signed/${path}` },
          error: null,
        }),
      }),
    },
    auth: {
      getSession: async () => ({
        data: {
          session: mockState.officerSession
            ? { user: { id: 'uid-1', email: 'officer@test.gov.in' } }
            : null,
        },
      }),
      signOut: async () => {
        mockState.calls.push('auth:signOut');
        return { error: null };
      },
      onAuthStateChange: (cb) => {
        mockState.authCallback = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
  },
}));

import {
  submitComplaintRemote,
  submitSurveyRemote,
  verifyCertificateRemote,
  fetchPublicSamplesRemote,
  trackComplaintRemote,
  reopenComplaintRemote,
  createLiveSessionRemote,
  revokeLiveSessionRemote,
  updateComplaintRemote,
  deleteComplaintRemote,
} from '../services/apiAdapter';
import { AppProvider, useApp } from '../context/AppContext';
import TrackComplaintPanel from '../components/grievance/TrackComplaintPanel';
import CertificateModal from '../components/modals/CertificateModal';
import { isValidCoordinates } from '../utils/shareLink';

describe('apiAdapter (hardened Supabase integration)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockState.calls = [];
    mockState.updateResult = { data: { id: 'UK-1905-2027-ABCDEF' }, error: null };
    mockState.deleteResult = { data: { id: 'UK-1905-2027-ABCDEF' }, error: null };
    mockState.storageRemoveResult = { error: null };
    mockState.officerSession = null;
    mockState.officerComplaints = [];
    mockState.officerSurveys = [];
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('sends multipart FormData to submit-complaint and surfaces partial mediaErrors', async () => {
    let capturedUrl = '';
    let capturedBody = null;
    globalThis.fetch = vi.fn(async (url, opts) => {
      capturedUrl = url;
      capturedBody = opts.body;
      return {
        ok: true,
        status: 201,
        json: async () => ({
          ok: true,
          id: 'UK-1905-2027-V222222',
          mediaPaths: { audioPath: 'UK-1905-2027-V222222/audio-1.webm' },
          mediaErrors: ['photo_upload_failed'],
          complaint: { id: 'UK-1905-2027-V222222' },
        }),
      };
    });

    const res = await submitComplaintRemote(
      {
        source: 'voice',
        district: 'Confirm on Call',
        categoryId: 'water',
        mobile: '9876543210',
        subject: 'Water issue',
        description: 'No water',
        consentGrantedAt: '2027-01-01T00:00:00Z',
        audioMimeType: 'audio/webm',
      },
      {
        audioBlob: new Blob(['fake-audio'], { type: 'audio/webm' }),
        photoBlob: new Blob(['fake-photo'], { type: 'image/jpeg' }),
      }
    );

    expect(capturedUrl).toBe('https://test.supabase.co/functions/v1/submit-complaint');
    expect(capturedBody).toBeInstanceOf(FormData);
    expect(res.ok).toBe(true);
    expect(res.id).toBe('UK-1905-2027-V222222');
    expect(res.mediaErrors).toEqual(['photo_upload_failed']);
  });

  it('returns httpStatus 429 and error code when rate-limited on submit-complaint', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: 'rate_limited', retryAfterSec: 120 }),
    }));

    const res = await submitComplaintRemote({
      source: 'web',
      district: 'Uttarkashi',
      categoryId: 'water',
      mobile: '9876543210',
      subject: 'Test',
      description: 'Test',
      consentGrantedAt: '2027-01-01T00:00:00Z',
    });

    expect(res.ok).toBe(false);
    expect(res.httpStatus).toBe(429);
    expect(res.reason).toBe('rate_limited');
    expect(res.retryAfterSec).toBe(120);
  });

  it('detects silent 0-row RLS denials in updateComplaintRemote', async () => {
    mockState.updateResult = { data: null, error: null };
    const res = await updateComplaintRemote('UK-1905-2027-ABCDEF', { stage: 3 });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('update_denied_or_missing');
  });

  it('deletes DB row BEFORE removing Storage objects, and skips Storage remove when DB delete fails', async () => {
    mockState.deleteResult = { data: null, error: { message: 'rls_denied' } };
    const failRes = await deleteComplaintRemote({
      id: 'UK-1905-2027-ABCDEF',
      audioPath: 'UK-1905-2027-ABCDEF/audio-1.webm',
      photoPath: 'UK-1905-2027-ABCDEF/photo-1.jpg',
    });
    expect(failRes.ok).toBe(false);
    expect(mockState.calls).toEqual(['db:delete:complaints']);

    mockState.calls = [];
    mockState.deleteResult = { data: { id: 'UK-1905-2027-ABCDEF' }, error: null };
    const okRes = await deleteComplaintRemote({
      id: 'UK-1905-2027-ABCDEF',
      audioPath: 'UK-1905-2027-ABCDEF/audio-1.webm',
      photoPath: 'UK-1905-2027-ABCDEF/photo-1.jpg',
    });
    expect(okRes.ok).toBe(true);
    expect(mockState.calls).toEqual([
      'db:delete:complaints',
      'storage:remove:complaint-media:2',
    ]);
  });

  it('routes surveys, certificate verification, samples, track, and reopen through track-complaint', async () => {
    const surveyBodies = [];
    globalThis.fetch = vi.fn(async (_url, opts) => {
      const payload = JSON.parse(opts.body);
      if (payload.action === 'survey') {
        surveyBodies.push(payload);
        return { ok: true, status: 201, json: async () => ({ ok: true }) };
      }
      if (payload.action === 'verify_certificate') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ status: 'ok', certificate: { id: payload.certId } }),
        };
      }
      if (payload.action === 'samples') {
        return { ok: true, status: 200, json: async () => ({ samples: [{ id: 'UK-1905-2026-1001' }] }) };
      }
      return { ok: false, status: 403, json: async () => ({ status: 'invalid_last4', remainingAttempts: 4 }) };
    });

    expect((await submitSurveyRemote({ complaintId: 'PORTAL-GENERAL', rating: 5, comment: 'Good' })).ok).toBe(true);
    expect(surveyBodies[0].last4).toBeUndefined();
    expect((await submitSurveyRemote({ complaintId: 'UK-1905-2027-ABCDEF', rating: 4, comment: 'Resolved', last4: '4321' })).ok).toBe(true);
    expect(surveyBodies[1].last4).toBe('4321');
    expect((await verifyCertificateRemote('uk-cert-2026-7741')).status).toBe('ok');
    expect((await fetchPublicSamplesRemote())).toEqual([{ id: 'UK-1905-2026-1001' }]);
    const trackFail = await trackComplaintRemote('UK-1905-2027-ABCDEF', '0000');
    expect(trackFail.ok).toBe(false);
    expect(trackFail.status).toBe('invalid_last4');
    const reopenFail = await reopenComplaintRemote('UK-1905-2027-ABCDEF', '0000', 'Still broken');
    expect(reopenFail.ok).toBe(false);
    expect(reopenFail.status).toBe('invalid_last4');
  });

  it('calls live-session create/revoke with expected payloads and surfaces 429 rate limits', async () => {
    const calls = [];
    globalThis.fetch = vi.fn(async (url, opts) => {
      const payload = JSON.parse(opts.body);
      calls.push({ url, payload, keepalive: Boolean(opts.keepalive) });
      if (payload.action === 'create' && payload.model === 'gemini-live-duplex-1') {
        return { ok: false, status: 429, json: async () => ({ error: 'rate_limited', retryAfterSec: 90 }) };
      }
      if (payload.action === 'create') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            interactionId: 'inter_123456',
            authToken: 'auth_tokens/abcdef123456',
            expiresAt: '2027-01-01T14:00:00Z',
            model: payload.model,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    });

    const created = await createLiveSessionRemote({
      lang: 'hi',
      consentGranted: true,
      thinkingLevel: 'medium',
    });
    expect(created.ok).toBe(true);
    expect(created.model).toBe('gemini-live-1');
    expect(created.interactionId).toBe('inter_123456');
    expect(created.authToken).toBe('auth_tokens/abcdef123456');
    expect(calls[0].url).toBe('https://test.supabase.co/functions/v1/live-session');
    expect(calls[0].payload.model).toBe('gemini-live-1');
    expect(calls[0].payload.consentGranted).toBe(true);

    const limited = await createLiveSessionRemote({
      model: 'gemini-live-duplex-1',
      lang: 'en',
      consentGranted: true,
    });
    expect(limited.ok).toBe(false);
    expect(limited.httpStatus).toBe(429);
    expect(limited.reason).toBe('rate_limited');
    expect(limited.retryAfterSec).toBe(90);

    const revoked = await revokeLiveSessionRemote(
      { interactionId: 'inter_123456', authToken: 'auth_tokens/abcdef123456' },
      { keepalive: true }
    );
    expect(revoked.ok).toBe(true);
    expect(calls[2].keepalive).toBe(true);
    expect(calls[2].payload.action).toBe('revoke');
  });
});

function OfficerPrivacyHarness() {
  const { user, complaints, setUser } = useApp();
  return (
    <div>
      <span data-testid="role">{user?.role || 'none'}</span>
      <span data-testid="count">{complaints.length}</span>
      <span data-testid="has-secret">{complaints.some((c) => c.mobile === '9999888877') ? 'yes' : 'no'}</span>
      <button type="button" onClick={() => setUser(null)}>Sign Out</button>
    </div>
  );
}

describe('Privacy & remote reopen integrity', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockState.calls = [];
    mockState.officerSession = null;
    mockState.officerComplaints = [];
    mockState.officerSurveys = [];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('never writes Supabase officer PII into localStorage and purges memory on sign-out', async () => {
    mockState.officerSession = {
      display_name: 'SDM Test',
      officer_code: 'UK-OFF-1',
      department_scope: 'all',
      district_scope: 'all',
      role: 'nodal',
    };
    mockState.officerComplaints = [
      {
        id: 'UK-1905-2027-SECRET',
        source: 'web',
        is_demo_sample: false,
        district: 'Uttarkashi',
        category_id: 'water',
        category: 'Water',
        department: 'Jal Sansthan',
        citizen_name: 'Secret Citizen',
        mobile: '9999888877',
        address: 'Private Home',
        subject: 'Private Ticket',
        description: 'Confidential',
        filed_date: '01 Jan 2027',
        filed_at: '2027-01-01T00:00:00Z',
        stage: 1,
      },
    ];

    render(
      <AppProvider>
        <OfficerPrivacyHarness />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('role').textContent).toBe('officer');
      expect(screen.getByTestId('has-secret').textContent).toBe('yes');
    });

    // Must never persist officer-fetched PII in localStorage
    const stored = localStorage.getItem('sugam_1905_complaints_v1') || '';
    expect(stored).not.toContain('9999888877');
    expect(stored).not.toContain('UK-1905-2027-SECRET');

    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));

    await waitFor(() => {
      expect(mockState.calls).toContain('auth:signOut');
      expect(screen.getByTestId('role').textContent).toBe('none');
      expect(screen.getByTestId('has-secret').textContent).toBe('no');
    });
  });

  it('does NOT falsely reopen locally when remote reopenComplaintRemote fails', async () => {
    const resolvedRemoteComplaint = {
      id: 'UK-1905-2027-RES444',
      source: 'web',
      isDemoSample: false,
      district: 'Dehradun',
      categoryId: 'electricity',
      category: 'Electricity',
      department: 'Uttarakhand Power Corporation Ltd.',
      maskedMobile: '+91 ••••• •4321',
      subject: 'Street light outage',
      description: 'Still dark',
      stage: 4,
      escalationLevel: 'L1',
      filedDate: '01 Jan 2027',
      officerNote: 'Closed earlier',
      statusHistory: [],
    };

    globalThis.fetch = vi.fn(async (_url, opts) => {
      const payload = JSON.parse(opts.body);
      if (payload.action === 'samples') {
        return { ok: true, status: 200, json: async () => ({ samples: [] }) };
      }
      if (payload.action === 'track') {
        return { ok: true, status: 200, json: async () => ({ status: 'ok', complaint: resolvedRemoteComplaint }) };
      }
      if (payload.action === 'reopen') {
        return { ok: false, status: 403, json: async () => ({ status: 'invalid_last4', error: 'invalid_last4' }) };
      }
      return { ok: false, status: 500, json: async () => ({ error: 'boom' }) };
    });

    render(
      <AppProvider>
        <TrackComplaintPanel />
      </AppProvider>
    );

    const idInput = screen.getByPlaceholderText('UK-1905-2026-XXXXXX');
    const last4Input = screen.getByPlaceholderText(/4 digits|Last 4/i);
    fireEvent.change(idInput, { target: { value: 'UK-1905-2027-RES444' } });
    fireEvent.change(last4Input, { target: { value: '4321' } });
    fireEvent.click(screen.getByRole('button', { name: /Track Status/i }));

    await waitFor(() => {
      expect(screen.getByText('Street light outage')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Re-open/i }));
    fireEvent.change(screen.getByPlaceholderText(/Briefly explain why the issue is unresolved/i), {
      target: { value: 'Light still out' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Re-open & Escalate/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/Could not re-open complaint on server/i);
    });
    // Still shows Escalation L1 and Resolved (not falsely reopened to L2)
    expect(screen.getByText(/L1/)).toBeInTheDocument();
    expect(screen.getAllByText(/Resolved/i).length).toBeGreaterThanOrEqual(1);
  });

  it('verifies deep-linked #cert?id=... against Supabase on mount instead of trusting local sample data', async () => {
    globalThis.fetch = vi.fn(async (_url, opts) => {
      const payload = JSON.parse(opts.body);
      if (payload.action === 'samples') {
        return { ok: true, status: 200, json: async () => ({ samples: [] }) };
      }
      if (payload.action === 'verify_certificate') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            status: 'ok',
            certificate: {
              id: payload.certId,
              type: 'Live Verified Certificate',
              hindiType: 'लाइव सत्यापित प्रमाण-पत्र',
              holderName: 'Remote Citizen',
              fatherName: 'Shri Test',
              district: 'Dehradun',
              tehsil: 'Raipur',
              issueDate: '01 Jan 2027',
              issuingAuthority: 'SDM Dehradun',
              status: 'VALID & DIGITALLY SIGNED',
            },
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ status: 'not_found' }) };
    });

    render(
      <AppProvider>
        <CertificateModal initialCertId="UK-CERT-2027-9999" onClose={() => {}} />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Remote Citizen')).toBeInTheDocument();
    });
  });

  it('validates GPS coordinates strictly before rendering map links', () => {
    expect(isValidCoordinates({ lat: 30.7268, lng: 78.4354 })).toBe(true);
    expect(isValidCoordinates({ lat: 95, lng: 78.4354 })).toBe(false);
    expect(isValidCoordinates({ lat: 30.7268, lng: 200 })).toBe(false);
    expect(isValidCoordinates({ lat: '30.7;javascript:alert(1)', lng: 78 })).toBe(false);
    expect(isValidCoordinates({ lat: NaN, lng: 78 })).toBe(false);
    expect(isValidCoordinates(null)).toBe(false);
  });
});
