// e-Certificate verification and download popup (honors `initialTab`: 'verify' or 'download').

import React, { useState } from 'react';
import { X, ShieldCheck, CheckCircle2, Download, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SAMPLE_CERTIFICATES } from '../../data/certificates';

const DEFAULT_CERT_ID = 'UK-CERT-2026-7741';

export default function CertificateModal({ initialTab = 'verify', onClose }) {
  const { t, isDevanagari } = useApp();
  const [activeTab, setActiveTab] = useState(initialTab === 'download' ? 'download' : 'verify');
  const [certInput, setCertInput] = useState(DEFAULT_CERT_ID);
  const [verifiedCert, setVerifiedCert] = useState(SAMPLE_CERTIFICATES[DEFAULT_CERT_ID]);
  const [certError, setCertError] = useState('');
  const [downloadedId, setDownloadedId] = useState('');

  const handleDownloadCert = (cert) => {
    const content = [
      '======================================================',
      '   GOVERNMENT OF UTTARAKHAND — APUNI SARKAR e-PORTAL  ',
      '======================================================',
      `Certificate ID   : ${cert.id}`,
      `Certificate Type : ${cert.type} (${cert.hindiType})`,
      `Citizen Name     : ${cert.holderName}`,
      `Father's Name    : ${cert.fatherName}`,
      `District / Tehsil: ${cert.district} / ${cert.tehsil}`,
      `Issue Date       : ${cert.issueDate}`,
      `Issuing Authority: ${cert.issuingAuthority}`,
      `Verification     : ${cert.status}`,
      '======================================================',
      'Digitally Verified via SUGAM 1905 Citizen Portal',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${cert.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadedId(cert.id);
  };

  const handleVerifyCert = (e) => {
    e.preventDefault();
    setCertError('');
    setDownloadedId('');
    const key = certInput.trim().toUpperCase();
    if (SAMPLE_CERTIFICATES[key]) {
      setVerifiedCert(SAMPLE_CERTIFICATES[key]);
    } else {
      setVerifiedCert(null);
      setCertError(t.certificateModal.notFound);
    }
  };

  const isDownloadMode = activeTab === 'download';
  const certHi = isDevanagari && verifiedCert?.hi ? verifiedCert.hi : null;

  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          {isDownloadMode ? (
            <Download className="w-5 h-5 text-ukSaffronLight" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-emerald-400" aria-hidden="true" />
          )}
          <h3 id="modal-title" className="text-lg font-extrabold">
            {isDownloadMode ? t.certificateModal.titleDownload : t.certificateModal.titleVerify}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.closeModal}
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        {/* Mode Switcher Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('verify')}
            aria-pressed={!isDownloadMode}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border-2 transition-colors ${
              !isDownloadMode
                ? 'bg-ukEmerald text-white border-ukEmerald underline underline-offset-4 decoration-2'
                : 'bg-slate-100 text-ukNavy border-slate-500 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t.certificateModal.tabVerify}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('download')}
            aria-pressed={isDownloadMode}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border-2 transition-colors ${
              isDownloadMode
                ? 'bg-ukSaffron text-white border-ukSaffron underline underline-offset-4 decoration-2'
                : 'bg-slate-100 text-ukNavy border-slate-500 hover:bg-slate-200'
            }`}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{t.certificateModal.tabDownload}</span>
          </button>
        </div>

        <p className="text-xs text-slate-600">
          {isDownloadMode ? t.certificateModal.descDownload : t.certificateModal.descVerify}
        </p>

        <form onSubmit={handleVerifyCert} className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="certificate-id-input" className="sr-only">
            {t.certificateModal.inputLabel}
          </label>
          <input
            id="certificate-id-input"
            type="text"
            aria-invalid={Boolean(certError) || undefined}
            aria-describedby={certError ? 'cert-verify-error' : undefined}
            value={certInput}
            onChange={(e) => {
              setCertInput(e.target.value);
              if (certError) setCertError('');
            }}
            placeholder={t.certificateModal.inputPlaceholder}
            className={`flex-1 rounded-xl bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-600 focus:border-ukSaffron ${
              certError ? 'border-2 border-rose-700' : 'border border-slate-500'
            }`}
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-sm font-bold shrink-0"
          >
            {isDownloadMode ? t.certificateModal.btnFetch : t.certificateModal.btnVerify}
          </button>
        </form>

        {/* Clickable Sample Certificate ID Chips */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-600">{t.certificateModal.sampleIds}</span>
          {Object.keys(SAMPLE_CERTIFICATES).map((id) => {
            const isSelected = verifiedCert?.id === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setCertInput(id);
                  setVerifiedCert(SAMPLE_CERTIFICATES[id]);
                  setCertError('');
                  setDownloadedId('');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono font-bold border transition-colors ${
                  isSelected
                    ? 'bg-ukSaffron text-white border-ukSaffron underline underline-offset-2'
                    : 'bg-orange-50 text-ukSaffron border-ukSaffron hover:bg-orange-100'
                }`}
              >
                {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>{id}</span>
              </button>
            );
          })}
        </div>

        {certError && (
          <div
            id="cert-verify-error"
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border-2 border-rose-700 text-rose-900 text-sm font-semibold flex items-start gap-2.5"
          >
            <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>{t.common.errorPrefix}</strong> {certError}
            </span>
          </div>
        )}

        {verifiedCert && (
          <div className="rounded-2xl border-2 border-ukEmerald bg-emerald-50/40 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-emerald-200 pb-3">
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ukEmerald bg-emerald-100 px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{certHi ? certHi.status : verifiedCert.status}</span>
                </span>
                <h4 className="text-base font-extrabold text-ukNavy mt-1.5">
                  {isDevanagari ? verifiedCert.hindiType : verifiedCert.type}
                </h4>
                <p className="text-xs text-slate-600">
                  {isDevanagari ? verifiedCert.type : verifiedCert.hindiType}
                </p>
              </div>
              <span className="font-mono text-xs font-extrabold text-ukNavy bg-white px-2.5 py-1 rounded border border-slate-500">
                {verifiedCert.id}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-600 block">{t.certificateModal.holderName}</span>
                <strong className="text-ukNavy">{certHi ? certHi.holderName : verifiedCert.holderName}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-600 block">{t.certificateModal.fatherName}</span>
                <strong className="text-ukNavy">{certHi ? certHi.fatherName : verifiedCert.fatherName}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-600 block">{t.certificateModal.districtTehsil}</span>
                <strong className="text-ukNavy">
                  {certHi
                    ? `${certHi.district} / ${certHi.tehsil}`
                    : `${verifiedCert.district} / ${verifiedCert.tehsil}`}
                </strong>
              </div>
              <div>
                <span className="text-xs text-slate-600 block">{t.certificateModal.issueDate}</span>
                <strong className="text-ukNavy">{certHi ? certHi.issueDate : verifiedCert.issueDate}</strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-slate-600 block">{t.certificateModal.issuingAuthority}</span>
                <strong className="text-ukNavy">
                  {certHi ? certHi.issuingAuthority : verifiedCert.issuingAuthority}
                </strong>
              </div>
            </div>

            {downloadedId && (
              <p
                role="status"
                className="text-xs font-bold text-ukEmerald bg-white px-3 py-2 rounded-lg border-2 border-ukEmerald flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {t.certificateModal.downloadSuccessPrefix} {downloadedId}.txt{' '}
                  {t.certificateModal.downloadSuccessSuffix}
                </span>
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleDownloadCert(verifiedCert)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-sm font-bold shadow-sm"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{t.certificateModal.downloadBtn}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
