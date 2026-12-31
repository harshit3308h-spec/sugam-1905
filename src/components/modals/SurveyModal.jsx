// 1–5 star citizen satisfaction survey popup (saves entries to localStorage via AppContext).

import React, { useState } from 'react';
import { X, CheckCircle2, Star, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function SurveyModal({ complaintId, onClose }) {
  const { t, addSurvey, complaints, reopenComplaint } = useApp();
  const [rating, setRating] = useState(5);
  const [surveyComment, setSurveyComment] = useState('');
  const [surveySubmitted, setSurveySubmitted] = useState(false);
  const [reopenedNow, setReopenedNow] = useState(false);

  const matchedComplaint = complaintId
    ? complaints.find((c) => c.id === complaintId)
    : null;
  const canOfferReopen = Boolean(
    surveySubmitted && rating <= 2 && matchedComplaint?.stage === 4 && !reopenedNow
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    addSurvey({
      complaintId: complaintId || 'PORTAL-GENERAL',
      rating,
      comment: surveyComment.trim(),
      date: new Date().toISOString(),
    });
    setSurveySubmitted(true);
    setSurveyComment('');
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
            {canOfferReopen && (
              <div className="rounded-xl bg-amber-50 border border-amber-400 p-3 space-y-2 text-xs text-amber-950">
                <p className="font-bold">{t.grievanceExtra.surveyReopenHint}</p>
                <button
                  type="button"
                  onClick={() => {
                    reopenComplaint(complaintId, surveyComment.trim() || 'Citizen rated resolution 1–2 stars.');
                    setReopenedNow(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ukSaffron hover:bg-ukSaffronDark text-white font-bold"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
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
              className="w-full py-3 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white font-bold text-sm"
            >
              {t.surveyModal.submitPrefix ? `${t.surveyModal.submitPrefix} ` : ''}
              {rating}
              {t.surveyModal.submitSuffix}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
