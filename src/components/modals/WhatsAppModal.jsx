// WhatsApp 1905 Citizen Bot QR popup.

import React from 'react';
import { X, MessageCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import WhatsAppQR from '../common/WhatsAppQR';

export default function WhatsAppModal({ onClose }) {
  const { setGrievanceTab, scrollToSection } = useApp();

  return (
    <div>
      <div className="bg-ukEmerald text-white px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
          <h3 className="text-lg font-extrabold">Connect on WhatsApp — CM Helpline 1905</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6 flex flex-col sm:flex-row items-center gap-6">
        <WhatsAppQR size="w-40 h-40" />
        <div className="space-y-3 text-sm text-slate-700">
          <h4 className="text-base font-extrabold text-ukNavy">
            Instant 24×7 WhatsApp Citizen Assistant
          </h4>
          <ol className="list-decimal list-inside space-y-1.5">
            <li>Scan the official QR code with your phone camera or WhatsApp.</li>
            <li>Send <strong>&ldquo;Namaste&rdquo;</strong> or <strong>&ldquo;1905&rdquo;</strong> in English, Hindi, Garhwali, Kumaoni, or Jaunsari.</li>
            <li>Register a grievance, upload a site photo, or fetch your Apuni Sarkar certificate PDF directly in chat.</li>
          </ol>
          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                setGrievanceTab('register');
                scrollToSection('grievance-section');
              }}
              className="px-4 py-2 rounded-xl bg-ukEmerald hover:bg-emerald-800 text-white text-xs font-bold"
            >
              File Online Instead
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
