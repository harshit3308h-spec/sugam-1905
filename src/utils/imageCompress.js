// Client-side image compression helper so citizen photos stay fast on rural hill networks
// and fit comfortably inside IndexedDB (max 1024px edge, JPEG quality 0.78).

const MAX_EDGE_PX = 1024;
const JPEG_QUALITY = 0.78;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function validateImageFile(file) {
  if (!file || !ALLOWED_IMAGE_TYPES.has(file.type)) {
    return { ok: false, reason: 'invalid_type' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: 'file_too_large' };
  }
  return { ok: true };
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image'));
    };
    img.src = objectUrl;
  });
}

export async function compressPhotoFile(file) {
  const check = validateImageFile(file);
  if (!check.ok) {
    return check;
  }

  try {
    const img = await loadImageFromFile(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      return { ok: false, reason: 'invalid_dimensions' };
    }

    const scale = Math.min(1, MAX_EDGE_PX / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, reason: 'canvas_unavailable' };
    }

    // White backing prevents black background if a transparent PNG is uploaded
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Compression failed'));
        },
        'image/jpeg',
        JPEG_QUALITY
      );
    });

    return {
      ok: true,
      blob,
      mimeType: 'image/jpeg',
      width,
      height,
      sizeBytes: blob.size,
    };
  } catch (err) {
    return { ok: false, reason: err?.message || 'compression_error' };
  }
}

export function formatFileSize(bytes = 0) {
  if (!bytes || bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
