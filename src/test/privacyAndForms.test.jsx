import React, { useRef, useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AppProvider, useApp } from '../context/AppContext';
import RegisterComplaintForm from '../components/grievance/RegisterComplaintForm';
import TrackComplaintPanel from '../components/grievance/TrackComplaintPanel';
import VoiceQueuePage from '../components/care/VoiceQueuePage';
import VoiceRecordStep from '../components/voice/VoiceRecordStep';
import { VOICE_TRANSLATIONS } from '../data/voiceTranslations';
import { useDialogA11y } from '../hooks/useDialogA11y';

function renderWithProvider(ui) {
  return render(<AppProvider>{ui}</AppProvider>);
}

describe('DPDP consent, form validation & tracker privacy', () => {
  it('rejects Indian mobile numbers starting with 0-5 and starts consent unchecked', () => {
    renderWithProvider(<RegisterComplaintForm />);

    // Step 1 -> Step 2
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Test Citizen' } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '1234567890' } });
    fireEvent.change(screen.getByLabelText(/village \/ ward/i), { target: { value: 'Gyansu' } });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/6, 7, 8, or 9/i);

    // Fix mobile -> Step 3
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    const consentCheckbox = screen.getByRole('checkbox');
    expect(consentCheckbox).not.toBeChecked();

    // Reject oversized file (> 5 MB)
    const bigFile = new File([new Uint8Array(5 * 1024 * 1024 + 10)], 'huge.png', {
      type: 'image/png',
    });
    const fileInput = screen.getByLabelText(/Supporting Document \/ Photo/i);
    fireEvent.change(fileInput, { target: { files: [bigFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/5 MB/i);
  });

  it('hides newly filed non-demo complaints from public chips and gates details by last 4 digits', () => {
    localStorage.setItem(
      'sugam_1905_complaints_v1',
      JSON.stringify([
        {
          id: 'UK-1905-2026-PRIV99',
          district: 'Uttarkashi',
          category: 'Drinking Water',
          department: 'Uttarakhand Jal Sansthan',
          mobile: '9876504321',
          subject: 'Private citizen issue subject',
          description: 'Sensitive details here',
          filedDate: '31 Dec 2026',
          stage: 1,
          isDemoSample: false,
          officerNote: 'Pending officer review',
        },
      ])
    );

    renderWithProvider(<TrackComplaintPanel />);

    // Public chips must NOT include non-demo ticket
    expect(screen.queryByRole('button', { name: /PRIV99/i })).not.toBeInTheDocument();

    // Search Ticket ID without last 4 -> shows privacy gate, hides sensitive description
    const trackInput = screen.getByPlaceholderText(/UK-1905-2026-XXXXXX/i);
    fireEvent.change(trackInput, { target: { value: 'UK-1905-2026-PRIV99' } });
    fireEvent.click(screen.getByRole('button', { name: /check status|track/i }));

    expect(screen.getByText(/Privacy Verification Required/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sensitive details here/i)).not.toBeInTheDocument();

    // Wrong last 4 stays locked
    const gateInput = screen.getByLabelText(/last 4 digits/i, { selector: '#gate-last4-input' });
    fireEvent.change(gateInput, { target: { value: '0000' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & View Details/i }));
    expect(screen.queryByText(/Sensitive details here/i)).not.toBeInTheDocument();

    // Correct last 4 unlocks details
    fireEvent.change(gateInput, { target: { value: '4321' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & View Details/i }));
    expect(screen.getByText(/Sensitive details here/i)).toBeInTheDocument();
    expect(screen.getByText(/\+91 ••••• •4321/)).toBeInTheDocument();
  });

  it('blocks unauthenticated visitors from viewing the Officer Voice Queue', () => {
    renderWithProvider(<VoiceQueuePage />);
    expect(screen.getByRole('heading', { name: /Officer Sign-In Required/i })).toBeInTheDocument();
    expect(screen.queryByText(/98765 01234/)).not.toBeInTheDocument();
  });

  it('rejects invalid email on Step 2 and saves DPDP consent metadata on submit', async () => {
    renderWithProvider(<RegisterComplaintForm />);

    // Step 1 -> Step 2
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Test Citizen' } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'not-an-email' } });
    fireEvent.change(screen.getByLabelText(/village \/ ward/i), { target: { value: 'Gyansu' } });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);

    // Fix email -> Step 3
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'citizen@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    fireEvent.change(screen.getByLabelText(/complaint subject/i), { target: { value: 'Streetlight out' } });
    fireEvent.change(screen.getByLabelText(/detailed description/i), { target: { value: 'Pole #4 dark for 3 nights.' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /submit complaint/i }));

    expect(await screen.findByText(/Complaint Registered Successfully/i)).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem('sugam_1905_complaints_v1') || '[]');
    const created = stored.find((c) => c.subject === 'Streetlight out');
    expect(created).toBeTruthy();
    expect(created.consentVersion).toBe('dpdp-v1');
    expect(created.consentGrantedAt).toBeTruthy();
  });

  it('shows Web Grievances tab to officers and masks phone numbers by default in CSV export', () => {
    sessionStorage.setItem(
      'sugam_1905_demo_session_v1',
      JSON.stringify({
        role: 'officer',
        name: 'Nodal Tester',
        identifier: 'UK-OFF-1',
        departmentScope: 'all',
        districtScope: 'all',
      })
    );

    const createObjectURL = vi.fn(() => 'blob:mock-csv');
    const revokeObjectURL = vi.fn();
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    let capturedCsv = '';
    const origBlob = globalThis.Blob;
    globalThis.Blob = class MockBlob extends origBlob {
      constructor(parts, opts) {
        super(parts, opts);
        if (opts?.type?.includes('text/csv')) {
          capturedCsv = parts.join('');
        }
      }
    };

    try {
      renderWithProvider(<VoiceQueuePage />);
      fireEvent.click(screen.getByRole('tab', { name: /Web Grievances/i }));
      expect(screen.getByText(/Low drinking water pressure in Gyansu/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
      expect(capturedCsv).toContain('+91 ••••• •3210');
      expect(capturedCsv).not.toContain('9876543210');
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
      globalThis.Blob = origBlob;
    }
  });

  it('rejects SVG and >5 MB photos in VoiceRecordStep extras panel', async () => {
    const origMediaDevices = navigator.mediaDevices;
    const origMediaRecorder = window.MediaRecorder;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: vi.fn() }] })),
      },
    });
    window.MediaRecorder = class FakeRecorder {
      constructor() {
        this.state = 'inactive';
        this.mimeType = 'audio/webm';
      }
      static isTypeSupported() {
        return true;
      }
      start() {
        this.state = 'recording';
        setTimeout(() => {
          this.ondataavailable?.({ data: new Blob(['abc'], { type: 'audio/webm' }) });
        }, 5);
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    };

    vi.useFakeTimers();
    try {
      render(
        <VoiceRecordStep
          phone="9876543210"
          deptId="water"
          onChangePhoneStep={() => {}}
          onChangeDeptStep={() => {}}
          onSubmitVoice={async () => {}}
          onOpenPrivacy={() => {}}
          onSpeak={() => {}}
          vt={VOICE_TRANSLATIONS.en}
        />
      );

      // Start & stop recording past MIN_DURATION_MS so Review screen + photo inputs mount
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Tap to Speak/i }));
        await vi.advanceTimersByTimeAsync(1000);
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Tap to Stop/i }));
        await vi.advanceTimersByTimeAsync(50);
      });

      const galleryInput = screen.getByTestId('voice-gallery-input');
      fireEvent.change(galleryInput, {
        target: { files: [new File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' })] },
      });
      expect(screen.getByRole('alert')).toHaveTextContent(/JPG, PNG, or WebP/i);

      fireEvent.change(galleryInput, {
        target: { files: [new File([new Uint8Array(5 * 1024 * 1024 + 5)], 'big.png', { type: 'image/png' })] },
      });
      expect(screen.getByRole('alert')).toHaveTextContent(/5 MB/i);
    } finally {
      vi.useRealTimers();
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: origMediaDevices,
      });
      window.MediaRecorder = origMediaRecorder;
    }
  });
});

function DialogHarness() {
  const [open, setOpen] = useState(true);
  const ref = useRef(null);
  useDialogA11y(open, () => setOpen(false), ref);
  if (!open) return <div data-testid="closed">Closed</div>;
  return (
    <div ref={ref} role="dialog" tabIndex={-1}>
      <button type="button">Inside</button>
    </div>
  );
}

function ReopenHarness() {
  const { complaints, reopenComplaint } = useApp();
  const target = complaints.find((c) => c.id === 'UK-1905-2026-1002');
  return (
    <div>
      <span data-testid="esc">{target?.escalationLevel}</span>
      <button type="button" onClick={() => reopenComplaint('UK-1905-2026-1002', 'Still faulty')}>
        Reopen
      </button>
    </div>
  );
}

describe('accessibility hook & escalation workflow', () => {
  it('closes dialogs when Escape is pressed via useDialogA11y', () => {
    render(<DialogHarness />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('closed')).toBeInTheDocument();
  });

  it('escalates reopened complaints step-by-step (L1 -> L2 -> L3)', () => {
    renderWithProvider(<ReopenHarness />);
    expect(screen.getByTestId('esc')).toHaveTextContent('L1');
    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(screen.getByTestId('esc')).toHaveTextContent('L2');
    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(screen.getByTestId('esc')).toHaveTextContent('L3');
  });
});
