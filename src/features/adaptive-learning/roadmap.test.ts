import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoadmapRows,
  computeLearnerHud,
  getActiveRoadmapUnitId,
  getRoadmapStageLabel,
  getUnitStars,
  isRoadmapUnitUnlocked,
} from './roadmap';
import { getRoadmapUnits, getStarterUnlockIdsForGrade } from '../../content/index';
import {
  ALL_GRADES,
  DEFAULT_MASTERY_CONFIG,
  DEFAULT_SETTINGS,
  type ActivityAttempt,
  type GradeLevel,
  type LearnerProfile,
  type UnitProgress,
} from '../../models/types';

function makeProfile(grade: GradeLevel): LearnerProfile {
  return {
    id: 'p1',
    nickname: 'Nadia',
    ageMode: grade <= 3 ? 'early' : 'teen',
    gradeLevel: grade,
    gender: 'girl',
    avatarId: 'girl',
    selectedDomains: ['reading', 'writing', 'numeracy'],
    settings: { ...DEFAULT_SETTINGS },
    masteryConfig: { ...DEFAULT_MASTERY_CONFIG },
    initialAssessmentCompleted: false,
    unlockedUnitIds: getStarterUnlockIdsForGrade(grade),
    companionConsentAccepted: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    totalMinutesActive: 0,
  };
}

function makeProgress(unitId: string, status: UnitProgress['status'], bestAccuracy = 80, sessions = 1): UnitProgress {
  return {
    id: `p1::${unitId}`,
    profileId: 'p1',
    unitId,
    domain: 'reading',
    status,
    sessionsCompleted: sessions,
    passingSessions: bestAccuracy >= 80 ? sessions : 0,
    totalAttempts: 4 * sessions,
    correctCount: 3 * sessions,
    wrongCount: sessions,
    hintsUsed: 0,
    bestAccuracy,
    lastAccuracy: bestAccuracy,
    currentDifficulty: 2,
    spacedStage: 0,
    nextReviewAt: null,
    lastPracticedAt: '2026-01-01T00:00:00.000Z',
  };
}

test('each category exposes full foundational-to-mastery roadmap mapped across Kelas 1-6', () => {
  const reading = getRoadmapUnits('reading');
  const writing = getRoadmapUnits('writing');
  const numeracy = getRoadmapUnits('numeracy');

  assert.equal(reading.length, 11);
  assert.equal(writing.length, 9);
  assert.equal(numeracy.length, 9);

  assert.equal(reading[0].id, 'read-a0');
  assert.equal(writing[0].id, 'write-b0');
  assert.equal(numeracy[0].id, 'num-c0');

  for (const unit of [...reading, ...writing, ...numeracy]) {
    assert.ok(unit.grade && unit.grade >= 1 && unit.grade <= 6, `${unit.id} should have grade 1-6`);
  }
});

test('every new profile (Kelas 1-6) unlocks ONLY Level 1 in each category', () => {
  const emptyMap = new Map<string, UnitProgress>();
  for (const grade of ALL_GRADES) {
    const starter = getStarterUnlockIdsForGrade(grade);
    assert.deepEqual(starter, ['read-a0', 'write-b0', 'num-c0'], `Grade ${grade} must only unlock Level 1`);
    const profile = makeProfile(grade);
    for (const domain of ['reading', 'writing', 'numeracy'] as const) {
      const units = getRoadmapUnits(domain);
      assert.equal(isRoadmapUnitUnlocked(units[0], units[0].id, emptyMap, profile), true);
      for (let i = 1; i < units.length; i++) {
        assert.equal(
          isRoadmapUnitUnlocked(units[i], units[0].id, emptyMap, profile),
          false,
          `Grade ${grade} ${domain} level ${i + 1} (${units[i].id}) must stay locked initially`,
        );
      }
      assert.equal(getActiveRoadmapUnitId(units, emptyMap, profile, grade), units[0].id);
    }
  }
});

test('level 2 unlocks only after level 1 is mastered, not merely in_progress', () => {
  const profile = makeProfile(5);
  const reading = getRoadmapUnits('reading');
  const first = reading[0];
  const second = reading[1];
  const third = reading[2];

  const inProgMap = new Map<string, UnitProgress>([[first.id, makeProgress(first.id, 'in_progress', 60, 1)]]);
  assert.equal(isRoadmapUnitUnlocked(second, first.id, inProgMap, profile), false);
  assert.equal(getActiveRoadmapUnitId(reading, inProgMap, profile, 5), first.id);

  const masteredMap = new Map<string, UnitProgress>([[first.id, makeProgress(first.id, 'mastered', 100, 1)]]);
  assert.equal(isRoadmapUnitUnlocked(second, first.id, masteredMap, profile), true);
  assert.equal(isRoadmapUnitUnlocked(third, first.id, masteredMap, profile), false);
  assert.equal(getActiveRoadmapUnitId(reading, masteredMap, profile, 5), second.id);
});

test('getUnitStars returns honest 0-3 stars based on real progress status', () => {
  assert.equal(getUnitStars(undefined), 0);
  assert.equal(getUnitStars(makeProgress('read-a0', 'in_progress', 50, 1)), 1);
  assert.equal(getUnitStars(makeProgress('read-a0', 'emerging', 85, 1)), 2);
  assert.equal(getUnitStars(makeProgress('read-a0', 'mastered', 100, 1)), 3);
});

test('computeLearnerHud computes real stars, points, and level progress', () => {
  const empty = computeLearnerHud([], []);
  assert.equal(empty.totalStars, 0);
  assert.equal(empty.points, 0);
  assert.equal(empty.level, 1);
  assert.equal(empty.pointsToNextLevel, 500);

  const attempt: ActivityAttempt = {
    id: 'a1',
    profileId: 'p1',
    unitId: 'read-a0',
    domain: 'reading',
    startedAt: '2026-01-01T00:00:00.000Z',
    completedAt: '2026-01-01T00:05:00.000Z',
    durationSeconds: 300,
    totalQuestions: 4,
    correctCount: 4,
    accuracyPercent: 100,
    hintsUsed: 0,
    scaffoldsTriggered: 0,
    startingDifficulty: 2,
    endingDifficulty: 3,
    statusAfter: 'mastered',
    answerIds: [],
  };
  const hud = computeLearnerHud([makeProgress('read-a0', 'mastered', 100, 1)], [attempt]);
  assert.equal(hud.totalStars, 3);
  assert.equal(hud.sessionsCompleted, 1);
  assert.equal(hud.masteredCount, 1);
  assert.equal(hud.points, 150);
  assert.equal(hud.pointsToNextLevel, 350);
  assert.equal(hud.level, 1);
});

test('getRoadmapStageLabel divides progression from Dasar to Mahir', () => {
  assert.equal(getRoadmapStageLabel(0, 11), 'Dasar');
  assert.equal(getRoadmapStageLabel(4, 11), 'Berkembang');
  assert.equal(getRoadmapStageLabel(7, 11), 'Lancar');
  assert.equal(getRoadmapStageLabel(10, 11), 'Mahir');
});

test('buildRoadmapRows produces alternating 2-1-2-1 rows for 9 units', () => {
  const writing = getRoadmapUnits('writing');
  const rows = buildRoadmapRows(writing);
  assert.deepEqual(
    rows.map((r) => (r.kind === 'pair' ? 2 : 1)),
    [2, 1, 2, 1, 2, 1],
  );
});
