// 3-step complaint registration form for CM Helpline 1905 (saves to localStorage via AppContext).

import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  Upload,
  ArrowRight,
  ArrowLeft,
  ClipboardCheck,
  Building2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  UTTARAKHAND_DISTRICTS,
  GRIEVANCE_CATEGORIES,
  getDistrictDisplay,
  getDepartmentDisplay,
} from '../../data/complaints';

const EMPTY_FORM = {
  district: 'Uttarkashi',
  categoryId: GRIEVANCE_CATEGORIES[0].id,
  citizenName: '',
  mobile: '',
  email: '',
  address: '',
  subject: '',
  description: '',
  attachmentName: '',
  declared: true,
};

function generateUniqueComplaintId(existingComplaints) {
  const existingIds = new Set(existingComplaints.map((c) => c.id));
  let newId = '';
  do {
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    newId = `UK-1905-2026-${randomDigits}`;
  } while (existingIds.has(newId));
  return newId;
}

export default function RegisterComplaintForm() {
  const { t, isDevanagari, complaints, addComplaint, setTrackedId, setGrievanceTab } = useApp();

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submittedComplaint, setSubmittedComplaint] = useState(null);
  const fileInputRef = useRef(null);

  const selectedCategory =
    GRIEVANCE_CATEGORIES.find((c) => c.id === formData.categoryId) || GRIEVANCE_CATEGORIES[0];

  const handleNextStep = () => {
    setFormError('');
    if (step === 2) {
      if (!formData.citizenName.trim()) {
        setFormError(t.grievanceExtra.errorName);
        return;
      }
      if (!/^\d{10}$/.test(formData.mobile.trim())) {
        setFormError(t.grievanceExtra.errorMobile);
        return;
      }
      if (!formData.address.trim()) {
        setFormError(t.grievanceExtra.errorAddress);
        return;
      }
    }
    setSubmittedComplaint(null);
    setStep((prev) => Math.min(3, prev + 1));
  };

  const handleSubmitComplaint = (e) => {
    e.preventDefault();
    setFormError('');
    if (!formData.subject.trim() || !formData.description.trim()) {
      setFormError(t.grievanceExtra.errorSubjectDesc);
      return;
    }
    if (!formData.declared) {
      setFormError(t.grievanceExtra.errorDeclaration);
      return;
    }

    const newId = generateUniqueComplaintId(complaints);
    const today = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const newRecord = {
      id: newId,
      district: formData.district,
      category: selectedCategory.label,
      department: selectedCategory.department,
      citizenName: formData.citizenName.trim(),
      mobile: formData.mobile.trim(),
      email: formData.email.trim(),
      address: formData.address.trim(),
      subject: formData.subject.trim(),
      description: formData.description.trim(),
      filedDate: today,
      stage: 1,
      officerNote: `Grievance registered on SUGAM 1905 and queued for automatic routing to ${selectedCategory.department} (${formData.district}).`,
      attachmentName: formData.attachmentName || null,
    };

    addComplaint(newRecord);
    setSubmittedComplaint(newRecord);
    setStep(1);
    setFormData(EMPTY_FORM);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-sm">
      {/* Mandatory No-Affidavit Trust Banner */}
      <div className="mb-6 p-4 rounded-xl bg-emerald-50 border-l-4 border-ukEmerald flex items-start gap-3">
        <ShieldCheck className="w-6 h-6 text-ukEmerald shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm font-bold text-emerald-950">
          {t.grievance.noAffidavitBanner}
        </p>
      </div>

      {/* Success Confirmation Banner */}
      {submittedComplaint && (
        <div className="mb-6 p-5 rounded-xl bg-white border-2 border-ukEmerald shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-7 h-7 text-ukEmerald shrink-0" aria-hidden="true" />
              <div>
                <h3 className="text-base font-extrabold text-ukNavy">
                  {t.grievanceExtra.successTitle}
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  {t.grievanceExtra.trackingIdLabel}{' '}
                  <span className="font-mono font-extrabold text-ukSaffron bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                    {submittedComplaint.id}
                  </span>
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {t.grievanceExtra.routedTo}{' '}
                  {getDepartmentDisplay(submittedComplaint.department, isDevanagari)} (
                  {getDistrictDisplay(submittedComplaint.district, isDevanagari)})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setTrackedId(submittedComplaint.id);
                setGrievanceTab('track');
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-ukNavy hover:bg-ukNavyDark text-white text-sm font-bold shrink-0"
            >
              <span>{t.grievanceExtra.trackNowBtn}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* 3-Step Progress Indicator */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
        {[
          { id: 1, label: t.grievance.step1 },
          { id: 2, label: t.grievance.step2 },
          { id: 3, label: t.grievance.step3 },
        ].map((s) => (
          <div
            key={s.id}
            className={`p-3 rounded-xl border text-xs sm:text-sm font-bold text-center transition-colors ${
              step === s.id
                ? 'bg-ukNavy text-white border-ukNavy'
                : step > s.id
                  ? 'bg-emerald-50 text-ukEmerald border-emerald-300'
                  : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            {s.label}
          </div>
        ))}
      </div>

      {formError && (
        <div role="alert" className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-sm font-semibold">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmitComplaint} className="space-y-5">
        {/* Step 1: District & Category */}
        {step === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="district-select" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.districtLabel} *
              </label>
              <select
                id="district-select"
                aria-required="true"
                value={formData.district}
                onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-ukSaffron focus:outline-none"
              >
                {UTTARAKHAND_DISTRICTS.map((dist) => (
                  <option key={dist} value={dist}>
                    {getDistrictDisplay(dist, isDevanagari)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="category-select" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.categoryLabel} *
              </label>
              <select
                id="category-select"
                aria-required="true"
                value={formData.categoryId}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-ukSaffron focus:outline-none"
              >
                {GRIEVANCE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isDevanagari ? cat.hindiLabel : cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3">
              <Building2 className="w-5 h-5 text-ukSaffron shrink-0" aria-hidden="true" />
              <div className="text-sm">
                <span className="text-slate-500">{t.grievance.departmentLabel}: </span>
                <strong className="text-ukNavy">
                  {isDevanagari ? selectedCategory.hindiDepartment : selectedCategory.department}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Citizen Details */}
        {step === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="citizen-name" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.nameLabel} *
              </label>
              <input
                id="citizen-name"
                type="text"
                autoComplete="name"
                aria-required="true"
                value={formData.citizenName}
                onChange={(e) => setFormData({ ...formData, citizenName: e.target.value })}
                placeholder={t.grievanceExtra.namePlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-ukSaffron focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="citizen-mobile" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.mobileLabel} *
              </label>
              <input
                id="citizen-mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                aria-required="true"
                value={formData.mobile}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                  })
                }
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
                  if (!pasted) return;
                  e.preventDefault();
                  setFormData({
                    ...formData,
                    mobile: pasted.length > 10 ? pasted.slice(-10) : pasted,
                  });
                }}
                placeholder={t.grievanceExtra.mobilePlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-ukSaffron focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="citizen-email" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.emailLabel}
              </label>
              <input
                id="citizen-email"
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder={t.grievanceExtra.emailPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-ukSaffron focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="citizen-address" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.addressLabel} *
              </label>
              <input
                id="citizen-address"
                type="text"
                autoComplete="street-address"
                aria-required="true"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder={t.grievanceExtra.addressPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-ukSaffron focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Step 3: Description & Optional Upload */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="complaint-subject" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.subjectLabel} *
              </label>
              <input
                id="complaint-subject"
                type="text"
                aria-required="true"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder={t.grievanceExtra.subjectPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-ukSaffron focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="complaint-desc" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.descriptionLabel} *
              </label>
              <textarea
                id="complaint-desc"
                rows={4}
                aria-required="true"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder={t.grievanceExtra.descriptionPlaceholder}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-ukSaffron focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="complaint-file" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievance.uploadLabel}
              </label>
              <div className="flex items-center gap-3 bg-white border border-dashed border-slate-300 rounded-xl p-3">
                <Upload className="w-5 h-5 text-ukSaffron shrink-0" aria-hidden="true" />
                <input
                  ref={fileInputRef}
                  id="complaint-file"
                  type="file"
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      attachmentName: e.target.files?.[0]?.name || '',
                    })
                  }
                  className="text-xs sm:text-sm text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-orange-50 file:text-ukSaffron hover:file:bg-orange-100"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={formData.declared}
                onChange={(e) => setFormData({ ...formData, declared: e.target.checked })}
                className="mt-1 h-4 w-4 rounded border-slate-300 accent-ukSaffron"
              />
              <span className="font-medium">{t.grievance.declaration}</span>
            </label>
          </div>
        )}

        {/* Step Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setStep((prev) => prev - 1);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-ukNavy text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{t.grievance.prevBtn}</span>
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-sm font-bold shadow-sm"
            >
              <span>{t.grievance.nextBtn}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-sm font-bold shadow-md"
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              <span>{t.grievance.submitBtn}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
