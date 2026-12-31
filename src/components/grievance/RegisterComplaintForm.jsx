// 3-step complaint registration form for CM Helpline 1905:
// - DPDP consent unchecked by default (`declared: false`)
// - Valid Indian mobile (6-9), Block/Tehsil cascading, optional 6-digit PIN code
// - Real image validation (<=5 MB), compression & IndexedDB storage; PDF metadata validation
// - Session draft persistence (`sessionStorage`) + Reset Draft
// - CSPRNG ticket ID, SLA due date, escalation level L1, statusHistory, and localized `hi` fields

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  Upload,
  ArrowRight,
  ArrowLeft,
  ClipboardCheck,
  Building2,
  AlertCircle,
  Circle,
  X,
  RotateCcw,
  FileText,
  Loader2,
} from 'lucide-react';
import { useApp, SESSION_KEY_FORM_DRAFT } from '../../context/AppContext';
import {
  UTTARAKHAND_DISTRICTS,
  GRIEVANCE_CATEGORIES,
  getDistrictDisplay,
  getDepartmentDisplay,
} from '../../data/complaints';
import {
  getBlocksForDistrict,
  computeSlaDueAt,
  isValidPincode,
} from '../../data/uttarakhandLocations';
import {
  createSecureTicketId,
  isValidIndianMobile,
} from '../../utils/shareLink';
import {
  compressPhotoFile,
  formatFileSize,
  MAX_UPLOAD_BYTES,
  validateImageFile,
} from '../../utils/imageCompress';
import { savePhotoClip, savePdfClip } from '../../utils/voiceStorage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FIELD_ID_BY_ERROR = {
  pincode: 'pincode-input',
  citizenName: 'citizen-name',
  mobile: 'citizen-mobile',
  email: 'citizen-email',
  address: 'citizen-address',
  subject: 'complaint-subject',
  subjectOrDesc: 'complaint-subject',
  description: 'complaint-desc',
  declared: 'declaration-checkbox',
};

const EMPTY_FORM = {
  district: 'Uttarkashi',
  block: '',
  pincode: '',
  categoryId: GRIEVANCE_CATEGORIES[0].id,
  citizenName: '',
  mobile: '',
  email: '',
  address: '',
  subject: '',
  description: '',
  attachmentName: '',
  declared: false,
};

function readSavedDraft() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY_FORM_DRAFT);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.formData && typeof parsed.step === 'number') {
      return {
        step: Math.min(3, Math.max(1, parsed.step)),
        formData: {
          ...EMPTY_FORM,
          ...parsed.formData,
          // Never restore stale unchecked-less attachment names without the blob
          attachmentName: '',
        },
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export default function RegisterComplaintForm() {
  const { t, isDevanagari, complaints, addComplaint, setTrackedId, setGrievanceTab } = useApp();

  const [initialDraft] = useState(readSavedDraft);
  const [step, setStep] = useState(initialDraft?.step || 1);
  const [formData, setFormData] = useState(initialDraft?.formData || EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [errorField, setErrorField] = useState(null);
  const [submittedComplaint, setSubmittedComplaint] = useState(null);

  const [photoAttachment, setPhotoAttachment] = useState(null); // { blob, previewUrl, mimeType, sizeBytes, name }
  const [pdfAttachment, setPdfAttachment] = useState(null); // { file, name, sizeBytes }
  const [fileError, setFileError] = useState('');
  const [fileBusy, setFileBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef(null);
  const previewUrlRef = useRef(null);

  const focusErrorField = (fieldKey) => {
    setTimeout(() => {
      const targetId = FIELD_ID_BY_ERROR[fieldKey] || 'complaint-form-error';
      const el = document.getElementById(targetId) || document.getElementById('complaint-form-error');
      el?.focus?.();
    }, 0);
  };

  const selectedCategory =
    GRIEVANCE_CATEGORIES.find((c) => c.id === formData.categoryId) || GRIEVANCE_CATEGORIES[0];
  const blockOptions = getBlocksForDistrict(formData.district);

  // Persist draft (excluding binary file data) cleanly inside sessionStorage
  useEffect(() => {
    const hasContent =
      step > 1 ||
      formData.citizenName ||
      formData.mobile ||
      formData.subject ||
      formData.description ||
      formData.address ||
      formData.block ||
      formData.pincode;

    try {
      if (hasContent && !submittedComplaint) {
        sessionStorage.setItem(
          SESSION_KEY_FORM_DRAFT,
          JSON.stringify({ step, formData: { ...formData, attachmentName: '' } })
        );
      } else if (!hasContent) {
        sessionStorage.removeItem(SESSION_KEY_FORM_DRAFT);
      }
    } catch {
      // Ignore storage errors
    }
  }, [step, formData, submittedComplaint]);

  useEffect(() => () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  const clearFieldError = (field) => {
    if (errorField === field || (errorField === 'subjectOrDesc' && (field === 'subject' || field === 'description'))) {
      setFormError('');
      setErrorField(null);
    }
  };

  const clearAttachment = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPhotoAttachment(null);
    setPdfAttachment(null);
    setFileError('');
    setFormData((prev) => ({ ...prev, attachmentName: '' }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleResetDraft = () => {
    clearAttachment();
    setStep(1);
    setFormData(EMPTY_FORM);
    setFormError('');
    setErrorField(null);
    setSubmittedComplaint(null);
    try {
      sessionStorage.removeItem(SESSION_KEY_FORM_DRAFT);
    } catch {
      // Ignore storage errors
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    setFileError('');
    if (!file) {
      clearAttachment();
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      const check = validateImageFile(file);
      if (!check.ok) {
        setFileError(
          check.reason === 'file_too_large'
            ? t.grievanceExtra.errorFileSize
            : t.grievanceExtra.errorFileType
        );
        e.target.value = '';
        return;
      }
    } else if (file.size > MAX_UPLOAD_BYTES) {
      setFileError(t.grievanceExtra.errorFileSize);
      e.target.value = '';
      return;
    }

    if (isPdf) {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setPhotoAttachment(null);
      setPdfAttachment({ file, name: file.name, sizeBytes: file.size });
      setFormData((prev) => ({ ...prev, attachmentName: file.name }));
      return;
    }

    setFileBusy(true);
    try {
      const res = await compressPhotoFile(file);
      if (!res.ok) {
        setFileError(t.grievanceExtra.errorFileType);
        e.target.value = '';
        return;
      }
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const previewUrl = URL.createObjectURL(res.blob);
      previewUrlRef.current = previewUrl;
      setPdfAttachment(null);
      setPhotoAttachment({
        blob: res.blob,
        previewUrl,
        mimeType: res.mimeType,
        sizeBytes: res.sizeBytes,
        name: file.name,
      });
      setFormData((prev) => ({ ...prev, attachmentName: file.name }));
    } finally {
      setFileBusy(false);
    }
  };

  const handleNextStep = () => {
    setFormError('');
    setErrorField(null);
    if (step === 1 && !isValidPincode(formData.pincode)) {
      setFormError(t.grievanceExtra.errorPincode);
      setErrorField('pincode');
      focusErrorField('pincode');
      return;
    }
    if (step === 2) {
      if (!formData.citizenName.trim()) {
        setFormError(t.grievanceExtra.errorName);
        setErrorField('citizenName');
        focusErrorField('citizenName');
        return;
      }
      if (!isValidIndianMobile(formData.mobile.trim())) {
        setFormError(t.grievanceExtra.errorMobile);
        setErrorField('mobile');
        focusErrorField('mobile');
        return;
      }
      const trimmedEmail = formData.email.trim();
      if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
        setFormError(t.grievanceExtra.errorEmail);
        setErrorField('email');
        focusErrorField('email');
        return;
      }
      if (!formData.address.trim()) {
        setFormError(t.grievanceExtra.errorAddress);
        setErrorField('address');
        focusErrorField('address');
        return;
      }
    }
    setSubmittedComplaint(null);
    setStep((prev) => Math.min(3, prev + 1));
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    setFormError('');
    setErrorField(null);
    if (!formData.subject.trim() || !formData.description.trim()) {
      const nextErrField =
        !formData.subject.trim() && !formData.description.trim()
          ? 'subjectOrDesc'
          : !formData.subject.trim()
            ? 'subject'
            : 'description';
      setFormError(t.grievanceExtra.errorSubjectDesc);
      setErrorField(nextErrField);
      focusErrorField(nextErrField);
      return;
    }
    if (!formData.declared) {
      setFormError(t.grievanceExtra.errorDeclaration);
      setErrorField('declared');
      focusErrorField('declared');
      return;
    }
    if (submitting) return;
    setSubmitting(true);

    try {
      const newId = createSecureTicketId('', complaints);
      const now = new Date();
      const todayEn = now.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const todayHi = now.toLocaleDateString('hi-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      let photoId = null;
      let photoSizeBytes = 0;
      if (photoAttachment?.blob) {
        const candidateId = `form-photo-${newId}-${Date.now()}`;
        const saved = await savePhotoClip(candidateId, photoAttachment.blob, {
          mimeType: photoAttachment.mimeType,
          createdAt: now.toISOString(),
        });
        if (saved.ok) {
          photoId = candidateId;
          photoSizeBytes = photoAttachment.sizeBytes;
        }
      }

      let pdfId = null;
      let pdfSizeBytes = 0;
      if (pdfAttachment?.file) {
        const candidatePdfId = `form-pdf-${newId}-${Date.now()}`;
        const savedPdf = await savePdfClip(candidatePdfId, pdfAttachment.file, {
          fileName: pdfAttachment.name,
          createdAt: now.toISOString(),
        });
        if (savedPdf.ok) {
          pdfId = candidatePdfId;
          pdfSizeBytes = pdfAttachment.sizeBytes;
        }
      }

      const noteEn = `Grievance registered on SUGAM 1905 and queued for automatic routing to ${selectedCategory.department} (${formData.district}).`;
      const noteHi = `शिकायत सुगम 1905 पर दर्ज कर ${selectedCategory.hindiDepartment} (${getDistrictDisplay(formData.district, true)}) को स्वचालित रूटिंग हेतु भेजा गया।`;
      const slaDueAt = computeSlaDueAt(selectedCategory.id, now);

      const newRecord = {
        id: newId,
        source: 'web',
        district: formData.district,
        block: formData.block || '',
        pincode: formData.pincode.trim(),
        categoryId: selectedCategory.id,
        category: selectedCategory.label,
        department: selectedCategory.department,
        citizenName: formData.citizenName.trim(),
        mobile: formData.mobile.trim(),
        email: formData.email.trim(),
        address: formData.address.trim(),
        subject: formData.subject.trim(),
        description: formData.description.trim(),
        filedDate: todayEn,
        filedAt: now.toISOString(),
        slaDueAt,
        escalationLevel: 'L1',
        stage: 1,
        consentGrantedAt: now.toISOString(),
        consentVersion: 'dpdp-v1',
        officerNote: noteEn,
        attachmentName: formData.attachmentName || null,
        photoId,
        photoSizeBytes,
        pdfId,
        pdfSizeBytes,
        statusHistory: [
          {
            stage: 1,
            status: 'Registered',
            statusHi: 'पंजीकृत',
            note: noteEn,
            noteHi,
            timestamp: now.toISOString(),
            actor: 'Citizen Portal',
          },
        ],
        hi: {
          subject: formData.subject.trim(),
          description: formData.description.trim(),
          filedDate: todayHi,
          officerNote: noteHi,
        },
      };

      const syncRes = await addComplaint(newRecord, {
        photoBlob: photoAttachment?.blob || null,
        pdfFile: pdfAttachment?.file || null,
      });

      if (syncRes?.rejected) {
        const msg =
          syncRes.httpStatus === 429
            ? (isDevanagari
                ? 'बहुत अधिक शिकायतें भेजी गईं। कृपया कुछ समय बाद पुनः प्रयास करें।'
                : 'Too many submissions from this network. Please wait before trying again.')
            : (isDevanagari
                ? `सर्वर ने आवेदन अस्वीकार किया (${syncRes.reason || 'validation_error'})। कृपया विवरण और अटैचमेंट जांचें।`
                : `Submission rejected by server (${syncRes.reason || 'validation_error'}). Please check your details and attachment.`);
        setFormError(msg);
        focusErrorField('subject');
        return;
      }

      const finalRecord = syncRes?.complaint || { ...newRecord, synced: Boolean(syncRes?.synced) };
      setSubmittedComplaint({
        ...finalRecord,
        synced: Boolean(syncRes?.synced),
        mediaErrors: syncRes?.mediaErrors || [],
        syncReason: syncRes?.reason || null,
      });
      clearAttachment();
      setStep(1);
      setFormData(EMPTY_FORM);
      try {
        sessionStorage.removeItem(SESSION_KEY_FORM_DRAFT);
      } catch {
        // Ignore storage errors
      }
    } finally {
      setSubmitting(false);
    }
  };

  const hasDraft = Boolean(
    step > 1 ||
      formData.citizenName ||
      formData.mobile ||
      formData.email ||
      formData.address ||
      formData.block ||
      formData.pincode ||
      formData.subject ||
      formData.description
  );

  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-sm">
      {/* Mandatory No-Affidavit Trust Banner */}
      <div className="mb-6 p-4 rounded-xl bg-emerald-50 border-l-4 border-ukEmerald flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3 flex-1 min-w-[220px]">
          <ShieldCheck className="w-6 h-6 text-ukEmerald shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm font-bold text-emerald-950">
            {t.grievance.noAffidavitBanner}
          </p>
        </div>
        {hasDraft && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-emerald-900 font-semibold">{t.grievanceExtra.draftSavedNote}</span>
            <button
              type="button"
              onClick={handleResetDraft}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-ukBorder text-ukNavy hover:bg-slate-100 font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.grievanceExtra.resetDraftBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* Success Confirmation Banner */}
      {submittedComplaint && (
        <div role="status" className="mb-6 p-5 rounded-xl bg-white border-2 border-ukEmerald shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-7 h-7 text-ukEmerald shrink-0" aria-hidden="true" />
              <div>
                <h3 className="text-base font-extrabold text-ukNavy">
                  {t.grievanceExtra.successTitle}
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  {t.grievanceExtra.trackingIdLabel}{' '}
                  <span className="font-mono font-extrabold text-ukSaffron bg-orange-50 px-2 py-0.5 rounded border border-ukSaffron">
                    {submittedComplaint.id}
                  </span>
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  {t.grievanceExtra.routedTo}{' '}
                  {getDepartmentDisplay(submittedComplaint.department, isDevanagari)} (
                  {getDistrictDisplay(submittedComplaint.district, isDevanagari)})
                </p>
                <p className="text-[11px] font-semibold text-ukNavy mt-1">
                  {t.grievanceExtra.trackHintAfterFile}
                </p>
                <p className="text-[11px] font-bold mt-1">
                  {submittedComplaint.synced ? (
                    <span className="text-ukEmerald">
                      {isDevanagari
                        ? '✓ क्लाउड (मुंबई ap-south-1) पर सुरक्षित सिंक हो गई'
                        : '✓ Synced to cloud (Supabase Mumbai ap-south-1)'}
                    </span>
                  ) : (
                    <span className="text-amber-800">
                      {isDevanagari
                        ? 'ऑफ़लाइन / स्थानीय रूप से इस ब्राउज़र में सहेजी गई'
                        : 'Saved locally in this browser (offline / pending sync)'}
                    </span>
                  )}
                </p>
                {Array.isArray(submittedComplaint.mediaErrors) && submittedComplaint.mediaErrors.length > 0 && (
                  <p role="alert" className="text-[11px] font-bold text-rose-800 mt-1">
                    {isDevanagari
                      ? `चेतावनी: शिकायत दर्ज हुई, पर अटैचमेंट क्लाउड पर अपलोड नहीं हो सका (${submittedComplaint.mediaErrors.join(', ')})।`
                      : `Warning: Complaint saved, but attachment failed to upload remotely (${submittedComplaint.mediaErrors.join(', ')}).`}
                  </p>
                )}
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
      <ol
        aria-label={t.grievanceExtra.stepsAriaLabel}
        className="grid grid-cols-3 gap-2 sm:gap-4 mb-6"
      >
        {[
          { id: 1, label: t.grievance.step1 },
          { id: 2, label: t.grievance.step2 },
          { id: 3, label: t.grievance.step3 },
        ].map((s) => {
          const isCurrent = step === s.id;
          const isDone = step > s.id;
          return (
            <li
              key={s.id}
              aria-current={isCurrent ? 'step' : undefined}
              className={`p-3 rounded-xl border-2 text-xs sm:text-sm font-bold text-center flex flex-col items-center justify-center gap-1 ${
                isCurrent
                  ? 'bg-ukNavy text-white border-ukNavy'
                  : isDone
                    ? 'bg-emerald-50 text-ukEmerald border-ukEmerald'
                    : 'bg-white text-slate-600 border-ukBorder'
              }`}
            >
              <span>{s.label}</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                {isDone ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.grievanceExtra.stepDone}</span>
                  </>
                ) : isCurrent ? (
                  <span className="hc-step-badge px-2 py-0.5 rounded bg-ukSaffronLight text-ukNavyDark text-[10px] font-extrabold uppercase tracking-wider">
                    {t.grievanceExtra.stepCurrent}
                  </span>
                ) : (
                  <>
                    <Circle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.grievanceExtra.stepPending}</span>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>

      {formError && (
        <div
          id="complaint-form-error"
          role="alert"
          tabIndex={-1}
          className="mb-4 p-3 rounded-lg bg-rose-50 border-2 border-rose-700 text-rose-900 text-sm font-semibold flex items-start gap-2.5 focus:outline-none"
        >
          <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>{t.common.errorPrefix}</strong> {formError}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmitComplaint} className="space-y-5">
        {/* Step 1: District, Block/Tehsil, PIN & Category */}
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
                onChange={(e) => setFormData({ ...formData, district: e.target.value, block: '' })}
                className="w-full rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-ukSaffron"
              >
                {UTTARAKHAND_DISTRICTS.map((dist) => (
                  <option key={dist} value={dist}>
                    {getDistrictDisplay(dist, isDevanagari)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="block-select" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievanceExtra.blockLabel}
              </label>
              <select
                id="block-select"
                value={formData.block}
                onChange={(e) => setFormData({ ...formData, block: e.target.value })}
                className="w-full rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-ukSaffron"
              >
                <option value="">{t.grievanceExtra.blockPlaceholder}</option>
                {blockOptions.map((blk) => (
                  <option key={blk.id} value={blk.id}>
                    {isDevanagari ? blk.hi : blk.en}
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
                className="w-full rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-ukSaffron"
              >
                {GRIEVANCE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isDevanagari ? cat.hindiLabel : cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pincode-input" className="block text-sm font-bold text-ukNavy mb-1.5">
                {t.grievanceExtra.pincodeLabel}
              </label>
              <input
                id="pincode-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                aria-invalid={errorField === 'pincode' || undefined}
                aria-describedby={errorField === 'pincode' ? 'complaint-form-error' : undefined}
                value={formData.pincode}
                onChange={(e) => {
                  setFormData({
                    ...formData,
                    pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                  });
                  clearFieldError('pincode');
                }}
                placeholder={t.grievanceExtra.pincodePlaceholder}
                className={`w-full rounded-xl bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron ${
                  errorField === 'pincode' ? 'border-2 border-rose-700' : 'border border-ukBorder'
                }`}
              />
            </div>

            <div className="md:col-span-2 bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3">
              <Building2 className="w-5 h-5 text-ukSaffron shrink-0" aria-hidden="true" />
              <div className="text-sm">
                <span className="text-slate-600">{t.grievance.departmentLabel}: </span>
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
                aria-invalid={errorField === 'citizenName' || undefined}
                aria-describedby={errorField === 'citizenName' ? 'complaint-form-error' : undefined}
                value={formData.citizenName}
                onChange={(e) => {
                  setFormData({ ...formData, citizenName: e.target.value });
                  clearFieldError('citizenName');
                }}
                placeholder={t.grievanceExtra.namePlaceholder}
                className={`w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron ${
                  errorField === 'citizenName' ? 'border-2 border-rose-700' : 'border border-ukBorder'
                }`}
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
                aria-invalid={errorField === 'mobile' || undefined}
                aria-describedby={errorField === 'mobile' ? 'complaint-form-error' : undefined}
                value={formData.mobile}
                onChange={(e) => {
                  setFormData({
                    ...formData,
                    mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                  });
                  clearFieldError('mobile');
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
                  if (!pasted) return;
                  e.preventDefault();
                  setFormData({
                    ...formData,
                    mobile: pasted.length > 10 ? pasted.slice(-10) : pasted,
                  });
                  clearFieldError('mobile');
                }}
                placeholder={t.grievanceExtra.mobilePlaceholder}
                className={`w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron ${
                  errorField === 'mobile' ? 'border-2 border-rose-700' : 'border border-ukBorder'
                }`}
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
                aria-invalid={errorField === 'email' || undefined}
                aria-describedby={errorField === 'email' ? 'complaint-form-error' : undefined}
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value });
                  clearFieldError('email');
                }}
                placeholder={t.grievanceExtra.emailPlaceholder}
                className={`w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron ${
                  errorField === 'email' ? 'border-2 border-rose-700' : 'border border-ukBorder'
                }`}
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
                aria-invalid={errorField === 'address' || undefined}
                aria-describedby={errorField === 'address' ? 'complaint-form-error' : undefined}
                value={formData.address}
                onChange={(e) => {
                  setFormData({ ...formData, address: e.target.value });
                  clearFieldError('address');
                }}
                placeholder={t.grievanceExtra.addressPlaceholder}
                className={`w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron ${
                  errorField === 'address' ? 'border-2 border-rose-700' : 'border border-ukBorder'
                }`}
              />
            </div>
          </div>
        )}

        {/* Step 3: Description, Validated Attachment & Explicit Consent */}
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
                aria-invalid={errorField === 'subject' || errorField === 'subjectOrDesc' || undefined}
                aria-describedby={
                  errorField === 'subject' || errorField === 'subjectOrDesc' ? 'complaint-form-error' : undefined
                }
                value={formData.subject}
                onChange={(e) => {
                  setFormData({ ...formData, subject: e.target.value });
                  clearFieldError('subject');
                }}
                placeholder={t.grievanceExtra.subjectPlaceholder}
                className={`w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron ${
                  errorField === 'subject' || errorField === 'subjectOrDesc'
                    ? 'border-2 border-rose-700'
                    : 'border border-ukBorder'
                }`}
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
                aria-invalid={errorField === 'description' || errorField === 'subjectOrDesc' || undefined}
                aria-describedby={
                  errorField === 'description' || errorField === 'subjectOrDesc'
                    ? 'complaint-form-error'
                    : undefined
                }
                value={formData.description}
                onChange={(e) => {
                  setFormData({ ...formData, description: e.target.value });
                  clearFieldError('description');
                }}
                placeholder={t.grievanceExtra.descriptionPlaceholder}
                className={`w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron ${
                  errorField === 'description' || errorField === 'subjectOrDesc'
                    ? 'border-2 border-rose-700'
                    : 'border border-ukBorder'
                }`}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="complaint-file" className="block text-sm font-bold text-ukNavy">
                {t.grievance.uploadLabel}
              </label>
              <div className="flex items-center gap-3 bg-white border border-dashed border-ukBorder rounded-xl p-3">
                <Upload className="w-5 h-5 text-ukSaffron shrink-0" aria-hidden="true" />
                <input
                  ref={fileInputRef}
                  id="complaint-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  disabled={fileBusy}
                  onChange={handleFileChange}
                  className="text-xs sm:text-sm text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-ukSaffron file:text-xs file:font-bold file:bg-orange-50 file:text-ukSaffron hover:file:bg-orange-100"
                />
              </div>

              {fileError && (
                <p role="alert" className="text-xs font-bold text-rose-800">
                  {fileError}
                </p>
              )}

              {photoAttachment && (
                <div className="flex items-center gap-3 bg-white rounded-xl border border-ukEmerald p-2.5 max-w-md">
                  <img
                    src={photoAttachment.previewUrl}
                    alt={photoAttachment.name}
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0 text-xs">
                    <p className="font-bold text-ukNavy truncate">{photoAttachment.name}</p>
                    <p className="font-mono text-slate-600">{formatFileSize(photoAttachment.sizeBytes)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={clearAttachment}
                    aria-label={t.grievanceExtra.removeFileBtn}
                    className="w-8 h-8 rounded-full bg-rose-100 hover:bg-rose-200 border border-rose-700 text-rose-950 flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {pdfAttachment && (
                <div className="flex items-center justify-between gap-3 bg-amber-50 rounded-xl border border-amber-400 p-2.5 text-xs text-amber-950">
                  <div className="flex items-start gap-2 min-w-0">
                    <FileText className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-mono font-bold truncate">
                        {pdfAttachment.name} ({formatFileSize(pdfAttachment.sizeBytes)})
                      </p>
                      <p className="text-[11px]">{t.grievanceExtra.pdfMetaNote}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearAttachment}
                    aria-label={t.grievanceExtra.removeFileBtn}
                    className="w-7 h-7 rounded-full bg-white border border-amber-700 text-amber-950 flex items-center justify-center shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
              <input
                id="declaration-checkbox"
                type="checkbox"
                checked={formData.declared}
                aria-required="true"
                aria-invalid={errorField === 'declared' || undefined}
                aria-describedby={errorField === 'declared' ? 'complaint-form-error' : undefined}
                onChange={(e) => {
                  setFormData({ ...formData, declared: e.target.checked });
                  clearFieldError('declared');
                }}
                className="mt-1 h-4 w-4 rounded border-ukBorder accent-ukSaffron"
              />
              <span className="font-medium">{t.grievance.declaration} *</span>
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
                setErrorField(null);
                setStep((prev) => prev - 1);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-ukBorder bg-white hover:bg-slate-100 text-ukNavy text-sm font-bold transition-colors"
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
              disabled={fileBusy || submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-sm font-bold shadow-md disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{t.grievance.submitBtn}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
