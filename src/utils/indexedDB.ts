import { Track, DeviceConfig, IPodSkin, EQSettings, BackupPackage, BackupItem } from '../types';

const DB_NAME = 'IPod20GBOfflineDB';
const DB_VERSION = 1;
const TRACKS_STORE = 'tracks';
const TRACK_DATA_STORE = 'trackData';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(TRACKS_STORE)) {
        db.createObjectStore(TRACKS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(TRACK_DATA_STORE)) {
        db.createObjectStore(TRACK_DATA_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveTrackToDB(track: Track, audioBlob: Blob): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([TRACKS_STORE, TRACK_DATA_STORE], 'readwrite');

  const metadata = { ...track };
  delete metadata.audioBlob;

  tx.objectStore(TRACKS_STORE).put(metadata);
  tx.objectStore(TRACK_DATA_STORE).put({ id: track.id, blob: audioBlob });

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllTracksFromDB(): Promise<Track[]> {
  const db = await openDB();
  const tx = db.transaction(TRACKS_STORE, 'readonly');
  const store = tx.objectStore(TRACKS_STORE);

  return new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function getTrackAudioBlob(id: string): Promise<Blob | null> {
  const db = await openDB();
  const tx = db.transaction(TRACK_DATA_STORE, 'readonly');
  const store = tx.objectStore(TRACK_DATA_STORE);

  return new Promise((resolve, reject) => {
    const request = store.get(id);
    request.onsuccess = () => {
      if (request.result && request.result.blob) {
        resolve(request.result.blob);
      } else {
        resolve(null);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function deleteTrackFromDB(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([TRACKS_STORE, TRACK_DATA_STORE], 'readwrite');

  tx.objectStore(TRACKS_STORE).delete(id);
  tx.objectStore(TRACK_DATA_STORE).delete(id);

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllTracksFromDB(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([TRACKS_STORE, TRACK_DATA_STORE], 'readwrite');

  tx.objectStore(TRACKS_STORE).clear();
  tx.objectStore(TRACK_DATA_STORE).clear();

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Convert Blob to Base64 String
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert blob to base64'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Convert Base64 data URL to Blob
export function base64ToBlob(base64: string): Blob {
  const arr = base64.split(',');
  const mimeMatch = arr[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'audio/mpeg';
  const bstr = atob(arr[1] || arr[0]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
}

// Full Library & Config Backup Exporter
export async function exportBackupPackage(
  tracks: Track[],
  deviceConfig: DeviceConfig | null,
  skin: IPodSkin,
  eq: EQSettings
): Promise<number> {
  const backupItems: BackupItem[] = [];
  for (const track of tracks) {
    let base64Audio: string | undefined = undefined;
    try {
      const blob = await getTrackAudioBlob(track.id);
      if (blob) {
        base64Audio = await blobToBase64(blob);
      }
    } catch (e) {
      console.warn(`Could not export audio data for ${track.title}:`, e);
    }

    backupItems.push({
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album,
      duration: track.duration,
      sizeMB: track.sizeMB,
      addedAt: track.addedAt,
      coverColor: track.coverColor,
      audioBase64: base64Audio,
    });
  }

  const backupPackage: BackupPackage = {
    version: 1,
    timestamp: Date.now(),
    deviceConfig: deviceConfig || {},
    skin,
    eq,
    tracks: backupItems,
    totalTracks: backupItems.length,
    totalSizeMB: tracks.reduce((acc, t) => acc + t.sizeMB, 0),
  };

  const jsonStr = JSON.stringify(backupPackage, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `iPod-Vault-Backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return backupItems.length;
}

