// Printable e-Certificate verification & download popup with real scannable QR code (`#cert?id=...`),
// localized Devanagari/English layout, CSS `@media print` A4 output, and localized text summary fallback.

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, ShieldCheck, CheckCircle2, Download, Printer, AlertCircle, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SAMPLE_CERTIFICATES } from '../../data/certificates';
import { buildCertificateVerifyUrl } from '../../utils/shareLink';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { verifyCertificateRemote } from '../../services/apiAdapter';
import UttarakhandEmblem from '../common/UttarakhandEmblem';

const DEFAULT_CERT_ID = 'UK-CERT-2026-7741';

export default function CertificateModal({ initialTab = 'verify', initialCertId = null, onClose }) {
  const { t, isDevanagari } = useApp();
  const normalizedInitialId = initialCertId ? String(initialCertId).trim().toUpperCase() : DEFAULT_CERT_ID;
  const [activeTab, setActiveTab] = useState(initialTab === 'download' ? 'download' : 'verify');
  const [certInput, setCertInput] = useState(normalizedInitialId);
  const [verifiedCert, setVerifiedCert] = useState(() =>
    isSupabaseConfigured && initialCertId ? null : (SAMPLE_CERTIFICATES[normalizedInitialId] || null)
  );
  const [certError, setCertError] = useState(() =>
    isSupabaseConfigured && initialCertId
      ? ''
      : (SAMPLE_CERTIFICATES[normalizedInitialId] ? '' : t.certificateModal.notFound)
  );
  const [downloadedId, setDownloadedId] = useState('');
  const [verifying, setVerifying] = useState(() => Boolean(isSupabaseConfigured && initialCertId));
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!verifiedCert) {
      return undefined;
    }
    const verifyUrl = buildCertificateVerifyUrl(verifiedCert.id);
    QRCode.toDataURL(verifyUrl, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F2942', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [verifiedCert]);

  // Verify deep-linked `#cert?id=...` against Supabase on mount when configured.
  useEffect(() => {
    if (!isSupabaseConfigured || !initialCertId) return undefined;
    let cancelled = false;
    const key = String(initialCertId).trim().toUpperCase();
    verifyCertificateRemote(key)
      .then((res) => {
        if (cancelled) return;
        if (res.status === 'ok' && res.certificate) {
          setVerifiedCert(res.certificate);
        } else if (res.status === 'not_found') {
          setVerifiedCert(null);
          setQrDataUrl('');
          setCertError(t.certificateModal.notFound);
        } else if (res.status === 'rate_limited') {
          setVerifiedCert(null);
          setQrDataUrl('');
          setCertError(
            isDevanagari
              ? 'बहुत अधिक जांच प्रयास। कृपया एक मिनट बाद पुनः प्रयास करें।'
              : 'Too many verification checks. Please wait a minute and try again.'
          );
        } else if (SAMPLE_CERTIFICATES[key]) {
          setVerifiedCert(SAMPLE_CERTIFICATES[key]);
        } else {
          setCertError(t.certificateModal.notFound);
        }
      })
      .finally(() => {
        if (!cancelled) setVerifying(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialCertId, isDevanagari, t.certificateModal.notFound]);

  const handleDownloadCert = (cert) => {
    const hi = isDevanagari && cert.hi ? cert.hi : null;
    const content = [
      '======================================================',
      isDevanagari
        ? '      उत्तराखंड सरकार — अपनी सरकार ई-पोर्टल           '
        : '   GOVERNMENT OF UTTARAKHAND — APUNI SARKAR e-PORTAL  ',
      '======================================================',
      `${t.certificateModal.inputLabel}   : ${cert.id}`,
      `Type             : ${isDevanagari ? cert.hindiType : cert.type}`,
      `${t.certificateModal.holderName}     : ${hi ? hi.holderName : cert.holderName}`,
      `${t.certificateModal.fatherName}    : ${hi ? hi.fatherName : cert.fatherName}`,
      `${t.certificateModal.districtTehsil}: ${hi ? `${hi.district} / ${hi.tehsil}` : `${cert.district} / ${cert.tehsil}`}`,
      `${t.certificateModal.issueDate}       : ${hi ? hi.issueDate : cert.issueDate}`,
      `${t.certificateModal.issuingAuthority}: ${hi ? hi.issuingAuthority : cert.issuingAuthority}`,
      `Status           : ${hi ? hi.status : cert.status}`,
      `Verify Link      : ${buildCertificateVerifyUrl(cert.id)}`,
      '======================================================',
      t.certificateModal.watermark,
    ].join('\n');

    const blob = new Blob([`\uFEFF${content}`], { type: 'text/plain;charset=utf-8' });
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

  const handlePrintPdf = () => {
    window.print();
  };

  const lookupCertificate = async (rawKey) => {
    const key = String(rawKey || '').trim().toUpperCase();
    setCertError('');
    setDownloadedId('');
    if (!key) return;

    if (isSupabaseConfigured) {
      setVerifying(true);
      try {
        const res = await verifyCertificateRemote(key);
        if (res.status === 'ok' && res.certificate) {
          setVerifiedCert(res.certificate);
          return;
        }
        if (res.status === 'not_found') {
          setVerifiedCert(null);
          setQrDataUrl('');
          setCertError(t.certificateModal.notFound);
          return;
        }
        if (res.status === 'rate_limited') {
          setVerifiedCert(null);
          setQrDataUrl('');
          setCertError(
            isDevanagari
              ? 'बहुत अधिक जांच प्रयास। कृपया एक मिनट बाद पुनः प्रयास करें।'
              : 'Too many verification checks. Please wait a minute and try again.'
          );
          return;
        }
      } finally {
        setVerifying(false);
      }
    }

    if (SAMPLE_CERTIFICATES[key]) {
      setVerifiedCert(SAMPLE_CERTIFICATES[key]);
    } else {
      setVerifiedCert(null);
      setQrDataUrl('');
      setCertError(t.certificateModal.notFound);
    }
  };

  const handleVerifyCert = (e) => {
    e.preventDefault();
    lookupCertificate(certInput);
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
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border-2 ${
              !isDownloadMode
                ? 'bg-ukEmerald text-white border-ukEmerald underline underline-offset-4 decoration-2'
                : 'bg-slate-100 text-ukNavy border-ukBorder hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t.certificateModal.tabVerify}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('download')}
            aria-pressed={isDownloadMode}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border-2 ${
              isDownloadMode
                ? 'bg-ukSaffron text-white border-ukSaffron underline underline-offset-4 decoration-2'
                : 'bg-slate-100 text-ukNavy border-ukBorder hover:bg-slate-200'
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
              certError ? 'border-2 border-rose-700' : 'border border-ukBorder'
            }`}
          />
          <button
            type="submit"
            disabled={verifying}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-sm font-bold shrink-0 disabled:opacity-60"
          >
            {verifying && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{isDownloadMode ? t.certificateModal.btnFetch : t.certificateModal.btnVerify}</span>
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
                  lookupCertificate(id);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono font-bold border ${
                  isSelected
                    ? 'bg-ukSaffron text-white border-ukSaffron'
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
          <div className="space-y-4">
            {/* Printable Certificate Card */}
            <div
              id="printable-certificate"
              className="relative overflow-hidden rounded-2xl border-2 border-ukEmerald bg-white p-5 sm:p-6 space-y-4 shadow-sm"
            >
              {/* Official-style Header */}
              <div className="flex items-center gap-3 border-b-2 border-ukNavy/15 pb-3">
                <UttarakhandEmblem className="w-12 h-12 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ukSaffron">
                    {t.govTitle} • Apuni Sarkar
                  </p>
                  <h4 className="text-base font-extrabold text-ukNavy leading-snug">
                    {isDevanagari ? verifiedCert.hindiType : verifiedCert.type}
                  </h4>
                  <p className="text-xs text-slate-600">
                    {isDevanagari ? verifiedCert.type : verifiedCert.hindiType}
                  </p>
                </div>
                <span className="font-mono text-xs font-extrabold text-ukNavy bg-slate-50 px-2.5 py-1 rounded border border-ukBorder shrink-0">
                  {verifiedCert.id}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 justify-between items-start">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm flex-1 w-full">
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
                  <div className="sm:col-span-2">
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ukEmerald bg-emerald-50 border border-ukEmerald px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{certHi ? certHi.status : verifiedCert.status}</span>
                    </span>
                  </div>
                </div>

                {/* Scannable Verification QR */}
                {verifiedCert && qrDataUrl && (
                  <div className="shrink-0 flex flex-col items-center gap-1 self-center sm:self-start">
                    <div className="qr-keep-light bg-white p-1.5 rounded-lg border-2 border-ukNavy/30">
                      <img
                        src={qrDataUrl}
                        alt={`${t.certificateModal.qrVerifyCaption}: ${verifiedCert.id}`}
                        className="w-24 h-24 block"
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-600 text-center max-w-[110px] leading-tight">
                      {t.certificateModal.qrVerifyCaption}
                    </span>
                  </div>
                )}
              </div>

              {/* Prototype Watermark Footer */}
              <div className="pt-2.5 border-t border-dashed border-slate-300 text-center">
                <p className="text-[10px] font-extrabold tracking-widest uppercase text-amber-800">
                  {t.certificateModal.watermark}
                </p>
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

            <div className="flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => handleDownloadCert(verifiedCert)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-ukNavy bg-white hover:bg-slate-50 text-ukNavy text-xs sm:text-sm font-bold"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{t.certificateModal.downloadBtn}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-xs sm:text-sm font-bold shadow-sm"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>{t.certificateModal.printBtn}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
