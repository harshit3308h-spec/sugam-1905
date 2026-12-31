// Optional extras panel extracted from VoiceRecordStep Review screen:
// Compressed photo capture/gallery upload, GPS location pin, and 3-icon urgency selector.

import React from 'react';
import {
  Camera,
  ImagePlus,
  MapPin,
  X,
  Home,
  Users,
  AlertTriangle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { formatFileSize } from '../../utils/imageCompress';

export default function VoiceExtrasPanel({
  photoRecommended,
  photoData,
  photoBusy,
  photoError,
  cameraInputRef,
  galleryInputRef,
  onPhotoSelected,
  onRemovePhoto,
  locationData,
  locating,
  locationError,
  onCaptureLocation,
  onRemoveLocation,
  urgency,
  onChangeUrgency,
  vt,
}) {
  return (
    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
      <p className="text-xs font-extrabold uppercase tracking-wider text-ukNavy">
        {vt.record.extrasHeading}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Optional Photo Block */}
        <div
          className={`rounded-2xl p-3 border-2 space-y-2.5 ${
            photoRecommended ? 'bg-amber-50 border-amber-400' : 'bg-white border-ukBorder'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ukNavy">
              <Camera className="w-4 h-4 text-ukSaffron shrink-0" aria-hidden="true" />
              <span>{vt.record.photoLabel}</span>
            </span>
            {photoRecommended && !photoData && (
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-200 text-amber-950">
                {vt.record.photoRecommended}
              </span>
            )}
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={onPhotoSelected}
            className="hidden"
            data-testid="voice-camera-input"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={onPhotoSelected}
            className="hidden"
            data-testid="voice-gallery-input"
          />

          {photoData ? (
            <div className="flex items-center gap-3 bg-white rounded-xl border border-ukEmerald p-2">
              <img
                src={photoData.previewUrl}
                alt={vt.record.photoLabel}
                className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ukEmerald">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{vt.record.photoLabel}</span>
                </span>
                <span className="block text-[11px] font-mono font-bold text-slate-600">
                  {formatFileSize(photoData.sizeBytes)}
                </span>
              </div>
              <button
                type="button"
                onClick={onRemovePhoto}
                aria-label={vt.record.photoRemoveAria}
                className="w-9 h-9 rounded-full bg-rose-100 hover:bg-rose-200 border border-rose-700 text-rose-950 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => cameraInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-ukNavy hover:bg-ukNavyDark text-white text-xs font-extrabold shadow-sm disabled:opacity-60"
              >
                {photoBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Camera className="w-4 h-4 text-ukSaffronLight" aria-hidden="true" />
                )}
                <span>{photoBusy ? vt.record.photoCompressing : vt.record.takePhotoBtn}</span>
              </button>
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-ukBorder text-ukNavy text-xs font-bold shrink-0"
              >
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
                <span>{vt.record.galleryBtn}</span>
              </button>
            </div>
          )}

          {photoError && (
            <p role="alert" className="text-[11px] font-bold text-rose-800">
              {photoError}
            </p>
          )}
        </div>

        {/* Optional GPS Location Block */}
        <div className="rounded-2xl p-3 border-2 border-ukBorder bg-white space-y-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ukNavy">
            <MapPin className="w-4 h-4 text-ukEmerald shrink-0" aria-hidden="true" />
            <span>{vt.record.locationLabel}</span>
          </span>

          {locationData ? (
            <div className="flex items-center justify-between gap-2 bg-emerald-50 rounded-xl border border-ukEmerald px-3 py-2">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ukEmerald">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{vt.record.locationAdded}</span>
                </span>
                <span className="block text-[11px] font-mono font-bold text-slate-700 truncate">
                  {locationData.lat.toFixed(4)}, {locationData.lng.toFixed(4)}
                  {locationData.accuracyM > 0 ? ` (±${locationData.accuracyM}m)` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={onRemoveLocation}
                aria-label={vt.record.locationRemoveAria}
                className="w-8 h-8 rounded-full bg-white hover:bg-rose-100 border border-rose-700 text-rose-950 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={locating}
              onClick={onCaptureLocation}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-ukEmerald text-emerald-950 text-xs font-extrabold disabled:opacity-60"
            >
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <MapPin className="w-4 h-4 text-ukEmerald" aria-hidden="true" />
              )}
              <span>{locating ? vt.record.locatingBtn : vt.record.addLocationBtn}</span>
            </button>
          )}

          {locationError && (
            <p role="alert" className="text-[11px] font-bold text-rose-800">
              {locationError}
            </p>
          )}
        </div>
      </div>

      {/* 3-Icon Urgency Picker */}
      <div className="space-y-2">
        <p className="text-xs font-extrabold text-ukNavy">{vt.record.urgencyLabel}</p>
        <div role="radiogroup" aria-label={vt.record.urgencyLabel} className="grid grid-cols-3 gap-2">
          {[
            {
              id: 'one',
              label: vt.record.urgencyOne,
              Icon: Home,
              activeClass: 'bg-sky-100 border-sky-700 text-sky-950 ring-2 ring-sky-700/30',
              iconColor: 'text-sky-800',
            },
            {
              id: 'many',
              label: vt.record.urgencyMany,
              Icon: Users,
              activeClass: 'bg-amber-100 border-amber-600 text-amber-950 ring-2 ring-amber-600/30',
              iconColor: 'text-amber-800',
            },
            {
              id: 'urgent',
              label: vt.record.urgencyUrgent,
              Icon: AlertTriangle,
              activeClass: 'bg-rose-100 border-rose-700 text-rose-950 ring-2 ring-rose-700/30',
              iconColor: 'text-rose-800',
            },
          ].map(({ id, label, Icon, activeClass, iconColor }) => {
            const active = urgency === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeUrgency(id)}
                className={`rounded-xl border-2 px-2 py-2.5 flex flex-col items-center justify-center gap-1 text-center text-xs font-extrabold transition-all ${
                  active ? activeClass : 'bg-white border-ukBorder text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? iconColor : 'text-slate-600'}`} aria-hidden="true" />
                <span className="leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
