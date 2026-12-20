// Stylized QR graphic for the WhatsApp 1905 Citizen Bot (shared by Hero and WhatsAppModal).

import React from 'react';
import { useApp } from '../../context/AppContext';

export default function WhatsAppQR({ size = 'w-20 h-20' }) {
  const { t } = useApp();

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${size} bg-white p-1.5 rounded-lg border border-slate-300 shrink-0`}
      role="img"
      aria-label={t.common.whatsappQrAlt}
    >
      <rect width="100" height="100" fill="#FFFFFF" />
      {/* Top-left finder */}
      <rect x="6" y="6" width="24" height="24" fill="none" stroke="#0F2942" strokeWidth="5" />
      <rect x="13" y="13" width="10" height="10" fill="#0F2942" />
      {/* Top-right finder */}
      <rect x="70" y="6" width="24" height="24" fill="none" stroke="#0F2942" strokeWidth="5" />
      <rect x="77" y="13" width="10" height="10" fill="#0F2942" />
      {/* Bottom-left finder */}
      <rect x="6" y="70" width="24" height="24" fill="none" stroke="#0F2942" strokeWidth="5" />
      <rect x="13" y="77" width="10" height="10" fill="#0F2942" />
      {/* Data matrix pattern */}
      <rect x="38" y="8" width="6" height="6" fill="#0F2942" />
      <rect x="50" y="8" width="6" height="12" fill="#0F2942" />
      <rect x="38" y="20" width="12" height="6" fill="#0F2942" />
      <rect x="58" y="22" width="6" height="10" fill="#0F2942" />
      <rect x="8" y="38" width="12" height="6" fill="#0F2942" />
      <rect x="24" y="42" width="8" height="8" fill="#0F2942" />
      <rect x="8" y="52" width="8" height="10" fill="#0F2942" />
      <rect x="22" y="56" width="10" height="6" fill="#0F2942" />
      {/* Center 1905 emerald emblem */}
      <rect x="38" y="38" width="24" height="24" rx="4" fill="#047857" />
      <text x="50" y="53" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold" fontFamily="sans-serif">
        1905
      </text>
      {/* Right & bottom data */}
      <rect x="68" y="38" width="8" height="8" fill="#0F2942" />
      <rect x="82" y="38" width="10" height="6" fill="#0F2942" />
      <rect x="70" y="52" width="14" height="6" fill="#0F2942" />
      <rect x="88" y="50" width="6" height="14" fill="#0F2942" />
      <rect x="38" y="70" width="8" height="8" fill="#0F2942" />
      <rect x="52" y="70" width="10" height="6" fill="#0F2942" />
      <rect x="40" y="84" width="14" height="8" fill="#0F2942" />
      <rect x="60" y="80" width="8" height="12" fill="#0F2942" />
      <rect x="74" y="72" width="10" height="10" fill="#0F2942" />
      <rect x="86" y="84" width="8" height="8" fill="#0F2942" />
    </svg>
  );
}
