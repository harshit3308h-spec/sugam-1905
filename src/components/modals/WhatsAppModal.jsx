// WhatsApp 1905 Citizen Bot QR popup.

import React from 'react';
import { X, MessageCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import WhatsAppQR from '../common/WhatsAppQR';

export default function WhatsAppModal({ onClose }) {
  const { t, isDevanagari, setGrievanceTab, navigateTo } = useApp();

  return (
    <div>
      <div className="bg-ukEmerald text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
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

      <div className="p-6 flex flex-col sm:flex-row items-center gap-6">
        <WhatsAppQR size="w-40 h-40" />
        <div className="space-y-3 text-sm text-slate-700">
          <h4 className="text-base font-extrabold text-ukNavy">
            {t.whatsappModal.heading}
          </h4>
          <ol className="list-decimal list-inside space-y-1.5">
            <li>{t.whatsappModal.step1}</li>
            <li>
              {isDevanagari ? (
                <>
                  {t.whatsappModal.step2Start} <strong>&ldquo;नमस्ते&rdquo;</strong>{' '}
                  {t.whatsappModal.step2Or} <strong>&ldquo;1905&rdquo;</strong>{' '}
                  {t.whatsappModal.step2End}
                </>
              ) : (
                <>
                  {t.whatsappModal.step2Start} <strong>&ldquo;Namaste&rdquo;</strong>{' '}
                  {t.whatsappModal.step2Or} <strong>&ldquo;1905&rdquo;</strong>{' '}
                  {t.whatsappModal.step2End}
                </>
              )}
            </li>
            <li>{t.whatsappModal.step3}</li>
          </ol>
          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                setGrievanceTab('register');
                navigateTo('home', { scrollTo: 'grievance-section' });
              }}
              className="px-4 py-2 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-xs font-bold"
            >
              {t.whatsappModal.fileOnlineBtn}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-ukBorder text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              {t.common.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
