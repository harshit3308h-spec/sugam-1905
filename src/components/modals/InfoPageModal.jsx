// Information popup for About, Government Orders, Privacy Policy, and Contact pages.

import React from 'react';
import { X, FileText } from 'lucide-react';

const PAGE_TITLES = {
  about: 'About SUGAM 1905 & CM Helpline',
  govOrder: 'Official Government Orders (शासनादेश)',
  privacy: 'Privacy & Data Protection Policy',
  contact: 'Contact Uttarakhand CM Helpline 1905',
};

export default function InfoPageModal({ page, onClose }) {
  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-ukSaffronLight" aria-hidden="true" />
          <h3 className="text-lg font-extrabold">{PAGE_TITLES[page] || 'Official Information'}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6 space-y-4 text-sm text-slate-700 leading-relaxed">
        {page === 'about' && (
          <>
            <p>
              <strong>SUGAM 1905 (सुगम 1905)</strong> is a citizen-first modernization of Uttarakhand&apos;s official CM Helpline 1905 (
              <code className="bg-slate-100 text-ukNavy px-1 py-0.5 rounded text-xs font-mono">
                cmhelpline.uk.gov.in
              </code>
              ) unified with Apuni Sarkar (
              <code className="bg-slate-100 text-ukNavy px-1 py-0.5 rounded text-xs font-mono">
                eservices.uk.gov.in
              </code>
              ), designed for the <strong>PRAYAS 2026 ITDA Hackathon</strong>.
            </p>
            <p>
              Built by <strong>Harshit Raj, Vaishnavi Bahuguna, and Ashish Rana</strong> (Govt. Institute of Technology, Uttarkashi), it removes bureaucratic friction through 5-language support (including Garhwali, Kumaoni, and Jaunsari), upfront document checklists, and transparent 4-stage grievance tracking.
            </p>
          </>
        )}

        {page === 'govOrder' && (
          <ul className="space-y-2.5">
            <li className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <strong>G.O. No. 1905/ITDA/2026-01:</strong> Elimination of mandatory notary affidavits for standard citizen grievances and self-attested Apuni Sarkar applications.
            </li>
            <li className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <strong>G.O. No. 412/RTS/2025-18:</strong> Mandatory 4-level escalation SLA (L1 to L4) across all 13 districts of Uttarakhand.
            </li>
            <li className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <strong>G.O. No. 89/GIGW/2025:</strong> Accessibility compliance (WCAG 2.1 AA, High Contrast, and regional dialect inclusion) for all state portals.
            </li>
          </ul>
        )}

        {page === 'privacy' && (
          <>
            <p>
              Citizen data submitted on SUGAM 1905 (mobile number, address, and grievance details) is used strictly for grievance redressal and service delivery under the IT Act and Uttarakhand e-Governance Security Guidelines.
            </p>
            <p>
              No personal information is shared with third-party commercial entities. In this hackathon prototype, submitted complaints and survey ratings are stored locally in your browser&apos;s{' '}
              <code className="bg-slate-100 text-ukNavy px-1 py-0.5 rounded text-xs font-mono">
                localStorage
              </code>
              .
            </p>
          </>
        )}

        {page === 'contact' && (
          <div className="space-y-2">
            <p>
              <strong>Office Address:</strong> Uttarakhand Secretariat, New Building, 4th Floor, Subhash Rd, Dehradun, Uttarakhand 248001
            </p>
            <p>
              <strong>Toll-Free Helpline:</strong>{' '}
              <a href="tel:1905" className="text-ukNavy hover:text-ukSaffron font-bold underline">
                1905
              </a>{' '}
              (7:00 AM – 10:00 PM Daily)
            </p>
            <p>
              <strong>Disaster Helpline (USDMA):</strong>{' '}
              <a href="tel:1070" className="text-ukNavy hover:text-ukSaffron font-bold underline">
                1070
              </a>{' '}
              / District{' '}
              <a href="tel:1077" className="text-ukNavy hover:text-ukSaffron font-bold underline">
                1077
              </a>
            </p>
            <p>
              <strong>Official Email:</strong>{' '}
              <a
                href="mailto:cmhelpline-uk@gov.in"
                className="text-ukNavy hover:text-ukSaffron font-bold underline"
              >
                cmhelpline-uk@gov.in
              </a>
            </p>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-ukNavy text-white text-xs font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
