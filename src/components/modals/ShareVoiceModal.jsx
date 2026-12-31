// Share-in-Language modal: asks which language to share, then generates a live `#voice?lang=XX` link,
// genuinely scannable QR code (via `qrcode`), localized WhatsApp link, Copy Link, Native Share, and Open button.

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Share2,
  Copy,
  Check,
  MessageCircle,
  ExternalLink,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LANGUAGES } from '../../data/translations';
import { VOICE_TRANSLATIONS } from '../../data/voiceTranslations';
import {
  buildVoiceShareUrl,
  buildWhatsAppShareUrl,
  isValidLang,
} from '../../utils/shareLink';

export default function ShareVoiceModal({ initialLang, onClose }) {
  const { lang: appLang, t, navigateTo } = useApp();
  const [selectedLang, setSelectedLang] = useState(
    isValidLang(initialLang) ? initialLang : appLang
  );
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const vt = VOICE_TRANSLATIONS[selectedLang] || VOICE_TRANSLATIONS.hi;
  const langMeta = LANGUAGES.find((l) => l.code === selectedLang) || LANGUAGES[1];
  const shareUrl = buildVoiceShareUrl(selectedLang);
  const waText = `${vt.share.whatsappMessage}\n${shareUrl}`;
  const whatsappUrl = buildWhatsAppShareUrl(waText);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    let cancelled = false;

    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F2942',
        light: '#FFFFFF',
      },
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
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const temp = document.createElement('textarea');
        temp.value = shareUrl;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: `SUGAM 1905 — ${vt.pageTitle}`,
        text: vt.share.whatsappMessage,
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleOpenPage = () => {
    onClose();
    navigateTo('voice', { lang: selectedLang });
  };

  return (
    <div>
      <div className="bg-ukNavy text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          <Share2 className="w-5 h-5 text-ukSaffronLight" aria-hidden="true" />
          <h3 id="modal-title" className="text-lg font-extrabold">
            {vt.share.modalTitle}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={vt.closeAria}
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {/* Step 1: Language Picker */}
        <div className="space-y-2.5">
          <p className="text-sm font-extrabold text-ukNavy">
            {vt.share.stepPickLang}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2" role="radiogroup" aria-label={vt.share.stepPickLang}>
            {LANGUAGES.map((item) => {
              const isSelected = selectedLang === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setSelectedLang(item.code);
                    setCopied(false);
                  }}
                  className={`px-3 py-2.5 rounded-xl border-2 text-center transition-all ${
                    isSelected
                      ? 'bg-ukSaffron text-white border-ukSaffron shadow-md font-extrabold'
                      : 'bg-slate-50 hover:bg-orange-50 text-ukNavy border-ukBorder font-bold'
                  }`}
                >
                  <span className="block text-sm leading-tight">{item.native}</span>
                  <span className={`block text-[10px] mt-0.5 ${isSelected ? 'text-orange-100' : 'text-slate-600'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: QR + Share Link + Actions */}
        <div className="space-y-3 pt-2 border-t border-slate-200">
          <p className="text-sm font-extrabold text-ukNavy">
            {vt.share.stepShareOptions}
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-5 bg-slate-50 rounded-2xl border border-slate-200 p-4">
            {/* Scannable QR Code (white quiet zone preserved even in High Contrast) */}
            <div className="shrink-0 text-center space-y-1.5">
              <div className="qr-keep-light bg-white p-2 rounded-xl border-2 border-ukNavy inline-block shadow-sm">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`${vt.share.qrAltPrefix} ${langMeta.label}`}
                    className="w-36 h-36 block"
                  />
                ) : (
                  <div className="w-36 h-36 flex items-center justify-center text-xs text-slate-600">
                    QR...
                  </div>
                )}
              </div>
              <p className="text-[11px] font-semibold text-slate-600 max-w-[170px] leading-snug">
                {vt.share.qrHint}
              </p>
            </div>

            {/* Link + Buttons */}
            <div className="flex-1 w-full space-y-3">
              <div>
                <label
                  htmlFor="voice-share-url"
                  className="block text-xs font-bold text-slate-600 mb-1"
                >
                  {vt.share.previewUrlLabel} ({langMeta.native})
                </label>
                <input
                  id="voice-share-url"
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full rounded-xl border border-ukBorder bg-white px-3 py-2 text-xs font-mono font-bold text-ukNavy"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold shadow-sm"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{vt.share.whatsappBtn}</span>
                  <span className="sr-only"> ({t.common.opensInNewTab})</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition-colors ${
                    copied
                      ? 'bg-emerald-50 border-ukEmerald text-ukEmerald'
                      : 'bg-white hover:bg-slate-100 border-ukNavy text-ukNavy'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{vt.share.copiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{vt.share.copyBtn}</span>
                    </>
                  )}
                </button>

                {canNativeShare && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-700 text-sky-950 text-xs sm:text-sm font-extrabold"
                  >
                    <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{vt.share.nativeShareBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenPage}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-ukSaffron hover:bg-ukSaffronDark text-white text-xs sm:text-sm font-extrabold shadow-sm ${
                    canNativeShare ? '' : 'sm:col-span-2'
                  }`}
                >
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{vt.share.openPageBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
