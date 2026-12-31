// Safe local download link for PDF attachments persisted in browser IndexedDB.
// Cleans up object URLs on unmount/change and falls back cleanly if unavailable on another device.

import React, { useEffect, useState } from 'react';
import { FileText, Download } from 'lucide-react';
import { getPdfClip } from '../../utils/voiceStorage';
import { formatFileSize } from '../../utils/imageCompress';

export default function PdfAttachmentLink({
  pdfId = null,
  fileName = 'document.pdf',
  sizeBytes = 0,
  label = 'Download PDF',
  unavailableLabel = 'PDF unavailable on this device.',
}) {
  const [loaded, setLoaded] = useState({ id: '', url: null, status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    let createdUrl = null;

    async function load() {
      if (!pdfId) {
        setLoaded({ id: '', url: null, status: 'missing' });
        return;
      }
      try {
        const stored = await getPdfClip(pdfId);
        if (cancelled) return;
        if (!stored?.blob) {
          setLoaded({ id: pdfId, url: null, status: 'missing' });
          return;
        }
        createdUrl = URL.createObjectURL(stored.blob);
        setLoaded({ id: pdfId, url: createdUrl, status: 'ready' });
      } catch {
        if (!cancelled) setLoaded({ id: pdfId, url: null, status: 'missing' });
      }
    }

    load();
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [pdfId]);

  if (!pdfId) return null;
  const status = loaded.id === pdfId ? loaded.status : 'loading';
  const url = loaded.id === pdfId ? loaded.url : null;

  if (status === 'loading') return null;

  if (status === 'missing') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-300 px-2.5 py-1.5 text-xs text-amber-950">
        <FileText className="w-3.5 h-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>{unavailableLabel}</span>
      </span>
    );
  }

  return (
    <a
      href={url}
      download={fileName || 'document.pdf'}
      className="inline-flex items-center gap-2 rounded-xl border-2 border-ukBorder hover:border-ukSaffron bg-white px-3 py-2 text-xs font-extrabold text-ukNavy hover:text-ukSaffron shadow-sm transition-colors"
    >
      <FileText className="w-4 h-4 text-ukSaffron shrink-0" aria-hidden="true" />
      <span className="max-w-[180px] truncate">{fileName || label}</span>
      {sizeBytes > 0 && <span className="font-mono text-[11px] font-bold text-slate-600">({formatFileSize(sizeBytes)})</span>}
      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </a>
  );
}
