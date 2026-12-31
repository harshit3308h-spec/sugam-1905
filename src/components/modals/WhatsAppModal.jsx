// Live Official CM Helpline 1905 WhatsApp Bot modal with scannable QR, direct link, number copy, and upgrade notice.

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  MessageCircle,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WHATSAPP_BOT_DISPLAY, WHATSAPP_BOT_URL } from '../../utils/shareLink';
import WhatsAppQR from '../common/WhatsAppQR';

export default function WhatsAppModal({ onClose }) {
  const { t, setGrievanceTab, navigateTo } = useApp();
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);

  const handleCopyNumber = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(WHATSAPP_BOT_DISPLAY);
      } else {
        const temp = document.createElement('textarea');
        temp.value = WHATSAPP_BOT_DISPLAY;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div>
      <div className="bg-ukEmerald text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <h3 id="modal-title" className="text-lg font-extrabold">{t.whatsappModal.title}</h3>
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

      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
          {/* Left: Scannable QR + Official Number Copy */}
          <div className="shrink-0 flex flex-col items-center gap-3">
            <WhatsAppQR size="w-40 h-40 sm:w-44 sm:h-44" />
            <div className="text-center space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                {t.whatsappModal.numberLabel}
              </p>
              <p className="text-sm font-mono font-extrabold text-ukNavy select-all">
                {WHATSAPP_BOT_DISPLAY}
              </p>
              <button
                type="button"
                onClick={handleCopyNumber}
                aria-live="polite"
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border-2 text-xs font-bold transition-colors ${
                  copied
                    ? 'bg-emerald-50 border-ukEmerald text-ukEmerald'
                    : 'bg-white hover:bg-slate-50 border-ukNavy text-ukNavy'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.whatsappModal.copiedNumberBtn}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.whatsappModal.copyNumberBtn}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right: Live Official Instructions + Actions */}
          <div className="flex-1 min-w-0 space-y-3 text-sm text-slate-700 w-full">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-ukEmerald/40 text-ukEmerald text-[11px] font-extrabold uppercase tracking-wide">
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.whatsappModal.liveBadge}</span>
            </span>

            <h4 className="text-base font-extrabold text-ukNavy">
              {t.whatsappModal.heading}
            </h4>

            <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>{t.whatsappModal.step1}</li>
              <li>
                {t.whatsappModal.step2Start}{' '}
                <code className="inline-block px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono font-extrabold text-ukNavy">
                  &ldquo;Hi&rdquo;
                </code>{' '}
                {t.whatsappModal.step2End}
              </li>
              <li>{t.whatsappModal.step3}</li>
            </ol>

            <div className="pt-2 space-y-2">
              <a
                href={WHATSAPP_BOT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-sm font-extrabold shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.whatsappModal.openWhatsAppBtn}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="sr-only"> ({t.common.opensInNewTab})</span>
              </a>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setGrievanceTab('register');
                    navigateTo('home', { scrollTo: 'grievance-section' });
                  }}
                  className="flex-1 px-3.5 py-2 rounded-xl border-2 border-ukNavy bg-white hover:bg-slate-50 text-ukNavy text-xs sm:text-sm font-bold transition-colors"
                >
                  {t.whatsappModal.fileOnlineBtn}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-ukBorder text-slate-700 text-xs sm:text-sm font-bold hover:bg-slate-50 transition-colors shrink-0"
                >
                  {t.common.close}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Notice & Proposed Upgrade Callouts */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-950 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong className="font-extrabold">{t.whatsappModal.disclaimerTitle}:</strong>{' '}
              {t.whatsappModal.disclaimerText}
            </p>
          </div>

          <div className="rounded-xl bg-sky-50 border border-sky-300 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-sky-950 leading-relaxed">
            <Sparkles className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong className="font-extrabold">{t.whatsappModal.upgradeTitle}:</strong>{' '}
              {t.whatsappModal.upgradeText}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
