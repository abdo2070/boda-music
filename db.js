// Offline IndexedDB storage for BODA MUSIC (isolated per Google account!)
// Owner account preserves the original 'boda_music_offline_v1' DB so existing phone & PC downloads stay 100% intact.
const LEGACY_OWNER_DB = 'boda_music_offline_v1';
const DB_VERSION = 1;
const STORE_TRACKS = 'tracks';

let currentDbName = LEGACY_OWNER_DB;

function sanitizeEmailForDb(email = '') {
  return String(email || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 80);
}

export function setStorageUser(user) {
  if (!user || !user.email) {
    currentDbName = null;
    return;
  }
  if (user.isOwner) {
    currentDbName = LEGACY_OWNER_DB;
  } else {
    currentDbName = `boda_music_offline_u_${sanitizeEmailForDb(user.email)}`;
  }
}

function openDB() {
  if (!currentDbName) {
    return Promise.resolve(null);
  }
  const dbName = currentDbName;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        const store = db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
        store.createIndex('downloadedAt', 'downloadedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineTrack(record) {
  const db = await openDB();
  if (!db) return record;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    tx.objectStore(STORE_TRACKS).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getOfflineTrack(id) {
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readonly');
    const req = tx.objectStore(STORE_TRACKS).get(String(id));
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllOfflineTracks() {
  const db = await openDB();
  if (!db) return [];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readonly');
    const req = tx.objectStore(STORE_TRACKS).getAll();
    req.onsuccess = () => {
      const items = req.result || [];
      items.sort((a, b) => (b.downloadedAt || 0) - (a.downloadedAt || 0));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteOfflineTrack(id) {
  const db = await openDB();
  if (!db) return true;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    tx.objectStore(STORE_TRACKS).delete(String(id));
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}
