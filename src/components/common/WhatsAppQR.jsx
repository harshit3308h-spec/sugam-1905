// Scannable vector QR code for the official CM Helpline 1905 WhatsApp Bot (shared by Hero and WhatsAppModal).

import React from 'react';
import QRCode from 'qrcode';
import { useApp } from '../../context/AppContext';
import { WHATSAPP_BOT_URL } from '../../utils/shareLink';

const QR_MARGIN = 2;
const QR_DATA = QRCode.create(WHATSAPP_BOT_URL, { errorCorrectionLevel: 'M' });
const MODULE_COUNT = QR_DATA.modules.size;
const VIEWBOX_SIZE = MODULE_COUNT + QR_MARGIN * 2;

const QR_PATH_D = (() => {
  const parts = [];
  for (let row = 0; row < MODULE_COUNT; row += 1) {
    for (let col = 0; col < MODULE_COUNT; col += 1) {
      if (QR_DATA.modules.get(row, col)) {
        parts.push(`M${col + QR_MARGIN},${row + QR_MARGIN}h1v1h-1z`);
      }
    }
  }
  return parts.join('');
})();

export default function WhatsAppQR({ size = 'w-24 h-24' }) {
  const { t } = useApp();

  return (
    <div className="qr-keep-light bg-white p-1.5 rounded-lg border-2 border-ukNavy/20 shrink-0 shadow-sm">
      <svg
        viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
        shapeRendering="crispEdges"
        className={`${size} block`}
        role="img"
        aria-label={t.common.whatsappQrAlt}
      >
        <rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill="#FFFFFF" />
        <path d={QR_PATH_D} fill="#0F2942" />
      </svg>
    </div>
  );
}
