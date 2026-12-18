import type {
  HandwritingProfile,
  ScannedDocument,
  SubjectCategory,
  VaultBackupPayload,
} from '../types/document';
import { INITIAL_DOCUMENTS, INITIAL_PROFILE, INITIAL_SUBJECTS } from './seedData';

const DB_NAME = 'so-quet-offline-vault';
const DB_VERSION = 1;
const STORE_KV = 'kv_store';

const KEYS = {
  SUBJECTS: 'subjects',
  DOCUMENTS: 'documents',
  PROFILE: 'handwriting_profile',
  INITIALIZED: 'initialized_v1',
} as const;

const LS_PREFIX = 'so_quet_fallback_';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  if (!db) {
    try {
      const raw = localStorage.getItem(LS_PREFIX + key);
      return raw ? (JSON.parse(raw) as T) : undefined;
    } catch {
      return undefined;
    }
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) {
    try {
      localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
    } catch {
      // Ignore quota errors in fallback mode
    }
    return;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface VaultState {
  subjects: SubjectCategory[];
  documents: ScannedDocument[];
  profile: HandwritingProfile;
}

export async function loadVaultState(): Promise<VaultState> {
  const initialized = await idbGet<boolean>(KEYS.INITIALIZED);

  if (!initialized) {
    await idbSet(KEYS.SUBJECTS, INITIAL_SUBJECTS);
    await idbSet(KEYS.DOCUMENTS, INITIAL_DOCUMENTS);
    await idbSet(KEYS.PROFILE, INITIAL_PROFILE);
    await idbSet(KEYS.INITIALIZED, true);
    return {
      subjects: INITIAL_SUBJECTS,
      documents: INITIAL_DOCUMENTS,
      profile: INITIAL_PROFILE,
    };
  }

  const [subjects, documents, profile] = await Promise.all([
    idbGet<SubjectCategory[]>(KEYS.SUBJECTS),
    idbGet<ScannedDocument[]>(KEYS.DOCUMENTS),
    idbGet<HandwritingProfile>(KEYS.PROFILE),
  ]);

  return {
    subjects: subjects && subjects.length > 0 ? subjects : INITIAL_SUBJECTS,
    documents: documents ?? [],
    profile: profile ?? INITIAL_PROFILE,
  };
}

export async function saveSubjects(subjects: SubjectCategory[]): Promise<void> {
  await idbSet(KEYS.SUBJECTS, subjects);
}

export async function saveDocuments(documents: ScannedDocument[]): Promise<void> {
  await idbSet(KEYS.DOCUMENTS, documents);
}

export async function saveProfile(profile: HandwritingProfile): Promise<void> {
  await idbSet(KEYS.PROFILE, profile);
}

export function createBackupPayload(state: VaultState): VaultBackupPayload {
  return {
    version: 1,
    exportedAt: Date.now(),
    subjects: state.subjects,
    documents: state.documents,
    profile: state.profile,
  };
}

export function parseBackupPayload(jsonText: string): VaultState {
  const parsed = JSON.parse(jsonText) as Partial<VaultBackupPayload>;
  if (
    !parsed ||
    !Array.isArray(parsed.subjects) ||
    !Array.isArray(parsed.documents) ||
    !parsed.profile ||
    !Array.isArray(parsed.profile.rules)
  ) {
    throw new Error('Tệp sao lưu không đúng định dạng Sổ Quét (.json).');
  }
  return {
    subjects: parsed.subjects,
    documents: parsed.documents,
    profile: parsed.profile,
  };
}
