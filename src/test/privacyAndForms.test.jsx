import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import RegisterComplaintForm from '../components/grievance/RegisterComplaintForm';
import TrackComplaintPanel from '../components/grievance/TrackComplaintPanel';
import VoiceQueuePage from '../components/care/VoiceQueuePage';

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
});
