import test from 'node:test';
import assert from 'node:assert/strict';
import type { LeaderboardEntry } from '../src/models/types';
import {
  applyBatchUpsert,
  applyEntryDelete,
  applyResetAll,
  createEmptySharedState,
  mergeSharedAndLocalLeaderboard,
  sanitizeLeaderboardEntry,
} from './leaderboardCore';

function makeEntry(overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry {
  return {
    id: 'prof_1',
    profileId: 'prof_1',
    nickname: 'Budi',
    gradeLevel: 2,
    gender: 'boy',
    avatarId: 'boy',
    points: 200,
    level: 2,
    totalStars: 6,
    masteredCount: 2,
    totalUnits: 18,
    avgAccuracy: 88,
    bestAccuracy: 95,
    readingMastered: 1,
    writingMastered: 1,
    numeracyMastered: 0,
    readingAvg: 90,
    writingAvg: 86,
    numeracyAvg: null,
    sessionsCompleted: 4,
    totalMinutesActive: 15,
    updatedAt: '2026-12-22T10:00:00.000Z',
    ...overrides,
  };
}

test('sanitizeLeaderboardEntry rejects invalid IDs and clamps numeric bounds', () => {
  assert.equal(sanitizeLeaderboardEntry({ profileId: '../bad id', nickname: 'X' }), null);
  assert.equal(sanitizeLeaderboardEntry(null), null);

  const clean = sanitizeLeaderboardEntry({
    profileId: 'prof_ok',
    nickname: '   Siti Rahma   ',
    gradeLevel: 99,
    points: -50,
    avgAccuracy: 140,
    readingMastered: 2,
    writingMastered: 1,
    totalUnits: 18,
    updatedAt: '2026-12-22T10:00:00.000Z',
  });
  assert.ok(clean);
  assert.equal(clean.nickname, 'Siti Rahma');
  assert.equal(clean.gradeLevel, 6);
  assert.equal(clean.points, 0);
  assert.equal(clean.avgAccuracy, 100);
  assert.equal(clean.masteredCount, 3);
});

test('applyBatchUpsert merges multiple devices into one shared leaderboard monotonically', () => {
  let state = createEmptySharedState('2026-12-22T09:00:00.000Z');
  const first = applyBatchUpsert(
    state,
    [makeEntry({ profileId: 'phone_a', id: 'phone_a', nickname: 'Andi', points: 180 })],
    '2026-12-22T10:00:00.000Z',
  );
  state = first.state;
  assert.equal(first.accepted, 1);

  const second = applyBatchUpsert(
    state,
    [makeEntry({ profileId: 'phone_b', id: 'phone_b', nickname: 'Dewi', points: 320 })],
    '2026-12-22T10:05:00.000Z',
  );
  state = second.state;
  assert.equal(state.entries.length, 2);
  assert.equal(state.entries[0].nickname, 'Dewi');
  assert.equal(state.entries[1].nickname, 'Andi');

  // Stale lower score from phone_a must NOT reduce Andi's permanent points
  const stale = applyBatchUpsert(
    state,
    [makeEntry({ profileId: 'phone_a', id: 'phone_a', nickname: 'Andi Pratama', points: 120, updatedAt: '2026-12-22T10:10:00.000Z' })],
    '2026-12-22T10:10:00.000Z',
  );
  const andi = stale.state.entries.find((e) => e.profileId === 'phone_a');
  assert.ok(andi);
  assert.equal(andi.points, 180);
  assert.equal(andi.nickname, 'Andi Pratama');
});

test('delete tombstones and resetAt prevent stale phones from resurrecting old entries', () => {
  let state = createEmptySharedState('2026-12-22T09:00:00.000Z');
  state = applyBatchUpsert(
    state,
    [makeEntry({ profileId: 'p1', id: 'p1', updatedAt: '2026-12-22T10:00:00.000Z' })],
    '2026-12-22T10:00:00.000Z',
  ).state;

  // Delete at 10:05
  state = applyEntryDelete(state, 'p1', '2026-12-22T10:05:00.000Z');
  assert.equal(state.entries.length, 0);

  // Stale upload from 10:02 is blocked
  const blocked = applyBatchUpsert(
    state,
    [makeEntry({ profileId: 'p1', id: 'p1', updatedAt: '2026-12-22T10:02:00.000Z' })],
    '2026-12-22T10:06:00.000Z',
  );
  assert.equal(blocked.accepted, 0);
  assert.equal(blocked.state.entries.length, 0);

  // Reset at 11:00 blocks all pre-reset entries
  state = applyResetAll(state, '2026-12-22T11:00:00.000Z');
  const merged = mergeSharedAndLocalLeaderboard(
    [makeEntry({ profileId: 'p1', id: 'p1', updatedAt: '2026-12-22T10:30:00.000Z' })],
    state,
  );
  assert.equal(merged.entries.length, 0);
  assert.deepEqual(merged.toUpload, []);
  assert.deepEqual(merged.toDeleteLocal, ['p1']);

  // Fresh post-reset play at 11:05 is accepted
  const fresh = mergeSharedAndLocalLeaderboard(
    [makeEntry({ profileId: 'p1', id: 'p1', updatedAt: '2026-12-22T11:05:00.000Z' })],
    state,
  );
  assert.equal(fresh.entries.length, 1);
  assert.equal(fresh.toUpload.length, 1);
});
