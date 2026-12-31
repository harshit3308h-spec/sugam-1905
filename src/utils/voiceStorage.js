// IndexedDB wrapper for persisting recorded citizen voice complaint audio blobs offline.
// Falls back gracefully when IndexedDB is unavailable (e.g., restricted private browsing).

const DB_NAME = 'sugam_1905_voice_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'audioClips';

function openVoiceDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
      };
      resolve(db);
    };
    request.onblocked = () => reject(new Error('IndexedDB upgrade blocked by another tab'));
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveAudioClip(id, blob, meta = {}) {
  try {
    const db = await openVoiceDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        id,
        blob,
        mimeType: meta.mimeType || blob?.type || 'audio/webm',
        durationSec: meta.durationSec || 0,
        createdAt: meta.createdAt || new Date().toISOString(),
      });
      tx.oncomplete = () => {
        db.close();
        resolve({ ok: true });
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Failed to save audio clip'));
      };
    });
  } catch (err) {
    return { ok: false, reason: err?.message || 'storage_error' };
  }
}

export async function getAudioClip(id) {
  if (!id) return null;
  try {
    const db = await openVoiceDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error || new Error('Failed to read audio clip'));
      };
    });
  } catch {
    return null;
  }
}

export async function deleteAudioClip(id) {
  if (!id) return { ok: true };
  try {
    const db = await openVoiceDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve({ ok: true });
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Failed to delete audio clip'));
      };
    });
  } catch (err) {
    return { ok: false, reason: err?.message || 'storage_error' };
  }
}

// Photo clips reuse the same IndexedDB object store with `voice-photo-...` keys
// so existing v1 databases never require a blocking schema upgrade.
export async function savePhotoClip(id, blob, meta = {}) {
  return saveAudioClip(id, blob, {
    ...meta,
    kind: 'photo',
    mimeType: meta.mimeType || blob?.type || 'image/jpeg',
  });
}

export async function getPhotoClip(id) {
  return getAudioClip(id);
}

export async function deletePhotoClip(id) {
  return deleteAudioClip(id);
}

// PDF attachments reuse the same v1 object store with `form-pdf-...` keys (zero schema upgrade).
export async function savePdfClip(id, blob, meta = {}) {
  return saveAudioClip(id, blob, {
    ...meta,
    kind: 'pdf',
    fileName: meta.fileName || blob?.name || 'document.pdf',
    mimeType: 'application/pdf',
  });
}

export async function getPdfClip(id) {
  return getAudioClip(id);
}

export async function deletePdfClip(id) {
  return deleteAudioClip(id);
}

export async function clearAllMediaClips() {
  try {
    const db = await openVoiceDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      tx.oncomplete = () => {
        db.close();
        resolve({ ok: true });
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Failed to clear media clips'));
      };
    });
  } catch (err) {
    return { ok: false, reason: err?.message || 'storage_error' };
  }
}
