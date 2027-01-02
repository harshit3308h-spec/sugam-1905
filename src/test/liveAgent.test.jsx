import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AppProvider, SESSION_KEY_FORM_DRAFT } from '../context/AppContext';
import LiveAssistantPage from '../components/live/LiveAssistantPage';
import RegisterComplaintForm from '../components/grievance/RegisterComplaintForm';
import RollingCaptions from '../components/live/RollingCaptions';
import {
  updateRollingCaptions,
  stopStreamVideoTracks,
} from '../components/live/useLiveDuplexSession';
import { executeLiveTool } from '../utils/liveAgentTools';
import { TRANSLATIONS } from '../data/translations';

describe('Live AI Agent (Gemini Live 1 default / Duplex 1 optional)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks starting a live call until DPDP consent checkbox is explicitly checked', () => {
    render(
      <AppProvider>
        <LiveAssistantPage />
      </AppProvider>
    );

    const startBtn = screen.getByRole('button', { name: /Start Live Call/i });
    const consentBox = screen.getByRole('checkbox');
    expect(consentBox).not.toBeChecked();
    expect(startBtn).toBeDisabled();

    // Unconfigured Supabase backend notice should also be clearly shown in test env
    expect(screen.getByText(/requires the Supabase backend/i)).toBeInTheDocument();

    fireEvent.click(consentBox);
    expect(consentBox).toBeChecked();
    // Browser test env lacks WebRTC RTCPeerConnection or mock; verify consent alone gates safely
    // and never leaks any API key in rendered HTML.
    expect(document.body.innerHTML).not.toMatch(/AQ\./);
  });

  it('executes search_portals and get_service_checklist tools accurately', async () => {
    const searchRes = await executeLiveTool('search_portals', { query: 'bhulekh' });
    expect(searchRes.isError).toBe(false);
    expect(searchRes.result.count).toBeGreaterThanOrEqual(1);
    expect(searchRes.result.portals[0].id).toBe('bhulekh');

    const checklistRes = await executeLiveTool('get_service_checklist', {
      serviceId: 'apuni-sarkar',
    });
    expect(checklistRes.isError).toBe(false);
    expect(checklistRes.result.found).toBe(true);
    expect(checklistRes.result.noAffidavit).toBe(true);
    expect(checklistRes.result.documents.length).toBeGreaterThan(0);
  });

  it('enforces privacy gate on track_complaint tool for non-sample tickets', async () => {
    const sampleComplaints = [
      {
        id: 'UK-1905-2026-9999',
        isDemoSample: false,
        district: 'Uttarkashi',
        department: 'Uttarakhand Jal Sansthan',
        category: 'Drinking Water',
        mobile: '9876543210',
        stage: 2,
        escalationLevel: 'L1',
        filedDate: '01 Jan 2027',
        officerNote: 'Assigned',
        subject: 'Water leak',
      },
    ];

    const needsVerify = await executeLiveTool(
      'track_complaint',
      { ticketId: 'UK-1905-2026-9999' },
      { complaints: sampleComplaints }
    );
    expect(needsVerify.result.status).toBe('verification_required');

    const wrongLast4 = await executeLiveTool(
      'track_complaint',
      { ticketId: 'UK-1905-2026-9999', last4: '0000' },
      { complaints: sampleComplaints }
    );
    expect(wrongLast4.result.status).toBe('invalid_last4');

    const ok = await executeLiveTool(
      'track_complaint',
      { ticketId: 'UK-1905-2026-9999', last4: '3210' },
      { complaints: sampleComplaints }
    );
    expect(ok.result.status).toBe('ok');
    expect(ok.result.maskedMobile).toBe('+91 ••••• •3210');
    expect(JSON.stringify(ok.result)).not.toContain('9876543210');
  });

  it('saves a draft-only grievance without auto-submitting or ticking DPDP consent', async () => {
    const onDraftSaved = vi.fn();
    const res = await executeLiveTool(
      'prepare_grievance_draft',
      {
        categoryId: 'water',
        district: 'Uttarkashi',
        block: 'bhatwari',
        subject: 'Broken water pipe near school',
        description: 'No drinking water supply for 3 days.',
      },
      { onDraftSaved }
    );

    expect(res.isError).toBe(false);
    expect(res.result.ok).toBe(true);
    expect(res.result.draftSaved).toBe(true);
    expect(res.result.submitted).toBe(false);
    expect(onDraftSaved).toHaveBeenCalledTimes(1);

    const stored = JSON.parse(sessionStorage.getItem(SESSION_KEY_FORM_DRAFT));
    expect(stored.formData.district).toBe('Uttarkashi');
    expect(stored.formData.block).toBe('bhatwari');
    expect(stored.formData.categoryId).toBe('water');
    expect(stored.formData.mobile).toBe('');
    expect(stored.formData.declared).toBe(false);
  });

  it('rejects invalid categories or districts when preparing a draft', async () => {
    const badCat = await executeLiveTool('prepare_grievance_draft', {
      categoryId: 'invalid',
      district: 'Uttarkashi',
      subject: 'Test',
      description: 'Test',
    });
    expect(badCat.result.ok).toBe(false);
    expect(badCat.result.error).toBe('invalid_category');

    const badDist = await executeLiveTool('prepare_grievance_draft', {
      categoryId: 'water',
      district: 'Atlantis',
      subject: 'Test',
      description: 'Test',
    });
    expect(badDist.result.ok).toBe(false);
    expect(badDist.result.error).toBe('invalid_district');
  });

  it('maintains overlapping user/model transcripts capped to 3 rolling rows with interim retraction', () => {
    let rows = [];
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.start', transcript_id: 't1', source: 'user' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.delta', transcript_id: 't1', text: 'Hello ', transcription_type: 'final' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.delta', transcript_id: 't1', text: 'um...', transcription_type: 'interim' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.delta', transcript_id: 't1', text: '', transcription_type: 'interim' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.start', transcript_id: 't2', source: 'model' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.delta', transcript_id: 't2', text: 'Hi! How can I help?', transcription_type: 'final' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.stop', transcript_id: 't2' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.start', transcript_id: 't3', source: 'user' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.delta', transcript_id: 't3', text: 'Water issue in Uttarkashi', transcription_type: 'final' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.start', transcript_id: 't4', source: 'model' });
    rows = updateRollingCaptions(rows, { event_type: 'output.transcript.delta', transcript_id: 't4', text: 'I can prepare a draft.', transcription_type: 'final' });

    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.transcriptId)).toEqual(['t2', 't3', 't4']);

    render(<RollingCaptions captions={rows} onClear={() => {}} la={TRANSLATIONS.en.liveAgent} />);
    expect(screen.getByText('Hi! How can I help?')).toBeInTheDocument();
    expect(screen.getByText('Water issue in Uttarkashi')).toBeInTheDocument();
    expect(screen.getByText('I can prepare a draft.')).toBeInTheDocument();
  });

  it('stops and removes video tracks instead of merely disabling track.enabled', () => {
    const stopSpy = vi.fn();
    const track = { kind: 'video', enabled: true, stop: stopSpy };
    const removeSpy = vi.fn();
    const stream = {
      getVideoTracks: () => [track],
      removeTrack: removeSpy,
    };

    stopStreamVideoTracks(stream);
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledWith(track);
  });

  it('defaults to gemini-live-1 (listed first) and shows English-optimization banner only when Duplex 1 is picked in Hindi', () => {
    window.location.hash = '#voice?lang=hi';
    render(
      <AppProvider>
        <LiveAssistantPage />
      </AppProvider>
    );
    window.location.hash = '';

    const select = screen.getByRole('combobox');
    expect(select.value).toBe('gemini-live-1');
    const options = screen.getAllByRole('option');
    expect(options[0].value).toBe('gemini-live-1');
    expect(options[1].value).toBe('gemini-live-duplex-1');
    expect(screen.queryByText(/मुख्यतः अंग्रेज़ी के लिए अनुकूलित है/i)).not.toBeInTheDocument();

    fireEvent.change(select, { target: { value: 'gemini-live-duplex-1' } });
    expect(screen.getByText(/मुख्यतः अंग्रेज़ी के लिए अनुकूलित है/i)).toBeInTheDocument();
  });

  it('enables Start Live Call only when consent is checked in a WebRTC-capable browser', () => {
    const origRtc = window.RTCPeerConnection;
    const origMedia = navigator.mediaDevices;
    window.RTCPeerConnection = function MockRTC() {};
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });

    try {
      render(
        <AppProvider>
          <LiveAssistantPage />
        </AppProvider>
      );
      const startBtn = screen.getByRole('button', { name: /Start Live Call/i });
      const consentBox = screen.getByRole('checkbox');
      expect(startBtn).toBeDisabled();
      fireEvent.click(consentBox);
      expect(startBtn).toBeEnabled();
      fireEvent.click(consentBox);
      expect(startBtn).toBeDisabled();
    } finally {
      window.RTCPeerConnection = origRtc;
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: origMedia,
      });
    }
  });

  it('reacts live to offline/online window events on #live', () => {
    const origRtc = window.RTCPeerConnection;
    const origMedia = navigator.mediaDevices;
    const origOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');
    window.RTCPeerConnection = function MockRTC() {};
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });

    try {
      render(
        <AppProvider>
          <LiveAssistantPage />
        </AppProvider>
      );
      fireEvent.click(screen.getByRole('checkbox'));
      const startBtn = screen.getByRole('button', { name: /Start Live Call/i });
      expect(startBtn).toBeEnabled();

      act(() => {
        window.dispatchEvent(new Event('offline'));
      });
      expect(screen.getByText(/currently offline/i)).toBeInTheDocument();
      expect(startBtn).toBeDisabled();

      act(() => {
        window.dispatchEvent(new Event('online'));
      });
      expect(startBtn).toBeEnabled();
    } finally {
      window.RTCPeerConnection = origRtc;
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: origMedia,
      });
      if (origOnLine) Object.defineProperty(navigator, 'onLine', origOnLine);
    }
  });

  it('hydrates RegisterComplaintForm cleanly from a prepare_grievance_draft sessionStorage draft', async () => {
    const res = await executeLiveTool('prepare_grievance_draft', {
      categoryId: 'water',
      district: 'Uttarkashi',
      block: 'bhatwari',
      subject: 'Pipeline burst near school',
      description: 'Low pressure for 3 days in ward 4.',
    });
    expect(res.result.ok).toBe(true);

    render(
      <AppProvider>
        <RegisterComplaintForm />
      </AppProvider>
    );

    expect(screen.getByDisplayValue('Uttarkashi')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Bhatwari')).toBeInTheDocument();
  });
});
