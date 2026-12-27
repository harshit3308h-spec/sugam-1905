// CM Helpline 1905 Grievance section wrapper: switches between Register Complaint and Track Application tabs.

import React from 'react';
import { FilePlus2, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import RegisterComplaintForm from './RegisterComplaintForm';
import TrackComplaintPanel from './TrackComplaintPanel';

export default function GrievanceSection() {
  const { t, grievanceTab, setGrievanceTab, complaints } = useApp();

  return (
    <section id="grievance-section" className="py-12 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="mb-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ukNavy tracking-tight">
            {t.grievance.sectionTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            {t.grievance.sectionSub}
          </p>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setGrievanceTab('register')}
            aria-pressed={grievanceTab === 'register'}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border-2 transition-shadow ${
              grievanceTab === 'register'
                ? 'bg-ukSaffron text-white border-ukSaffron shadow-md underline underline-offset-4 decoration-2'
                : 'bg-slate-100 text-ukNavy border-ukBorder hover:bg-slate-200'
            }`}
          >
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            <span>{t.grievance.tabRegister}</span>
          </button>

          <button
            type="button"
            onClick={() => setGrievanceTab('track')}
            aria-pressed={grievanceTab === 'track'}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border-2 transition-shadow ${
              grievanceTab === 'track'
                ? 'bg-ukNavy text-white border-ukNavy shadow-md underline underline-offset-4 decoration-2'
                : 'bg-slate-100 text-ukNavy border-ukBorder hover:bg-slate-200'
            }`}
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{t.grievance.tabTrack} ({complaints.length})</span>
          </button>
        </div>

        {grievanceTab === 'register' ? <RegisterComplaintForm /> : <TrackComplaintPanel />}
      </div>
    </section>
  );
}
