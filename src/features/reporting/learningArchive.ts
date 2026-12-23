import type { ActivityAttempt, DomainId } from '../../models/types';

export const RETENTION_DAYS = 30;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const RETENTION_MS = RETENTION_DAYS * MS_PER_DAY;

function toValidTimestamp(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function getRetentionCutoffIso(nowIso: string = new Date().toISOString()): string {
  const nowMs = toValidTimestamp(nowIso) ?? Date.now();
  return new Date(nowMs - RETENTION_MS).toISOString();
}

export function getExpiryIso(createdAtIso: string): string {
  const createdMs = toValidTimestamp(createdAtIso) ?? Date.now();
  return new Date(createdMs + RETENTION_MS).toISOString();
}

export function isWithinRetentionWindow(
  timestampIso: string | null | undefined,
  nowIso: string = new Date().toISOString(),
): boolean {
  const ts = toValidTimestamp(timestampIso);
  const nowMs = toValidTimestamp(nowIso) ?? Date.now();
  if (ts === null) return false;
  return nowMs - ts <= RETENTION_MS;
}

/**
 * Returns remaining retention days (0..30) relative to `nowIso`.
 * Accepts either the record's `expiresAt` or `createdAt` (use `computeDaysUntilExpiry` for `expiresAt`).
 */
export function computeDaysRemaining(
  createdAtIso: string | null | undefined,
  nowIso: string = new Date().toISOString(),
): number {
  const ts = toValidTimestamp(createdAtIso);
  const nowMs = toValidTimestamp(nowIso) ?? Date.now();
  if (ts === null) return 0;
  const remainingMs = ts + RETENTION_MS - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.min(RETENTION_DAYS, Math.ceil(remainingMs / MS_PER_DAY));
}

export function computeDaysUntilExpiry(
  expiresAtIso: string | null | undefined,
  nowIso: string = new Date().toISOString(),
): number {
  const expMs = toValidTimestamp(expiresAtIso);
  const nowMs = toValidTimestamp(nowIso) ?? Date.now();
  if (expMs === null) return 0;
  const remainingMs = expMs - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.min(RETENTION_DAYS, Math.ceil(remainingMs / MS_PER_DAY));
}

export function splitExpiredByExpiry<T extends { expiresAt: string }>(
  items: ReadonlyArray<T>,
  nowIso: string = new Date().toISOString(),
): { active: T[]; expired: T[] } {
  const nowMs = toValidTimestamp(nowIso) ?? Date.now();
  const active: T[] = [];
  const expired: T[] = [];
  for (const item of items) {
    const expMs = toValidTimestamp(item.expiresAt);
    if (expMs !== null && expMs > nowMs) active.push(item);
    else expired.push(item);
  }
  return { active, expired };
}

export function splitExpiredByTimestamp<T>(
  items: ReadonlyArray<T>,
  getIso: (item: T) => string,
  nowIso: string = new Date().toISOString(),
): { active: T[]; expired: T[] } {
  const active: T[] = [];
  const expired: T[] = [];
  for (const item of items) {
    if (isWithinRetentionWindow(getIso(item), nowIso)) active.push(item);
    else expired.push(item);
  }
  return { active, expired };
}

export function toLocalDateKey(iso: string): string {
  const ms = toValidTimestamp(iso);
  if (ms === null) return '0000-00-00';
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function slugifyFilenamePart(raw: string, fallback = 'murid'): string {
  const cleaned = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || fallback;
}

export function buildArchiveFileName(nickname: string, gradeLevel: number, dateKey: string): string {
  const safeNick = slugifyFilenamePart(nickname, 'Murid');
  return `Laporan_Calistung_${safeNick}_Kls${gradeLevel}_${dateKey}.xlsx`;
}

export function buildAllLearnersFileName(dateKey: string): string {
  return `Rekap_Kelas_Calistung_30Hari_${dateKey}.xlsx`;
}

export function buildDailyArchiveId(profileId: string, dateKey: string): string {
  return `arc_${profileId}_${dateKey}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export interface DailyLearningSummary {
  dateKey: string;
  sessions: number;
  totalQuestions: number;
  correctCount: number;
  avgAccuracy: number;
  totalMinutes: number;
  domains: DomainId[];
}

export function buildDailySummaryRows(attempts: ReadonlyArray<ActivityAttempt>): DailyLearningSummary[] {
  const byDay = new Map<
    string,
    {
      sessions: number;
      totalQuestions: number;
      correctCount: number;
      accuracySum: number;
      durationSeconds: number;
      domains: Set<DomainId>;
    }
  >();

  for (const att of attempts) {
    const key = toLocalDateKey(att.completedAt);
    const entry = byDay.get(key) ?? {
      sessions: 0,
      totalQuestions: 0,
      correctCount: 0,
      accuracySum: 0,
      durationSeconds: 0,
      domains: new Set<DomainId>(),
    };
    entry.sessions += 1;
    entry.totalQuestions += att.totalQuestions;
    entry.correctCount += att.correctCount;
    entry.accuracySum += att.accuracyPercent;
    entry.durationSeconds += att.durationSeconds;
    entry.domains.add(att.domain);
    byDay.set(key, entry);
  }

  return Array.from(byDay.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateKey, d]) => ({
      dateKey,
      sessions: d.sessions,
      totalQuestions: d.totalQuestions,
      correctCount: d.correctCount,
      avgAccuracy: d.sessions > 0 ? Math.round(d.accuracySum / d.sessions) : 0,
      totalMinutes: Math.max(1, Math.round(d.durationSeconds / 60)),
      domains: Array.from(d.domains),
    }));
}
