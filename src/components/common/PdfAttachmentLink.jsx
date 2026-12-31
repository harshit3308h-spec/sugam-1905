// Safe local download link for PDF attachments persisted in browser IndexedDB.
// Cleans up object URLs on unmount/change and falls back cleanly if unavailable on another device.

import React, { useEffect, useState } from 'react';
import { FileText, Download } from 'lucide-react';
import { getPdfClip } from '../../utils/voiceStorage';
import { formatFileSize } from '../../utils/imageCompress';
import { getSignedMediaUrl } from '../../services/apiAdapter';

export default function PdfAttachmentLink({
  pdfId = null,
  pdfPath = null,
  pdfUrl: directPdfUrl = null,
  fileName = 'document.pdf',
  sizeBytes = 0,
  label = 'Download PDF',
  unavailableLabel = 'PDF unavailable on this device.',
}) {
  const sourceKey = `${directPdfUrl || ''}:${pdfPath || ''}:${pdfId || ''}`;
  const [loaded, setLoaded] = useState({ key: '', url: null, status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    let createdUrl = null;

    async function load() {
      if (directPdfUrl) {
        setLoaded({ key: sourceKey, url: directPdfUrl, status: 'ready' });
        return;
      }
      if (!pdfId && !pdfPath) {
        setLoaded({ key: sourceKey, url: null, status: 'missing' });
        return;
      }
      try {
        if (pdfId) {
          const stored = await getPdfClip(pdfId);
          if (cancelled) return;
          if (stored?.blob) {
            createdUrl = URL.createObjectURL(stored.blob);
            setLoaded({ key: sourceKey, url: createdUrl, status: 'ready' });
            return;
          }
        }
        if (pdfPath) {
          const signed = await getSignedMediaUrl(pdfPath);
          if (cancelled) return;
          if (signed) {
            setLoaded({ key: sourceKey, url: signed, status: 'ready' });
            return;
          }
        }
        setLoaded({ key: sourceKey, url: null, status: 'missing' });
      } catch {
        if (!cancelled) setLoaded({ key: sourceKey, url: null, status: 'missing' });
      }
    }

    load();
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [sourceKey, directPdfUrl, pdfPath, pdfId]);

  if (!pdfId && !pdfPath && !directPdfUrl) return null;
  const status = loaded.key === sourceKey ? loaded.status : 'loading';
  const url = loaded.key === sourceKey ? loaded.url : null;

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
