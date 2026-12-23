import type { GradeLevel, LeaderboardEntry } from '../src/models/types';

export const MAX_LEADERBOARD_ENTRIES = 200;
export const MAX_TOMBSTONES = 500;
export const LEADERBOARD_SCHEMA_VERSION = 1;

export interface SharedLeaderboardState {
  version: number;
  entries: LeaderboardEntry[];
  /** Map of profileId -> ISO deletion timestamp to stop stale devices resurrecting deleted rows. */
  deletedIds: Record<string, string>;
  /** ISO timestamp of the latest full reset performed from Panel Pendamping. */
  resetAt: string | null;
  updatedAt: string;
}

export interface SharedLeaderboardResponse extends SharedLeaderboardState {
  shared: boolean;
  reason?: 'kv_unbound' | 'ok';
}

export function createEmptySharedState(nowIso: string = new Date().toISOString()): SharedLeaderboardState {
  return {
    version: LEADERBOARD_SCHEMA_VERSION,
    entries: [],
    deletedIds: {},
    resetAt: null,
    updatedAt: nowIso,
  };
}

function clampInt(value: unknown, min: number, max: number, fallback = min): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function clampNullablePct(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function safeIso(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return fallback;
  return new Date(parsed).toISOString();
}

export function isValidProfileId(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 1 || trimmed.length > 80) return false;
  return /^[a-zA-Z0-9._:-]+$/.test(trimmed);
}

/**
 * Strictly validates and sanitizes a client-submitted LeaderboardEntry payload.
 * Returns null if required identifiers are missing or invalid.
 */
export function sanitizeLeaderboardEntry(
  raw: unknown,
  fallbackNowIso: string = new Date().toISOString(),
): LeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawId = obj.profileId ?? obj.id;
  if (!isValidProfileId(rawId)) return null;
  const profileId = rawId.trim();

  const rawNick = typeof obj.nickname === 'string' ? obj.nickname.trim() : '';
  const nickname = (rawNick || 'Sahabat Belajar').slice(0, 32);

  const gradeNum = clampInt(obj.gradeLevel, 1, 6, 1) as GradeLevel;
  const gender = obj.gender === 'girl' ? 'girl' : 'boy';
  const rawAvatar = typeof obj.avatarId === 'string' ? obj.avatarId.trim().slice(0, 32) : '';
  const avatarId = rawAvatar || gender;

  const totalUnits = clampInt(obj.totalUnits, 1, 500, 18);
  const readingMastered = clampInt(obj.readingMastered, 0, totalUnits, 0);
  const writingMastered = clampInt(obj.writingMastered, 0, totalUnits, 0);
  const numeracyMastered = clampInt(obj.numeracyMastered, 0, totalUnits, 0);
  const masteredCount = clampInt(
    obj.masteredCount,
    0,
    totalUnits,
    Math.min(totalUnits, readingMastered + writingMastered + numeracyMastered),
  );

  return {
    id: profileId,
    profileId,
    nickname,
    gradeLevel: gradeNum,
    gender,
    avatarId,
    points: clampInt(obj.points, 0, 10_000_000, 0),
    level: clampInt(obj.level, 1, 10_000, 1),
    totalStars: clampInt(obj.totalStars, 0, 2_000, 0),
    masteredCount,
    totalUnits,
    avgAccuracy: clampInt(obj.avgAccuracy, 0, 100, 0),
    bestAccuracy: clampInt(obj.bestAccuracy, 0, 100, 0),
    readingMastered,
    writingMastered,
    numeracyMastered,
    readingAvg: clampNullablePct(obj.readingAvg),
    writingAvg: clampNullablePct(obj.writingAvg),
    numeracyAvg: clampNullablePct(obj.numeracyAvg),
    sessionsCompleted: clampInt(obj.sessionsCompleted, 0, 100_000, 0),
    totalMinutesActive: clampInt(obj.totalMinutesActive, 0, 1_000_000, 0),
    updatedAt: safeIso(obj.updatedAt, fallbackNowIso),
  };
}

export function normalizeSharedState(
  raw: unknown,
  nowIso: string = new Date().toISOString(),
): SharedLeaderboardState {
  if (!raw || typeof raw !== 'object') {
    return createEmptySharedState(nowIso);
  }
  const obj = raw as Record<string, unknown>;
  const entriesRaw = Array.isArray(obj.entries) ? obj.entries : [];
  const entries: LeaderboardEntry[] = [];
  const seen = new Set<string>();
  for (const item of entriesRaw) {
    const clean = sanitizeLeaderboardEntry(item, nowIso);
    if (!clean || seen.has(clean.profileId)) continue;
    seen.add(clean.profileId);
    entries.push(clean);
  }

  const deletedIds: Record<string, string> = {};
  if (obj.deletedIds && typeof obj.deletedIds === 'object') {
    const rawDel = obj.deletedIds as Record<string, unknown>;
    const pairs = Object.entries(rawDel)
      .filter(([k, v]) => isValidProfileId(k) && typeof v === 'string' && !Number.isNaN(Date.parse(v)))
      .sort((a, b) => Date.parse(String(b[1])) - Date.parse(String(a[1])))
      .slice(0, MAX_TOMBSTONES);
    for (const [k, v] of pairs) {
      deletedIds[k] = new Date(Date.parse(String(v))).toISOString();
    }
  }

  const resetAt =
    typeof obj.resetAt === 'string' && !Number.isNaN(Date.parse(obj.resetAt))
      ? new Date(Date.parse(obj.resetAt)).toISOString()
      : null;

  return {
    version: typeof obj.version === 'number' && Number.isFinite(obj.version) ? Math.max(1, Math.round(obj.version)) : 1,
    entries: trimAndSortEntries(entries),
    deletedIds,
    resetAt,
    updatedAt: safeIso(obj.updatedAt, nowIso),
  };
}

function mergeTwoEntries(existing: LeaderboardEntry, incoming: LeaderboardEntry): LeaderboardEntry {
  const existingMs = Date.parse(existing.updatedAt) || 0;
  const incomingMs = Date.parse(incoming.updatedAt) || 0;
  const fresher = incomingMs >= existingMs ? incoming : existing;
  const older = incomingMs >= existingMs ? existing : incoming;

  const points = Math.max(existing.points, incoming.points);
  const readingMastered = Math.max(existing.readingMastered, incoming.readingMastered);
  const writingMastered = Math.max(existing.writingMastered, incoming.writingMastered);
  const numeracyMastered = Math.max(existing.numeracyMastered, incoming.numeracyMastered);
  const masteredCount = Math.max(
    existing.masteredCount,
    incoming.masteredCount,
    readingMastered + writingMastered + numeracyMastered,
  );
  const sessionsCompleted = Math.max(existing.sessionsCompleted, incoming.sessionsCompleted);
  const avgAccuracy = fresher.sessionsCompleted > 0 || fresher.avgAccuracy > 0
    ? fresher.avgAccuracy
    : older.avgAccuracy;

  return {
    id: fresher.profileId,
    profileId: fresher.profileId,
    nickname: fresher.nickname,
    gradeLevel: fresher.gradeLevel,
    gender: fresher.gender,
    avatarId: fresher.avatarId,
    points,
    level: Math.max(existing.level, incoming.level),
    totalStars: Math.max(existing.totalStars, incoming.totalStars),
    masteredCount: Math.min(Math.max(existing.totalUnits, incoming.totalUnits), masteredCount),
    totalUnits: Math.max(existing.totalUnits, incoming.totalUnits),
    avgAccuracy,
    bestAccuracy: Math.max(existing.bestAccuracy, incoming.bestAccuracy),
    readingMastered,
    writingMastered,
    numeracyMastered,
    readingAvg: fresher.readingAvg ?? older.readingAvg,
    writingAvg: fresher.writingAvg ?? older.writingAvg,
    numeracyAvg: fresher.numeracyAvg ?? older.numeracyAvg,
    sessionsCompleted,
    totalMinutesActive: Math.max(existing.totalMinutesActive, incoming.totalMinutesActive),
    updatedAt: incomingMs >= existingMs ? incoming.updatedAt : existing.updatedAt,
  };
}

function trimAndSortEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.masteredCount !== a.masteredCount) return b.masteredCount - a.masteredCount;
      if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
      if (b.avgAccuracy !== a.avgAccuracy) return b.avgAccuracy - a.avgAccuracy;
      return a.nickname.localeCompare(b.nickname, 'id');
    })
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

function isBlockedByResetOrDelete(
  entry: LeaderboardEntry,
  deletedIds: Record<string, string>,
  resetAt: string | null,
): boolean {
  const entryMs = Date.parse(entry.updatedAt) || 0;
  if (resetAt) {
    const resetMs = Date.parse(resetAt) || 0;
    if (entryMs <= resetMs) return true;
  }
  const deletedIso = deletedIds[entry.profileId];
  if (deletedIso) {
    const deletedMs = Date.parse(deletedIso) || 0;
    if (entryMs <= deletedMs) return true;
  }
  return false;
}

/**
 * Applies a batch of upserts onto the shared leaderboard state.
 * Respects deletion tombstones and reset timestamps so stale offline phones
 * never resurrect removed students or pre-reset scores.
 */
export function applyBatchUpsert(
  state: SharedLeaderboardState,
  rawEntries: unknown[],
  nowIso: string = new Date().toISOString(),
): { state: SharedLeaderboardState; accepted: number } {
  const map = new Map(state.entries.map((e) => [e.profileId, e]));
  const nextDeleted = { ...state.deletedIds };
  let accepted = 0;

  for (const raw of rawEntries.slice(0, 50)) {
    const clean = sanitizeLeaderboardEntry(raw, nowIso);
    if (!clean) continue;
    if (isBlockedByResetOrDelete(clean, nextDeleted, state.resetAt)) {
      continue;
    }
    // If entry timestamp is strictly newer than a previous deletion, lift the tombstone.
    if (nextDeleted[clean.profileId]) {
      delete nextDeleted[clean.profileId];
    }
    const existing = map.get(clean.profileId);
    map.set(clean.profileId, existing ? mergeTwoEntries(existing, clean) : clean);
    accepted += 1;
  }

  return {
    state: {
      version: accepted > 0 ? state.version + 1 : state.version,
      entries: trimAndSortEntries(Array.from(map.values())),
      deletedIds: nextDeleted,
      resetAt: state.resetAt,
      updatedAt: accepted > 0 ? nowIso : state.updatedAt,
    },
    accepted,
  };
}

export function applyEntryDelete(
  state: SharedLeaderboardState,
  profileId: string,
  nowIso: string = new Date().toISOString(),
): SharedLeaderboardState {
  if (!isValidProfileId(profileId)) return state;
  const id = profileId.trim();
  const nextDeleted: Record<string, string> = { ...state.deletedIds, [id]: nowIso };
  const trimmedDeleted = Object.fromEntries(
    Object.entries(nextDeleted)
      .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))
      .slice(0, MAX_TOMBSTONES),
  );
  return {
    version: state.version + 1,
    entries: state.entries.filter((e) => e.profileId !== id),
    deletedIds: trimmedDeleted,
    resetAt: state.resetAt,
    updatedAt: nowIso,
  };
}

export function applyResetAll(
  state: SharedLeaderboardState,
  nowIso: string = new Date().toISOString(),
): SharedLeaderboardState {
  return {
    version: state.version + 1,
    entries: [],
    deletedIds: {},
    resetAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Pure client-side merge between local IndexedDB leaderboard entries and
 * the canonical shared server state. Returns:
 * - `entries`: unified sorted list to display & persist locally
 * - `toUpload`: local entries that are newer or missing on the server
 * - `toDeleteLocal`: local profileIds invalidated by server tombstones/reset
 */
export function mergeSharedAndLocalLeaderboard(
  localEntries: LeaderboardEntry[],
  remote: SharedLeaderboardState,
): {
  entries: LeaderboardEntry[];
  toUpload: LeaderboardEntry[];
  toDeleteLocal: string[];
} {
  const remoteMap = new Map(remote.entries.map((e) => [e.profileId, e]));
  const mergedMap = new Map(remote.entries.map((e) => [e.profileId, e]));
  const toUpload: LeaderboardEntry[] = [];
  const toDeleteLocal: string[] = [];

  for (const local of localEntries) {
    if (isBlockedByResetOrDelete(local, remote.deletedIds, remote.resetAt)) {
      toDeleteLocal.push(local.profileId);
      continue;
    }
    const existing = remoteMap.get(local.profileId);
    if (!existing) {
      mergedMap.set(local.profileId, local);
      toUpload.push(local);
      continue;
    }
    const merged = mergeTwoEntries(existing, local);
    mergedMap.set(local.profileId, merged);

    const localIsAhead =
      local.points > existing.points ||
      local.masteredCount > existing.masteredCount ||
      local.totalStars > existing.totalStars ||
      local.sessionsCompleted > existing.sessionsCompleted ||
      local.nickname !== existing.nickname ||
      local.gradeLevel !== existing.gradeLevel ||
      local.avatarId !== existing.avatarId;

    if (localIsAhead && Date.parse(local.updatedAt) >= Date.parse(existing.updatedAt)) {
      toUpload.push(merged);
    }
  }

  return {
    entries: trimAndSortEntries(Array.from(mergedMap.values())),
    toUpload,
    toDeleteLocal,
  };
}
