// Circular emblem SVG for the Government of Uttarakhand header branding.

import React from 'react';
import { useApp } from '../../context/AppContext';

export default function UttarakhandEmblem({ className = 'w-12 h-12 sm:w-14 sm:h-14 shrink-0' }) {
  const { t } = useApp();

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label={t.common.emblemAlt}
    >
      <circle cx="32" cy="32" r="30" fill="#0F2942" stroke="#BF360C" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="#F47920" strokeWidth="1" strokeDasharray="3 2" />
      {/* Himalayan Peaks */}
      <polygon points="12,42 24,22 33,36 42,20 52,42" fill="#FFFFFF" opacity="0.95" />
      <polygon points="24,22 29,30 20,30" fill="#F47920" />
      <polygon points="42,20 46,28 38,28" fill="#F47920" />
      {/* Sacred Ganga Waves */}
      <path d="M14,45 Q23,41 32,45 T50,45" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M18,50 Q25,47 32,50 T46,50" fill="none" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
      {/* Crest Dot */}
      <circle cx="32" cy="13" r="3.5" fill="#F47920" />
    </svg>
  );
}
