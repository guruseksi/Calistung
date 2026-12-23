import type { LeaderboardEntry } from '../models/types';
import type { SharedLeaderboardResponse } from '../../server/leaderboardCore';

const REQUEST_TIMEOUT_MS = 6000;
const API_PATH = '/api/leaderboard';

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit = {},
): Promise<SharedLeaderboardResponse | null> {
  if (typeof fetch !== 'function') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<SharedLeaderboardResponse>;
    if (!data || !Array.isArray(data.entries)) return null;
    return {
      shared: Boolean(data.shared),
      reason: data.reason,
      version: typeof data.version === 'number' ? data.version : 1,
      entries: data.entries,
      deletedIds: data.deletedIds && typeof data.deletedIds === 'object' ? data.deletedIds : {},
      resetAt: typeof data.resetAt === 'string' ? data.resetAt : null,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSharedLeaderboard(): Promise<SharedLeaderboardResponse | null> {
  return fetchJsonWithTimeout(API_PATH, { method: 'GET' });
}

export async function pushSharedLeaderboardEntries(
  entries: LeaderboardEntry[],
): Promise<SharedLeaderboardResponse | null> {
  if (entries.length === 0) return null;
  return fetchJsonWithTimeout(API_PATH, {
    method: 'POST',
    body: JSON.stringify({ entries }),
  });
}

export async function deleteSharedLeaderboardEntry(
  profileId: string,
): Promise<SharedLeaderboardResponse | null> {
  const qs = new URLSearchParams({ profileId });
  return fetchJsonWithTimeout(`${API_PATH}?${qs.toString()}`, { method: 'DELETE' });
}

export async function resetSharedLeaderboard(): Promise<SharedLeaderboardResponse | null> {
  return fetchJsonWithTimeout(`${API_PATH}?all=1`, { method: 'DELETE' });
}
