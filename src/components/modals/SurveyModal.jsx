// 1–5 star citizen satisfaction survey popup:
// Persists to Supabase via rate-limited Edge Function when configured (with offline fallback)
// and verifies remote re-open/escalation on 1–2★ ratings instead of silently mutating local state.

import React, { useState } from 'react';
import { X, CheckCircle2, Star, RotateCcw, Loader2, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { reopenComplaintRemote } from '../../services/apiAdapter';

export default function SurveyModal({
  complaintId,
  verifiedLast4 = '',
  isDemoSample = false,
  onClose,
}) {
  const { t, isDevanagari, addSurvey, complaints, reopenComplaint, applyRemoteComplaintUpdate } = useApp();
  const [rating, setRating] = useState(5);
  const [surveyComment, setSurveyComment] = useState('');
  const [submittedComment, setSubmittedComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [surveySubmitted, setSurveySubmitted] = useState(false);
  const [surveySynced, setSurveySynced] = useState(false);
  const [surveyError, setSurveyError] = useState('');
  const [last4Input, setLast4Input] = useState(verifiedLast4);
  const [reopenBusy, setReopenBusy] = useState(false);
  const [reopenError, setReopenError] = useState('');
  const [reopenedNow, setReopenedNow] = useState(false);

  const matchedComplaint = complaintId
    ? complaints.find((c) => c.id === complaintId)
    : null;
  const effectiveIsSample = isDemoSample || Boolean(matchedComplaint?.isDemoSample);
  const needsSurveyLast4 = Boolean(
    isSupabaseConfigured &&
      complaintId &&
      String(complaintId).toUpperCase() !== 'PORTAL-GENERAL' &&
      !effectiveIsSample
  );
  const canOfferReopen = Boolean(
    surveySubmitted &&
      rating <= 2 &&
      matchedComplaint?.stage === 4 &&
      !reopenedNow &&
      !(isSupabaseConfigured && effectiveIsSample)
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSurveyError('');
    const digits = last4Input.replace(/\D/g, '').slice(0, 4);
    if (needsSurveyLast4 && digits.length !== 4) {
      setSurveyError(
        isDevanagari
          ? 'कृपया सत्यापन हेतु मोबाइल नंबर के अंतिम 4 अंक दर्ज करें।'
          : 'Please enter the last 4 digits of your registered mobile number to submit feedback.'
      );
      return;
    }
    setSubmitting(true);
    const cleanComment = surveyComment.trim();
    try {
      const res = await addSurvey({
        complaintId: complaintId || 'PORTAL-GENERAL',
        rating,
        comment: cleanComment,
        last4: needsSurveyLast4 ? digits : undefined,
        date: new Date().toISOString(),
      });
      if (res?.rejected) {
        setSurveyError(
          res.reason === 'rate_limited'
            ? (isDevanagari
                ? 'बहुत अधिक प्रतिक्रियाएं भेजी गईं। कृपया बाद में पुनः प्रयास करें।'
                : 'Too many feedback submissions. Please try again later.')
            : (isDevanagari
                ? `सर्वर ने प्रतिक्रिया अस्वीकार की (${res.reason || 'error'})।`
                : `Could not submit feedback (${res.reason || 'error'}).`)
        );
        return;
      }
      setSubmittedComment(cleanComment);
      setSurveySynced(Boolean(res?.synced));
      setSurveySubmitted(true);
      setSurveyComment('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopenFromSurvey = async () => {
    setReopenError('');
    const reason = submittedComment || 'Citizen rated resolution 1–2 stars.';
    if (isSupabaseConfigured && matchedComplaint?.synced && !effectiveIsSample) {
      const digits = last4Input.replace(/\D/g, '').slice(0, 4);
      if (digits.length !== 4) {
        setReopenError(
          isDevanagari
            ? 'कृपया सत्यापन हेतु मोबाइल नंबर के अंतिम 4 अंक दर्ज करें।'
            : 'Please enter the last 4 digits of your registered mobile to re-open.'
        );
        return;
      }
      setReopenBusy(true);
      try {
        const res = await reopenComplaintRemote(complaintId, digits, reason);
        if (res.status === 'ok' && res.complaint) {
          applyRemoteComplaintUpdate(res.complaint);
          setReopenedNow(true);
          return;
        }
        setReopenError(
          isDevanagari
            ? `सर्वर पर शिकायत पुनः नहीं खोली जा सकी (${res.error || res.status || 'error'})।`
            : `Could not re-open complaint on server (${res.error || res.status || 'error'}).`
        );
      } finally {
        setReopenBusy(false);
      }
      return;
    }
    reopenComplaint(complaintId, reason);
    setReopenedNow(true);
  };

  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <h3 id="modal-title" className="text-lg font-extrabold">{t.surveyModal.title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.closeModal}
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6">
        {surveySubmitted ? (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 className="w-12 h-12 text-ukEmerald mx-auto" aria-hidden="true" />
            <h4 className="text-lg font-extrabold text-ukNavy">{t.surveyModal.thankYouTitle}</h4>
            <p className="text-sm text-slate-600">
              {t.surveyModal.recordedPrefix} {rating}{t.surveyModal.recordedSuffix}
            </p>
            {isSupabaseConfigured && (
              <p className={`text-xs font-bold ${surveySynced ? 'text-ukEmerald' : 'text-amber-800'}`}>
                {surveySynced
                  ? (isDevanagari ? '✓ क्लाउड पर सहेजी गई' : '✓ Saved to cloud database')
                  : (isDevanagari ? 'ऑफ़लाइन — स्थानीय रूप से सहेजी गई' : 'Offline — saved locally in this browser')}
              </p>
            )}
            {canOfferReopen && (
              <div className="rounded-xl bg-amber-50 border border-amber-400 p-3 space-y-2 text-xs text-amber-950">
                <p className="font-bold">{t.grievanceExtra.surveyReopenHint}</p>
                {isSupabaseConfigured && matchedComplaint?.synced && !verifiedLast4 && (
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    aria-label={t.grievanceExtra.verifyLast4Label}
                    value={last4Input}
                    onChange={(e) => setLast4Input(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={t.grievanceExtra.verifyLast4Placeholder}
                    className="w-40 mx-auto block rounded-lg border border-amber-600 bg-white px-3 py-1.5 text-center font-mono text-xs text-ukNavy"
                  />
                )}
                {reopenError && (
                  <p role="alert" className="font-bold text-rose-800">
                    {reopenError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={reopenBusy}
                  onClick={handleReopenFromSurvey}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ukSaffron hover:bg-ukSaffronDark text-white font-bold disabled:opacity-60"
                >
                  {reopenBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{t.grievanceExtra.reopenBtn}</span>
                </button>
              </div>
            )}
            {reopenedNow && (
              <p role="status" className="text-xs font-bold text-ukEmerald">
                {t.grievanceExtra.reopenDoneNote}
              </p>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-ukNavy text-white text-sm font-bold"
            >
              {t.surveyModal.doneBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <p className="text-sm text-slate-600">
              {t.surveyModal.promptPrefix}
              {complaintId ? ` (${t.surveyModal.promptFor} ${complaintId})` : ''}?
            </p>
            {surveyError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 border border-rose-400 text-rose-900 text-xs font-bold flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
                <span>{surveyError}</span>
              </div>
            )}
            <div className="space-y-2">
              <div
                role="radiogroup"
                aria-label={t.surveyModal.title}
                className="flex items-center justify-center gap-2 py-2"
              >
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    role="radio"
                    aria-checked={num === rating}
                    onClick={() => setRating(num)}
                    aria-label={`${t.surveyModal.rateLabel} ${num} ${t.surveyModal.outOfFive}`}
                    className={`p-1.5 rounded-lg border transition-transform hover:scale-110 ${
                      num === rating ? 'border-amber-700 bg-amber-50' : 'border-transparent'
                    }`}
                  >
                    <Star
                      className={`w-9 h-9 ${
                        num <= rating ? 'text-amber-700 fill-amber-700' : 'text-slate-500'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
              <p className="text-center text-xs font-bold text-ukNavy">
                {t.surveyModal.selectedRatingLabel} {rating} / 5
              </p>
            </div>
            {needsSurveyLast4 && !verifiedLast4 && (
              <div>
                <label htmlFor="survey-last4" className="block text-sm font-bold text-ukNavy mb-1">
                  {t.grievanceExtra.verifyLast4Label} *
                </label>
                <input
                  id="survey-last4"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={last4Input}
                  onChange={(e) => {
                    setLast4Input(e.target.value.replace(/\D/g, '').slice(0, 4));
                    if (surveyError) setSurveyError('');
                  }}
                  placeholder={t.grievanceExtra.verifyLast4Placeholder}
                  className="w-48 rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
                />
              </div>
            )}
            <div>
              <label htmlFor="survey-comment" className="block text-sm font-bold text-ukNavy mb-1">
                {t.surveyModal.commentLabel}
              </label>
              <textarea
                id="survey-comment"
                rows={3}
                value={surveyComment}
                onChange={(e) => setSurveyComment(e.target.value)}
                placeholder={t.surveyModal.commentPlaceholder}
                className="w-full rounded-xl border border-ukBorder bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white font-bold text-sm disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {t.surveyModal.submitPrefix ? `${t.surveyModal.submitPrefix} ` : ''}
                {rating}
                {t.surveyModal.submitSuffix}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
