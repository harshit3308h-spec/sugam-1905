// Training Manual (L1–L4 escalation) and CPGRAMS Central Portal Bridge popup.

import React from 'react';
import { X, BookOpen, Globe2, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function ManualModal({ activeTab = 'manual', onClose }) {
  const { setActiveModal, setGrievanceTab, scrollToSection } = useApp();

  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <h3 className="text-lg font-extrabold">Training Manual &amp; CPGRAMS Integration</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveModal({ type: 'manual', tab: 'manual' })}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold ${
              activeTab === 'manual' ? 'bg-ukSaffron text-white' : 'bg-slate-100 text-ukNavy'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Citizen &amp; Officer Training Manual</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal({ type: 'manual', tab: 'cpgrams' })}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold ${
              activeTab === 'cpgrams' ? 'bg-ukNavy text-white' : 'bg-slate-100 text-ukNavy'
            }`}
          >
            <Globe2 className="w-4 h-4" aria-hidden="true" />
            <span>CPGRAMS Central Portal Bridge</span>
          </button>
        </div>

        {activeTab === 'manual' ? (
          <div className="space-y-3 text-sm text-slate-700">
            <h4 className="font-extrabold text-ukNavy">4-Level Escalation Matrix (L1 → L4)</h4>
            <ul className="space-y-2 list-disc list-inside">
              <li><strong>Level 1 (Block / Tehsil Officer):</strong> Initial field verification &amp; resolution within 7 working days.</li>
              <li><strong>Level 2 (District Nodal Officer):</strong> Auto-escalated if unresolved or citizen marks unsatisfied.</li>
              <li><strong>Level 3 (Departmental HOD):</strong> State-level directorate review with mandatory action report.</li>
              <li><strong>Level 4 (Secretary / CM Office):</strong> Monthly CM Dashboard review for chronic or systemic issues.</li>
            </ul>
            <p className="text-xs bg-orange-50 border border-orange-200 p-3 rounded-xl text-slate-800">
              Tip: Citizens can also call toll-free <a href="tel:1905" className="font-bold underline">1905</a> from 7:00 AM to 10:00 PM daily in Hindi, Garhwali, Kumaoni, or Jaunsari.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-700">
            <h4 className="font-extrabold text-ukNavy">Lodge Central Government Grievance (CPGRAMS)</h4>
            <p>
              For matters under Central Ministries (Railways, National Highways NHAI, Telecom, Banking, or Central Universities), SUGAM 1905 bridges directly with the Government of India&apos;s <strong>CPGRAMS</strong> (
              <code className="bg-slate-100 text-ukNavy px-1 py-0.5 rounded text-xs font-mono">
                pgportal.gov.in
              </code>
              ) framework.
            </p>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <p><strong>State Matters:</strong> Use SUGAM 1905 Register Complaint for instant routing to Uttarakhand departments.</p>
              <p><strong>Central Matters:</strong> Reference your Uttarakhand district PIN code so CPGRAMS routes to the Dehradun Regional Nodal Office.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="https://pgportal.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-ukNavy text-white text-xs font-bold hover:bg-ukNavyDark shadow-sm transition-all"
              >
                <span>Open CPGRAMS Portal (pgportal.gov.in)</span>
                <ExternalLink className="w-3.5 h-3.5 text-ukSaffronLight" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setGrievanceTab('register');
                  scrollToSection('grievance-section');
                }}
                className="px-4 py-2 rounded-xl bg-ukSaffron text-white text-xs font-bold hover:bg-ukSaffronLight transition-all"
              >
                File State Grievance on SUGAM 1905
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
