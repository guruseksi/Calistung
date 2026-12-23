import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_UNITS,
  UNITS_BY_DOMAIN,
  getStarterUnlockIdsForGrade,
} from '../../content/index';
import {
  DEFAULT_MASTERY_CONFIG,
  DEFAULT_SETTINGS,
  type ActivityAttempt,
  type DomainId,
  type LearnerProfile,
  type UnitProgress,
} from '../../models/types';
import { isRoadmapUnitUnlocked } from '../adaptive-learning/roadmap';
import {
  buildStudentAchievementReport,
  computeLeaderboardEntry,
  findNewlyUnlockedUnits,
  rankLeaderboardEntries,
} from './leaderboard';

function makeProfile(id: string, nickname: string, gradeLevel: 1 | 2 | 3 | 4 | 5 | 6 = 1): LearnerProfile {
  return {
    id,
    nickname,
    ageMode: gradeLevel <= 3 ? 'early' : 'teen',
    gradeLevel,
    gender: 'boy',
    avatarId: 'boy',
    selectedDomains: ['reading', 'writing', 'numeracy'],
    settings: { ...DEFAULT_SETTINGS },
    masteryConfig: { ...DEFAULT_MASTERY_CONFIG },
    initialAssessmentCompleted: false,
    unlockedUnitIds: getStarterUnlockIdsForGrade(gradeLevel),
    companionConsentAccepted: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    totalMinutesActive: 15,
  };
}

function makeProgress(
  profileId: string,
  unitId: string,
  domain: DomainId,
  status: UnitProgress['status'],
  bestAccuracy: number,
  sessionsCompleted = 1,
): UnitProgress {
  return {
    id: `${profileId}::${unitId}`,
    profileId,
    unitId,
    domain,
    status,
    sessionsCompleted,
    passingSessions: status === 'mastered' ? 1 : 0,
    totalAttempts: sessionsCompleted * 5,
    correctCount: Math.round(sessionsCompleted * 5 * (bestAccuracy / 100)),
    wrongCount: Math.round(sessionsCompleted * 5 * ((100 - bestAccuracy) / 100)),
    hintsUsed: 0,
    bestAccuracy,
    lastAccuracy: bestAccuracy,
    currentDifficulty: 1,
    spacedStage: status === 'mastered' ? 1 : 0,
    nextReviewAt: null,
    lastPracticedAt: '2026-01-02T08:00:00.000Z',
  };
}

function makeAttempt(
  id: string,
  profileId: string,
  unitId: string,
  domain: DomainId,
  correctCount: number,
  totalQuestions: number,
): ActivityAttempt {
  return {
    id,
    profileId,
    unitId,
    domain,
    startedAt: '2026-01-02T07:55:00.000Z',
    completedAt: '2026-01-02T08:00:00.000Z',
    durationSeconds: 300,
    totalQuestions,
    correctCount,
    accuracyPercent: Math.round((correctCount / totalQuestions) * 100),
    hintsUsed: 0,
    scaffoldsTriggered: 0,
    startingDifficulty: 1,
    endingDifficulty: 1,
    statusAfter: 'mastered',
    answerIds: [],
  };
}

describe('strict sequential 1-by-1 unlock across all domains and grades', () => {
  it('unlocks strictly Level 1 only for grades 1 through 6 on fresh profiles', () => {
    for (const grade of [1, 2, 3, 4, 5, 6] as const) {
      const profile = makeProfile(`p_${grade}`, `Murid ${grade}`, grade);
      const map = new Map<string, UnitProgress>();

      for (const domain of ['reading', 'writing', 'numeracy'] as const) {
        const units = UNITS_BY_DOMAIN[domain];
        assert.equal(
          isRoadmapUnitUnlocked(units[0], units[0].id, map, profile),
          true,
          `${domain} level 1 should be unlocked for grade ${grade}`,
        );
        for (let i = 1; i < units.length; i += 1) {
          assert.equal(
            isRoadmapUnitUnlocked(units[i], units[0].id, map, profile),
            false,
            `${domain} level ${i + 1} (${units[i].id}) must stay locked for fresh grade ${grade}`,
          );
        }
      }
    }
  });

  it('unlocks exact next level one by one as each prior unit is mastered', () => {
    const profile = makeProfile('p_seq', 'Siti', 4);
    for (const domain of ['reading', 'writing', 'numeracy'] as const) {
      const units = UNITS_BY_DOMAIN[domain];
      const map = new Map<string, UnitProgress>();

      for (let i = 0; i < units.length - 1; i += 1) {
        map.set(units[i].id, makeProgress(profile.id, units[i].id, domain, 'mastered', 90));
        assert.equal(
          isRoadmapUnitUnlocked(units[i + 1], units[0].id, map, profile),
          true,
          `After mastering ${units[i].id}, ${units[i + 1].id} must unlock`,
        );
        if (i + 2 < units.length) {
          assert.equal(
            isRoadmapUnitUnlocked(units[i + 2], units[0].id, map, profile),
            false,
            `${units[i + 2].id} must remain locked until ${units[i + 1].id} is mastered`,
          );
        }
      }
    }
  });
});

describe('leaderboard calculations & ranking', () => {
  it('computes permanent entry and keeps score even if attempts array is pruned', () => {
    const profile = makeProfile('p1', 'Siti', 2);
    const prog = [makeProgress('p1', 'read-a0', 'reading', 'mastered', 100)];
    const atts = [makeAttempt('a1', 'p1', 'read-a0', 'reading', 5, 5)];

    const initial = computeLeaderboardEntry(profile, prog, atts, ALL_UNITS);
    assert.equal(initial.points, 5 * 25 + 50);
    assert.equal(initial.masteredCount, 1);
    assert.equal(initial.readingMastered, 1);
    assert.equal(initial.avgAccuracy, 100);

    // Simulate 30-day attempt pruning while keeping previous permanent entry
    const afterPrune = computeLeaderboardEntry(profile, prog, [], ALL_UNITS, undefined, initial);
    assert.equal(afterPrune.points, initial.points);
    assert.equal(afterPrune.masteredCount, 1);
    assert.equal(afterPrune.avgAccuracy, 100);
    assert.equal(afterPrune.sessionsCompleted, 1);
  });

  it('ranks students deterministically overall and by domain filter', () => {
    const p1 = makeProfile('p1', 'Budi', 3);
    const p2 = makeProfile('p2', 'Siti', 2);
    const e1 = computeLeaderboardEntry(
      p1,
      [makeProgress('p1', 'num-c0', 'numeracy', 'mastered', 95)],
      [makeAttempt('a1', 'p1', 'num-c0', 'numeracy', 5, 5)],
      ALL_UNITS,
    );
    const e2 = computeLeaderboardEntry(
      p2,
      [
        makeProgress('p2', 'read-a0', 'reading', 'mastered', 100),
        makeProgress('p2', 'read-a1', 'reading', 'mastered', 90),
      ],
      [
        makeAttempt('a2', 'p2', 'read-a0', 'reading', 5, 5),
        makeAttempt('a3', 'p2', 'read-a1', 'reading', 5, 5),
      ],
      ALL_UNITS,
    );

    const overall = rankLeaderboardEntries([e1, e2], 'all');
    assert.equal(overall[0].nickname, 'Siti');
    assert.equal(overall[0].rank, 1);
    assert.equal(overall[1].nickname, 'Budi');
    assert.equal(overall[1].rank, 2);

    const numeracyOnly = rankLeaderboardEntries([e1, e2], 'numeracy');
    assert.equal(numeracyOnly[0].nickname, 'Budi');
    assert.equal(numeracyOnly[0].displayMastered, 1);
  });

  it('builds concise student achievement report with KKTP indicators', () => {
    const p = makeProfile('p1', 'Ani', 5);
    const prog = [
      makeProgress('p1', 'read-a0', 'reading', 'mastered', 92),
      makeProgress('p1', 'write-b0', 'writing', 'in_progress', 60),
    ];
    const atts = [
      makeAttempt('a1', 'p1', 'read-a0', 'reading', 9, 10),
      makeAttempt('a2', 'p1', 'write-b0', 'writing', 6, 10),
    ];

    const report = buildStudentAchievementReport(p, prog, atts, ALL_UNITS);
    assert.equal(report.fase.fase, 'C');
    assert.equal(report.masteredCount, 1);
    assert.equal(report.totalUnits, ALL_UNITS.length);
    assert.equal(report.avgAccuracy, 75);
    assert.equal(report.overallKktp?.id, 'baik');

    const reading = report.domains.find((d) => d.domain === 'reading');
    const writing = report.domains.find((d) => d.domain === 'writing');
    const numeracy = report.domains.find((d) => d.domain === 'numeracy');
    assert.equal(reading?.kktp?.id, 'sangat_baik');
    assert.equal(writing?.kktp?.id, 'cukup');
    assert.equal(numeracy?.kktp, null);
    assert.equal(report.unitRows.length, ALL_UNITS.length);
  });

  it('detects newly unlocked unit IDs accurately', () => {
    const newly = findNewlyUnlockedUnits(['read-a0', 'write-b0', 'num-c0'], [
      'read-a0',
      'read-a1',
      'write-b0',
      'num-c0',
    ]);
    assert.deepEqual(newly, ['read-a1']);
  });
});
