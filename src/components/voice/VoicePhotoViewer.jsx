// Shared photo thumbnail + click-to-zoom lightbox viewer for IndexedDB citizen photos.
// Cleans up object URLs cleanly on unmount/change and supports Escape key to close the lightbox.

import React, { useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ImageOff } from 'lucide-react';
import { getPhotoClip } from '../../utils/voiceStorage';
import { formatFileSize } from '../../utils/imageCompress';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import { getSignedMediaUrl } from '../../services/apiAdapter';

export default function VoicePhotoViewer({
  photoId = null,
  photoPath = null,
  photoUrl: directPhotoUrl = null,
  blob = null,
  sizeBytes = 0,
  vt,
  compact = false,
}) {
  const sourceKey = `${directPhotoUrl || ''}:${photoPath || ''}:${photoId || ''}:${blob ? 'blob' : ''}`;
  const [loaded, setLoaded] = useState({ key: '', url: null, status: 'loading' });
  const [isZoomed, setIsZoomed] = useState(false);
  const lightboxRef = useRef(null);

  useDialogA11y(isZoomed, () => setIsZoomed(false), lightboxRef);

  useEffect(() => {
    let cancelled = false;
    let createdUrl = null;

    async function load() {
      try {
        if (directPhotoUrl) {
          setLoaded({ key: sourceKey, url: directPhotoUrl, status: 'ready' });
          setIsZoomed(false);
          return;
        }
        let sourceBlob = blob;
        if (!sourceBlob && photoId) {
          const stored = await getPhotoClip(photoId);
          if (stored?.blob) sourceBlob = stored.blob;
        }
        if (!sourceBlob && photoPath) {
          const signed = await getSignedMediaUrl(photoPath);
          if (cancelled) return;
          if (signed) {
            setLoaded({ key: sourceKey, url: signed, status: 'ready' });
            setIsZoomed(false);
            return;
          }
        }
        if (cancelled) return;
        if (!sourceBlob) {
          setLoaded({ key: sourceKey, url: null, status: 'missing' });
          setIsZoomed(false);
          return;
        }
        createdUrl = URL.createObjectURL(sourceBlob);
        setLoaded({ key: sourceKey, url: createdUrl, status: 'ready' });
        setIsZoomed(false);
      } catch {
        if (!cancelled) {
          setLoaded({ key: sourceKey, url: null, status: 'missing' });
          setIsZoomed(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [sourceKey, directPhotoUrl, photoPath, photoId, blob]);

  const status = loaded.key === sourceKey ? loaded.status : 'loading';
  const photoUrl = loaded.key === sourceKey ? loaded.url : null;

  if (status === 'loading') return null;

  if (status === 'missing') {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-300 px-2.5 py-1.5 text-xs text-amber-950">
        <ImageOff className="w-3.5 h-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>{vt?.care?.photoUnavailable || 'Photo unavailable on this device.'}</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsZoomed(true)}
        className="group relative inline-flex items-center gap-2.5 rounded-xl border-2 border-ukBorder hover:border-ukSaffron bg-white p-1.5 pr-3 text-left shadow-sm transition-colors"
      >
        <img
          src={photoUrl}
          alt={vt?.care?.photoAttachedLabel || 'Citizen photo'}
          className={`${compact ? 'w-14 h-14' : 'w-16 h-16'} rounded-lg object-cover border border-slate-200 shrink-0`}
        />
        <div className="min-w-0 space-y-0.5">
          <span className="block text-xs font-extrabold text-ukNavy group-hover:text-ukSaffron">
            {vt?.care?.photoAttachedLabel || 'Citizen Photo'}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
            <ZoomIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{vt?.care?.photoZoomHint || 'Tap to enlarge'}</span>
            {sizeBytes > 0 && <span>• {formatFileSize(sizeBytes)}</span>}
          </span>
        </div>
      </button>

      {isZoomed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={vt?.care?.photoAttachedLabel || 'Citizen photo'}
          onClick={() => setIsZoomed(false)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            ref={lightboxRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full bg-white rounded-2xl p-2 shadow-2xl border-2 border-ukSaffron focus:outline-none"
          >
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              aria-label={vt?.care?.closePhotoBtn || 'Close Photo'}
              className="absolute top-3 right-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-xs font-extrabold shadow-md"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>{vt?.care?.closePhotoBtn || 'Close Photo'}</span>
            </button>
            <img
              src={photoUrl}
              alt={vt?.care?.photoAttachedLabel || 'Citizen photo'}
              className="w-full max-h-[80vh] object-contain rounded-xl bg-slate-100"
            />
          </div>
        </div>
      )}
    </>
  );
}
