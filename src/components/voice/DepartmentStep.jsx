// Step 2 of Voice Complaint Page: 3x3 custom-illustrated department picture grid.
// Each tile has a large unambiguous image (zero embedded text), short 1-3 word label, and independent Speaker button.

import React, { useState } from 'react';
import { Volume2, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { VOICE_DEPARTMENTS } from '../../data/voiceDepartments';

export default function DepartmentStep({
  selectedDeptId,
  onSelectDept,
  onBack,
  onNext,
  onSpeak,
  vt,
}) {
  const [errorMsg, setErrorMsg] = useState('');

  const handleSelect = (deptId) => {
    setErrorMsg('');
    onSelectDept(deptId);
    const spoken = vt.dept.speakNames[deptId] || vt.dept.labels[deptId];
    onSpeak(spoken);
  };

  const handleContinue = () => {
    if (!selectedDeptId) {
      setErrorMsg(vt.dept.noneSelectedError);
      onSpeak(vt.dept.noneSelectedError, { force: true });
      return;
    }
    onNext();
  };

  return (
    <div className="space-y-5">
      {/* Heading + Listen button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl border-2 border-slate-200 p-4 shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-ukNavy leading-snug">
            {vt.dept.heading}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">{vt.dept.sub}</p>
        </div>
        <button
          type="button"
          onClick={() => onSpeak(vt.dept.speakPrompt, { force: true })}
          className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-700 text-sky-950 font-extrabold text-sm shrink-0 shadow-sm"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
          <span>{vt.listenPrompt}</span>
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 border-2 border-rose-700 px-4 py-2.5 text-sm font-bold text-rose-900">
          <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 3x3 Visual Department Picture Grid (2 cols on narrow phones) */}
      <div
        role="radiogroup"
        aria-label={vt.dept.heading}
        className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4"
      >
        {VOICE_DEPARTMENTS.map((dept) => {
          const isSelected = selectedDeptId === dept.id;
          const shortLabel = vt.dept.labels[dept.id];
          const speakName = vt.dept.speakNames[dept.id];
          return (
            <div
              key={dept.id}
              className={`relative rounded-2xl border-4 overflow-hidden shadow-sm transition-all ${
                isSelected ? dept.selectedRing : `${dept.cardBg} ${dept.borderColor}`
              }`}
            >
              {/* Main selectable picture button */}
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelect(dept.id)}
                className="w-full h-full flex flex-col items-center p-2.5 sm:p-3 text-center focus-visible:outline-offset-[-4px]"
              >
                <div className="w-full aspect-square rounded-xl overflow-hidden bg-white border border-slate-200/80 shadow-inner">
                  <img
                    src={dept.image}
                    alt={shortLabel}
                    className="w-full h-full object-cover"
                    loading="eager"
                  />
                </div>
                <span className="mt-2.5 text-base sm:text-lg font-extrabold text-ukNavy leading-tight">
                  {shortLabel}
                </span>
              </button>

              {/* Corner selected checkmark */}
              {isSelected && (
                <div
                  className="pointer-events-none absolute top-2 left-2 w-8 h-8 rounded-full bg-ukEmerald text-white flex items-center justify-center shadow-md border-2 border-white"
                  aria-hidden="true"
                >
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              )}

              {/* Independent Speaker button so user can hear the picture without selecting */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSpeak(speakName, { force: true });
                }}
                aria-label={`${vt.listenDeptAria}: ${shortLabel}`}
                title={vt.listenPrompt}
                className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/95 hover:bg-sky-100 border-2 border-ukNavy text-ukNavy flex items-center justify-center shadow-md"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Selected indicator + Back / Next buttons (non-sticky so no department picture is ever covered) */}
      <div className="bg-white border-2 border-ukBorder rounded-2xl p-3 shadow-md flex items-center justify-between gap-3 mt-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-3.5 rounded-xl border-2 border-ukBorder bg-slate-100 hover:bg-slate-200 text-ukNavy text-sm sm:text-base font-extrabold shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          <span>{vt.backBtn}</span>
        </button>

        {selectedDeptId && (
          <div className="hidden sm:flex items-center gap-2 text-sm font-extrabold text-ukNavy truncate">
            <CheckCircle2 className="w-5 h-5 text-ukEmerald shrink-0" aria-hidden="true" />
            <span className="truncate">
              {vt.dept.selectedLabel} {vt.dept.labels[selectedDeptId]}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleContinue}
          className={`inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 rounded-xl text-base sm:text-lg font-extrabold shadow-md border-2 shrink-0 ${
            selectedDeptId
              ? 'bg-ukEmerald hover:bg-emerald-800 border-ukEmerald text-white'
              : 'bg-ukNavy hover:bg-ukNavyDark border-ukNavy text-white opacity-85'
          }`}
        >
          <span>{vt.nextBtn}</span>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
