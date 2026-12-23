import type {
  ActivityAttempt,
  AnswerRecord,
  AppMeta,
  CompanionNote,
  EducatorModuleDraft,
  LeaderboardEntry,
  LearnerProfile,
  LearningReportArchive,
  ProfileBackupPayload,
  UnitProgress,
} from '../models/types';
import { isWithinRetentionWindow, splitExpiredByExpiry } from '../features/reporting/learningArchive';

export const DB_NAME = 'calistung_local_db';
export const DB_VERSION = 3;
const LEGACY_DB_NAME = 'ruangtumbuh_local_db';
const MIGRATION_META_KEY = 'migrated_from_legacy_db';

export const STORES = {
  profiles: 'profiles',
  progress: 'progress',
  attempts: 'attempts',
  answers: 'answers',
  notes: 'notes',
  modules: 'modules',
  meta: 'meta',
  reportArchives: 'reportArchives',
  leaderboard: 'leaderboard',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openExistingLegacyDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    const tryOpen = () => {
      try {
        const req = indexedDB.open(LEGACY_DB_NAME);
        let abortedNew = false;
        req.onupgradeneeded = (event) => {
          if (event.oldVersion === 0) {
            abortedNew = true;
            req.transaction?.abort();
          }
        };
        req.onsuccess = () => {
          if (abortedNew) {
            req.result.close();
            resolve(null);
            return;
          }
          resolve(req.result);
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    };

    const idbWithList = indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{ name?: string }>>;
    };
    if (typeof idbWithList.databases === 'function') {
      void idbWithList
        .databases()
        .then((dbs) => {
          if (dbs.some((entry) => entry.name === LEGACY_DB_NAME)) {
            tryOpen();
          } else {
            resolve(null);
          }
        })
        .catch(() => tryOpen());
    } else {
      tryOpen();
    }
  });
}

async function migrateLegacyDatabaseIfNeeded(db: IDBDatabase): Promise<void> {
  try {
    const checkTx = db.transaction([STORES.meta, STORES.profiles], 'readonly');
    const [marker, existingProfileCount] = await Promise.all([
      txRequest<AppMeta | undefined>(checkTx.objectStore(STORES.meta).get(MIGRATION_META_KEY)),
      txRequest<number>(checkTx.objectStore(STORES.profiles).count()),
    ]);
    if (marker?.value === '1') return;

    const markDone = async () => {
      const tx = db.transaction(STORES.meta, 'readwrite');
      tx.objectStore(STORES.meta).put({ key: MIGRATION_META_KEY, value: '1' });
      await txDone(tx);
    };

    if (existingProfileCount > 0) {
      await markDone();
      return;
    }

    const legacyDb = await openExistingLegacyDatabase();
    if (!legacyDb) {
      await markDone();
      return;
    }

    const storeNames = Object.values(STORES).filter((name) => legacyDb.objectStoreNames.contains(name));
    if (storeNames.length === 0) {
      legacyDb.close();
      await markDone();
      return;
    }

    const snapshot: Array<{ name: string; rows: unknown[] }> = [];
    try {
      const readTx = legacyDb.transaction(storeNames, 'readonly');
      for (const name of storeNames) {
        const rows = await txRequest<unknown[]>(readTx.objectStore(name).getAll());
        snapshot.push({ name, rows });
      }
    } finally {
      legacyDb.close();
    }

    const writeStoreNames = Array.from(new Set([...storeNames, STORES.meta]));
    const writeTx = db.transaction(writeStoreNames, 'readwrite');
    for (const { name, rows } of snapshot) {
      const store = writeTx.objectStore(name);
      for (const row of rows) {
        if (name === STORES.meta && (row as AppMeta)?.key === MIGRATION_META_KEY) continue;
        store.put(row);
      }
    }
    writeTx.objectStore(STORES.meta).put({ key: MIGRATION_META_KEY, value: '1' });
    await txDone(writeTx);
  } catch {
    // Non-fatal: keep new database operational even if legacy probing is restricted
  }
}

export function openDatabase(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error('IndexedDB tidak tersedia pada browser ini.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const oldVersion = event.oldVersion;

      if (oldVersion < 1) {
        if (!db.objectStoreNames.contains(STORES.profiles)) {
          db.createObjectStore(STORES.profiles, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.progress)) {
          const store = db.createObjectStore(STORES.progress, { keyPath: 'id' });
          store.createIndex('by_profile', 'profileId', { unique: false });
          store.createIndex('by_profile_domain', ['profileId', 'domain'], { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.attempts)) {
          const store = db.createObjectStore(STORES.attempts, { keyPath: 'id' });
          store.createIndex('by_profile', 'profileId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.answers)) {
          const store = db.createObjectStore(STORES.answers, { keyPath: 'id' });
          store.createIndex('by_profile', 'profileId', { unique: false });
          store.createIndex('by_attempt', 'attemptId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.notes)) {
          const store = db.createObjectStore(STORES.notes, { keyPath: 'id' });
          store.createIndex('by_profile', 'profileId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.modules)) {
          db.createObjectStore(STORES.modules, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.meta)) {
          db.createObjectStore(STORES.meta, { keyPath: 'key' });
        }
      }
      if (oldVersion < 2) {
        if (!db.objectStoreNames.contains(STORES.reportArchives)) {
          const store = db.createObjectStore(STORES.reportArchives, { keyPath: 'id' });
          store.createIndex('by_profile', 'profileId', { unique: false });
          store.createIndex('by_expiresAt', 'expiresAt', { unique: false });
        }
      }
      if (oldVersion < 3) {
        if (!db.objectStoreNames.contains(STORES.leaderboard)) {
          db.createObjectStore(STORES.leaderboard, { keyPath: 'id' });
        }
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      void migrateLegacyDatabaseIfNeeded(db).then(() => resolve(db));
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Gagal membuka penyimpanan lokal.'));
    };
  });

  return dbPromise;
}

function txRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Operasi penyimpanan gagal.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transaksi penyimpanan gagal.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transaksi penyimpanan dibatalkan.'));
  });
}

export async function getMeta(key: string): Promise<string | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.meta, 'readonly');
  const item = await txRequest<AppMeta | undefined>(tx.objectStore(STORES.meta).get(key));
  return item?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.meta, 'readwrite');
  tx.objectStore(STORES.meta).put({ key, value });
  await txDone(tx);
}

export async function deleteMeta(key: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.meta, 'readwrite');
  tx.objectStore(STORES.meta).delete(key);
  await txDone(tx);
}

export async function listProfiles(): Promise<LearnerProfile[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.profiles, 'readonly');
  const rows = await txRequest<LearnerProfile[]>(tx.objectStore(STORES.profiles).getAll());
  return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function saveProfile(profile: LearnerProfile): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.profiles, 'readwrite');
  tx.objectStore(STORES.profiles).put(profile);
  await txDone(tx);
}

async function getByProfileIndex<T>(storeName: string, profileId: string): Promise<T[]> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const index = tx.objectStore(storeName).index('by_profile');
  return txRequest<T[]>(index.getAll(profileId));
}

export async function listProgressForProfile(profileId: string): Promise<UnitProgress[]> {
  return getByProfileIndex<UnitProgress>(STORES.progress, profileId);
}

export async function listAllProgress(): Promise<UnitProgress[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.progress, 'readonly');
  return txRequest<UnitProgress[]>(tx.objectStore(STORES.progress).getAll());
}

export async function saveProgress(progress: UnitProgress): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.progress, 'readwrite');
  tx.objectStore(STORES.progress).put(progress);
  await txDone(tx);
}

export async function saveAttemptWithAnswers(
  attempt: ActivityAttempt,
  answers: AnswerRecord[],
  progress: UnitProgress,
  profile: LearnerProfile,
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.attempts, STORES.answers, STORES.progress, STORES.profiles],
    'readwrite',
  );
  tx.objectStore(STORES.attempts).put(attempt);
  const ansStore = tx.objectStore(STORES.answers);
  for (const ans of answers) {
    ansStore.put(ans);
  }
  tx.objectStore(STORES.progress).put(progress);
  tx.objectStore(STORES.profiles).put(profile);
  await txDone(tx);
}

export async function listAttemptsForProfile(profileId: string): Promise<ActivityAttempt[]> {
  const rows = await getByProfileIndex<ActivityAttempt>(STORES.attempts, profileId);
  return rows.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

export async function listAllAttempts(): Promise<ActivityAttempt[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.attempts, 'readonly');
  const rows = await txRequest<ActivityAttempt[]>(tx.objectStore(STORES.attempts).getAll());
  return rows.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

export async function listAnswersForProfile(profileId: string): Promise<AnswerRecord[]> {
  return getByProfileIndex<AnswerRecord>(STORES.answers, profileId);
}

export async function listNotesForProfile(profileId: string): Promise<CompanionNote[]> {
  const rows = await getByProfileIndex<CompanionNote>(STORES.notes, profileId);
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveNote(note: CompanionNote): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.notes, 'readwrite');
  tx.objectStore(STORES.notes).put(note);
  await txDone(tx);
}

export async function deleteNote(noteId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.notes, 'readwrite');
  tx.objectStore(STORES.notes).delete(noteId);
  await txDone(tx);
}

export async function listModuleDrafts(): Promise<EducatorModuleDraft[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.modules, 'readonly');
  const rows = await txRequest<EducatorModuleDraft[]>(tx.objectStore(STORES.modules).getAll());
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveModuleDraft(draft: EducatorModuleDraft): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.modules, 'readwrite');
  tx.objectStore(STORES.modules).put(draft);
  await txDone(tx);
}

export async function deleteModuleDraft(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.modules, 'readwrite');
  tx.objectStore(STORES.modules).delete(id);
  await txDone(tx);
}

export async function listReportArchives(): Promise<LearningReportArchive[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.reportArchives, 'readonly');
  const rows = await txRequest<LearningReportArchive[]>(tx.objectStore(STORES.reportArchives).getAll());
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listReportArchivesForProfile(profileId: string): Promise<LearningReportArchive[]> {
  const rows = await getByProfileIndex<LearningReportArchive>(STORES.reportArchives, profileId);
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveReportArchive(archive: LearningReportArchive): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.reportArchives, 'readwrite');
  tx.objectStore(STORES.reportArchives).put(archive);
  await txDone(tx);
}

export async function deleteReportArchive(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.reportArchives, 'readwrite');
  tx.objectStore(STORES.reportArchives).delete(id);
  await txDone(tx);
}

export async function listLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.leaderboard, 'readonly');
  return txRequest<LeaderboardEntry[]>(tx.objectStore(STORES.leaderboard).getAll());
}

export async function saveLeaderboardEntry(entry: LeaderboardEntry): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.leaderboard, 'readwrite');
  tx.objectStore(STORES.leaderboard).put(entry);
  await txDone(tx);
}

export async function deleteLeaderboardEntry(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.leaderboard, 'readwrite');
  tx.objectStore(STORES.leaderboard).delete(id);
  await txDone(tx);
}

export async function clearLeaderboardStore(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.leaderboard, 'readwrite');
  tx.objectStore(STORES.leaderboard).clear();
  await txDone(tx);
}

function deleteKeysByIndexValue(store: IDBObjectStore, indexName: string, value: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const index = store.index(indexName);
    const req = index.openKeyCursor(IDBKeyRange.only(value));
    let count = 0;
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        store.delete(cursor.primaryKey);
        count += 1;
        cursor.continue();
      } else {
        resolve(count);
      }
    };
    req.onerror = () => reject(req.error ?? new Error('Gagal menghapus data terkait.'));
  });
}

function deleteKeysByProfile(store: IDBObjectStore, profileId: string): Promise<void> {
  return deleteKeysByIndexValue(store, 'by_profile', profileId).then(() => undefined);
}

/**
 * Automatically removes report archives and detailed session logs older than 30 days.
 * Keeps `UnitProgress` (mastery, stars, unlocked levels) permanently intact.
 */
export async function pruneExpiredLearningData(
  nowIso: string = new Date().toISOString(),
): Promise<{ deletedArchives: number; deletedAttempts: number; deletedAnswers: number }> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.reportArchives, STORES.attempts, STORES.answers],
    'readwrite',
  );
  const archiveStore = tx.objectStore(STORES.reportArchives);
  const attemptStore = tx.objectStore(STORES.attempts);
  const answerStore = tx.objectStore(STORES.answers);

  const [allArchives, allAttempts] = await Promise.all([
    txRequest<LearningReportArchive[]>(archiveStore.getAll()),
    txRequest<ActivityAttempt[]>(attemptStore.getAll()),
  ]);

  const { expired: expiredArchives } = splitExpiredByExpiry(allArchives, nowIso);
  for (const arc of expiredArchives) {
    archiveStore.delete(arc.id);
  }

  const expiredAttempts = allAttempts.filter((a) => !isWithinRetentionWindow(a.completedAt, nowIso));
  let deletedAnswers = 0;
  for (const att of expiredAttempts) {
    attemptStore.delete(att.id);
    deletedAnswers += await deleteKeysByIndexValue(answerStore, 'by_attempt', att.id);
  }

  await txDone(tx);
  return {
    deletedArchives: expiredArchives.length,
    deletedAttempts: expiredAttempts.length,
    deletedAnswers,
  };
}

export async function deleteProfileCascade(profileId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [
      STORES.profiles,
      STORES.progress,
      STORES.attempts,
      STORES.answers,
      STORES.notes,
      STORES.reportArchives,
      STORES.leaderboard,
    ],
    'readwrite',
  );
  tx.objectStore(STORES.profiles).delete(profileId);
  tx.objectStore(STORES.leaderboard).delete(profileId);
  await Promise.all([
    deleteKeysByProfile(tx.objectStore(STORES.progress), profileId),
    deleteKeysByProfile(tx.objectStore(STORES.attempts), profileId),
    deleteKeysByProfile(tx.objectStore(STORES.answers), profileId),
    deleteKeysByProfile(tx.objectStore(STORES.notes), profileId),
    deleteKeysByProfile(tx.objectStore(STORES.reportArchives), profileId),
  ]);
  await txDone(tx);
}

export async function exportProfileData(profileId: string): Promise<ProfileBackupPayload> {
  const profiles = await listProfiles();
  const profile = profiles.find((p) => p.id === profileId);
  if (!profile) {
    throw new Error('Profil murid tidak ditemukan.');
  }
  const [progress, attempts, answers, notes] = await Promise.all([
    listProgressForProfile(profileId),
    listAttemptsForProfile(profileId),
    listAnswersForProfile(profileId),
    listNotesForProfile(profileId),
  ]);
  return {
    schemaVersion: DB_VERSION,
    app: 'CALISTUNG',
    exportedAt: new Date().toISOString(),
    profile,
    progress,
    attempts,
    answers,
    notes,
  };
}

export async function importProfileData(payload: ProfileBackupPayload): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.profiles, STORES.progress, STORES.attempts, STORES.answers, STORES.notes],
    'readwrite',
  );
  const pid = payload.profile.id;
  await Promise.all([
    deleteKeysByProfile(tx.objectStore(STORES.progress), pid),
    deleteKeysByProfile(tx.objectStore(STORES.attempts), pid),
    deleteKeysByProfile(tx.objectStore(STORES.answers), pid),
    deleteKeysByProfile(tx.objectStore(STORES.notes), pid),
  ]);
  tx.objectStore(STORES.profiles).put(payload.profile);
  for (const item of payload.progress) {
    if (item.profileId === pid) tx.objectStore(STORES.progress).put(item);
  }
  for (const item of payload.attempts) {
    if (item.profileId === pid) tx.objectStore(STORES.attempts).put(item);
  }
  for (const item of payload.answers) {
    if (item.profileId === pid) tx.objectStore(STORES.answers).put(item);
  }
  for (const item of payload.notes) {
    if (item.profileId === pid) tx.objectStore(STORES.notes).put(item);
  }
  await txDone(tx);
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  const storeNames = Object.values(STORES);
  const tx = db.transaction(storeNames, 'readwrite');
  for (const name of storeNames) {
    tx.objectStore(name).clear();
  }
  await txDone(tx);
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
