import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAdaptiveResponse,
  calculateSpacedSchedule,
  checkQuestionAnswer,
  createAdaptiveSessionState,
  evaluateInitialAssessment,
  evaluateUnitProgress,
  getDueReviews,
  getVisibleOptions,
  isUnitUnlocked,
  normalizeAnswer,
  recommendNextUnit,
} from './engine';
import { ALL_UNITS, NUMERACY_UNITS, READING_UNITS, WRITING_UNITS } from '../../content/index';
import { INITIAL_ASSESSMENT_ITEMS } from '../../content/assessment';
import { parseAndValidateBackup } from '../../storage/backup';
import { detectSensitivePii } from '../../services/privacy';
import {
  DEFAULT_MASTERY_CONFIG,
  DEFAULT_SETTINGS,
  type ActivityType,
  type LearnerProfile,
  type UnitProgress,
} from '../../models/types';

function makeProfile(overrides: Partial<LearnerProfile> = {}): LearnerProfile {
  return {
    id: 'prof_test',
    nickname: 'Raka',
    ageMode: 'teen',
    avatarId: 'tunasku',
    selectedDomains: ['reading', 'writing', 'numeracy'],
    settings: { ...DEFAULT_SETTINGS },
    masteryConfig: { ...DEFAULT_MASTERY_CONFIG },
    initialAssessmentCompleted: false,
    unlockedUnitIds: [],
    companionConsentAccepted: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    totalMinutesActive: 0,
    ...overrides,
  };
}

test('adaptive difficulty triggers scaffold at 2 consecutive mistakes and lowers difficulty at 3', () => {
  let state = createAdaptiveSessionState(2);
  state = applyAdaptiveResponse(state, false, 'tap_select', 'early', 0);
  assert.equal(state.consecutiveWrong, 1);
  assert.equal(state.activeScaffold, null);
  assert.equal(state.difficulty, 2);

  state = applyAdaptiveResponse(state, false, 'tap_select', 'early', 1);
  assert.equal(state.consecutiveWrong, 2);
  assert.equal(state.activeScaffold, 'guided_choice');
  assert.equal(state.showStepBreakdown, true);
  assert.equal(state.scaffoldsTriggered, 1);

  state = applyAdaptiveResponse(state, false, 'tap_select', 'early', 2);
  assert.equal(state.consecutiveWrong, 3);
  assert.equal(state.difficulty, 1);
  assert.equal(state.reducedOptions, true);
});

test('adaptive difficulty fades scaffold after 2 correct answers and increases tier after 3', () => {
  let state = createAdaptiveSessionState(1);
  state.activeScaffold = 'visual_hint';
  state.showStepBreakdown = true;
  state.reducedOptions = true;

  state = applyAdaptiveResponse(state, true, 'count_objects', 'teen', 0);
  assert.equal(state.consecutiveCorrect, 1);
  state = applyAdaptiveResponse(state, true, 'count_objects', 'teen', 1);
  assert.equal(state.activeScaffold, null);
  assert.equal(state.showStepBreakdown, false);
  assert.equal(state.reducedOptions, false);

  state = applyAdaptiveResponse(state, true, 'count_objects', 'teen', 2);
  assert.equal(state.difficulty, 2);
});

test('getVisibleOptions keeps the correct answer when narrowing distractors', () => {
  const q = READING_UNITS[0].questions[0];
  const reduced = getVisibleOptions(q, true);
  assert.equal(reduced.length, 2);
  assert.ok(reduced.some((o) => o.id === q.correctAnswer));
});

test('mastery heuristic masters after 1 passing session by default and supports multi-session config', () => {
  const unit = READING_UNITS[0];
  const now1 = '2026-01-01T08:00:00.000Z';
  const now2 = '2026-01-02T08:00:00.000Z';

  // Default config: 1 passing session at >= 80% immediately unlocks next level (mastered)
  const pDefault = evaluateUnitProgress(
    undefined,
    'prof_test',
    unit,
    { correctCount: 4, totalQuestions: 5, hintsUsed: 0, endingDifficulty: 2 },
    DEFAULT_MASTERY_CONFIG,
    now1,
  );
  assert.equal(pDefault.status, 'mastered');

  // Strict 2-session config configured by educator: 80% -> emerging, then 100% -> mastered
  const twoSessionConfig = { ...DEFAULT_MASTERY_CONFIG, minConsistentSessions: 2 };
  const p1 = evaluateUnitProgress(
    undefined,
    'prof_test',
    unit,
    { correctCount: 4, totalQuestions: 5, hintsUsed: 0, endingDifficulty: 2 },
    twoSessionConfig,
    now1,
  );
  assert.equal(p1.status, 'emerging');
  assert.equal(p1.passingSessions, 1);

  const p2 = evaluateUnitProgress(
    p1,
    'prof_test',
    unit,
    { correctCount: 5, totalQuestions: 5, hintsUsed: 0, endingDifficulty: 3 },
    twoSessionConfig,
    now2,
  );
  assert.equal(p2.status, 'mastered');
  assert.equal(p2.passingSessions, 2);

  // Below 80% does not master (keeps next level locked)
  const pMid = evaluateUnitProgress(
    undefined,
    'prof_test',
    unit,
    { correctCount: 3, totalQuestions: 5, hintsUsed: 1, endingDifficulty: 1 },
    DEFAULT_MASTERY_CONFIG,
    now1,
  );
  assert.equal(pMid.status, 'in_progress');

  // Low accuracy drops into needs_practice
  const pLow = evaluateUnitProgress(
    undefined,
    'prof_test',
    unit,
    { correctCount: 1, totalQuestions: 5, hintsUsed: 2, endingDifficulty: 1 },
    DEFAULT_MASTERY_CONFIG,
    now1,
  );
  assert.equal(pLow.status, 'needs_practice');
});

test('spaced practice schedules +1, +3, +7, +14 days on pass and resets to +1 on fail', () => {
  const base = '2026-01-10T00:00:00.000Z';
  const s0 = calculateSpacedSchedule(0, true, base);
  assert.equal(s0.nextReviewAt, '2026-01-11T00:00:00.000Z');
  assert.equal(s0.spacedStage, 1);

  const s1 = calculateSpacedSchedule(1, true, base);
  assert.equal(s1.nextReviewAt, '2026-01-13T00:00:00.000Z');
  assert.equal(s1.spacedStage, 2);

  const s2 = calculateSpacedSchedule(2, true, base);
  assert.equal(s2.nextReviewAt, '2026-01-17T00:00:00.000Z');

  const sFail = calculateSpacedSchedule(3, false, base);
  assert.equal(sFail.spacedStage, 0);
  assert.equal(sFail.nextReviewAt, '2026-01-11T00:00:00.000Z');
});

test('prerequisite gating locks advanced units until prerequisite is mastered or unlocked', () => {
  const profile = makeProfile();
  const a0 = READING_UNITS[0];
  const a1 = READING_UNITS[1];
  const emptyMap = new Map<string, UnitProgress>();

  assert.equal(isUnitUnlocked(a0, emptyMap, profile), true);
  assert.equal(isUnitUnlocked(a1, emptyMap, profile), false);

  const masteredA0 = evaluateUnitProgress(
    undefined,
    profile.id,
    a0,
    { correctCount: 5, totalQuestions: 5, hintsUsed: 0, endingDifficulty: 2 },
    { minAccuracyPercent: 80, minConsistentSessions: 1, unlockByEducatorOverride: false },
    '2026-01-01T00:00:00.000Z',
  );
  const mapWithMastery = new Map<string, UnitProgress>([[a0.id, masteredA0]]);
  assert.equal(isUnitUnlocked(a1, mapWithMastery, profile), true);

  const overrideProfile = makeProfile({
    masteryConfig: { ...DEFAULT_MASTERY_CONFIG, unlockByEducatorOverride: true },
  });
  assert.equal(isUnitUnlocked(READING_UNITS[7], emptyMap, overrideProfile), true);
});

test('initial assessment places learner and unlocks prerequisite path up to recommendation', () => {
  const responses = [
    { questionId: 'assess-r0', domain: 'reading' as const, level: 'A0', isCorrect: true, usedHint: false },
    { questionId: 'assess-r1', domain: 'reading' as const, level: 'A1', isCorrect: true, usedHint: false },
    { questionId: 'assess-r2', domain: 'reading' as const, level: 'A2', isCorrect: false, usedHint: true },
    { questionId: 'assess-r4', domain: 'reading' as const, level: 'A4', isCorrect: false, usedHint: false },
  ];
  const result = evaluateInitialAssessment(responses, ['reading'], ALL_UNITS);
  assert.equal(result.domains[0].recommendedUnitId, 'read-a2');
  assert.deepEqual(result.unlockedUnitIds, ['read-a0', 'read-a1', 'read-a2']);
});

test('due reviews and next unit recommendation prioritize overdue reviews', () => {
  const profile = makeProfile({ selectedDomains: ['reading'] });
  const a0 = READING_UNITS[0];
  const progress = evaluateUnitProgress(
    undefined,
    profile.id,
    a0,
    { correctCount: 4, totalQuestions: 5, hintsUsed: 0, endingDifficulty: 2 },
    DEFAULT_MASTERY_CONFIG,
    '2026-01-01T00:00:00.000Z',
  );
  const due = getDueReviews([progress], ALL_UNITS, '2026-01-05T00:00:00.000Z');
  assert.equal(due.length, 1);
  const rec = recommendNextUnit(ALL_UNITS, [progress], profile, '2026-01-05T00:00:00.000Z');
  assert.equal(rec?.unit.id, 'read-a0');
});

test('content library meets MVP volume and all 14 activity types with zero broken answer keys', () => {
  assert.ok(READING_UNITS.length >= 6, `Expected >=6 reading units, got ${READING_UNITS.length}`);
  assert.ok(WRITING_UNITS.length >= 5, `Expected >=5 writing units, got ${WRITING_UNITS.length}`);
  assert.ok(NUMERACY_UNITS.length >= 7, `Expected >=7 numeracy units, got ${NUMERACY_UNITS.length}`);

  const unitIds = new Set<string>();
  const questionIds = new Set<string>();
  const seenActivities = new Set<ActivityType>();

  const validObjectKeys = new Set([
    'mangga', 'apel', 'pisang', 'buku', 'bola', 'bintang', 'daun', 'perahu', 'rumah', 'sepeda',
    'ikan', 'gelas', 'kelereng', 'pensil', 'koin', 'angklung', 'batik', 'matahari', 'hujan',
    'bus', 'jam', 'uang', 'kotak',
  ]);

  assert.equal(ALL_UNITS.length, 29, `Expected 29 total units, got ${ALL_UNITS.length}`);

  for (const unit of ALL_UNITS) {
    assert.ok(!unitIds.has(unit.id), `Duplicate unit id: ${unit.id}`);
    unitIds.add(unit.id);
    assert.ok(unit.questions.length >= 8, `Unit ${unit.id} must have >=8 questions (has ${unit.questions.length})`);
    const unitTypes = new Set(unit.questions.map((q) => q.type));
    assert.ok(unitTypes.size >= 3, `Unit ${unit.id} must have >=3 distinct interaction types (has ${unitTypes.size})`);
    const unitDiffs = new Set(unit.questions.map((q) => q.difficulty));
    assert.equal(unitDiffs.size, 3, `Unit ${unit.id} must span all 3 difficulty tiers (has ${[...unitDiffs].join(',')})`);
    assert.ok(
      unit.questions.some((q) => q.type === 'match_pair' || q.type === 'number_matching' || q.type === 'drag_drop'),
      `Unit ${unit.id} must include at least one matching activity`,
    );
    assert.ok(unit.objective.trim().length > 5);
    assert.ok(unit.example.items.length > 0);
    assert.ok(unit.demonstration.steps.length > 0);

    const seenPrompts = new Set<string>();

    for (const q of unit.questions) {
      assert.ok(!questionIds.has(q.id), `Duplicate question id: ${q.id}`);
      questionIds.add(q.id);
      const normPrompt = normalizeAnswer(q.prompt);
      assert.ok(!seenPrompts.has(normPrompt), `Duplicate prompt in ${unit.id}: "${q.prompt}"`);
      seenPrompts.add(normPrompt);
      seenActivities.add(q.type);
      assert.ok(q.hint.trim().length > 0, `Missing hint in ${q.id}`);
      assert.ok(q.stepHint.trim().length > 0, `Missing stepHint in ${q.id}`);
      assert.ok(q.explanation.trim().length > 0, `Missing explanation in ${q.id}`);
      assert.ok(q.positiveFeedback.trim().length > 0, `Missing feedback in ${q.id}`);

      if (q.visual?.objectKey) {
        assert.ok(validObjectKeys.has(q.visual.objectKey), `Invalid objectKey "${q.visual.objectKey}" in ${q.id}`);
      }
      if (q.mathConcrete?.objectKey) {
        assert.ok(validObjectKeys.has(q.mathConcrete.objectKey), `Invalid mathConcrete objectKey in ${q.id}`);
      }

      if (q.options && q.options.length > 0) {
        for (const o of q.options) {
          if (o.visual?.objectKey) {
            assert.ok(validObjectKeys.has(o.visual.objectKey), `Invalid option objectKey in ${q.id}`);
          }
        }
        const matches = q.options.filter(
          (o) =>
            normalizeAnswer(o.id) === normalizeAnswer(q.correctAnswer) ||
            normalizeAnswer(o.label) === normalizeAnswer(q.correctAnswer),
        );
        assert.equal(matches.length, 1, `Question ${q.id} correctAnswer "${q.correctAnswer}" must match exactly 1 option`);
        assert.equal(checkQuestionAnswer(q, matches[0].id), true, `checkQuestionAnswer failed for ${q.id}`);
      }

      if (q.type === 'match_pair' || q.type === 'number_matching' || q.type === 'drag_drop') {
        assert.ok(q.pairs && q.pairs.length >= 2, `Question ${q.id} must have >=2 pairs`);
        const pairIds = new Set<string>();
        for (const p of q.pairs) {
          assert.ok(!pairIds.has(p.id), `Duplicate pair id "${p.id}" in ${q.id}`);
          pairIds.add(p.id);
          assert.ok(p.left.trim().length > 0 || Boolean(p.leftVisual), `Empty left side in ${q.id}/${p.id}`);
          assert.ok(p.right.trim().length > 0 || Boolean(p.rightVisual), `Empty right side in ${q.id}/${p.id}`);
          if (p.leftVisual?.objectKey) assert.ok(validObjectKeys.has(p.leftVisual.objectKey));
          if (p.rightVisual?.objectKey) assert.ok(validObjectKeys.has(p.rightVisual.objectKey));
        }
      }

      if (q.type === 'trace_letter') {
        assert.ok(q.traceTarget, `Missing traceTarget in ${q.id}`);
      }

      if (q.type === 'arrange_letters' || q.type === 'build_word') {
        assert.ok(q.letters && q.letters.length > 0, `Missing letters in ${q.id}`);
        for (const ch of q.letters) {
          assert.equal(ch.length, 1, `Letter tile "${ch}" in ${q.id} must be a single character`);
        }
        const sortedLetters = [...q.letters].map((c) => c.toLowerCase()).sort().join('');
        const sortedTarget = q.correctAnswer.replace(/\s+/g, '').toLowerCase().split('').sort().join('');
        assert.equal(sortedLetters, sortedTarget, `Letters mismatch in ${q.id}: ${sortedLetters} vs ${sortedTarget}`);
      }

      if (q.type === 'number_line') {
        assert.ok(q.numberLine, `Missing numberLine in ${q.id}`);
        assert.ok(q.numberLine.min <= q.numberLine.start && q.numberLine.start <= q.numberLine.max);
        assert.ok(q.numberLine.min <= q.numberLine.target && q.numberLine.target <= q.numberLine.max);
        assert.equal(String(q.numberLine.target), q.correctAnswer, `Number line target mismatch in ${q.id}`);
      }

      if (q.type === 'sort_group') {
        assert.ok(q.sortGroups && q.sortItems);
        const groupIds = new Set(q.sortGroups.map((g) => g.id));
        for (const item of q.sortItems) {
          assert.ok(groupIds.has(item.groupId), `Invalid sort groupId in ${q.id}`);
        }
      }

      if (q.type === 'add_subtract' && q.mathConcrete) {
        const expected =
          q.mathConcrete.operator === '+'
            ? q.mathConcrete.a + q.mathConcrete.b
            : q.mathConcrete.a - q.mathConcrete.b;
        assert.equal(String(expected), q.correctAnswer, `Concrete math mismatch in ${q.id}`);
      }

      if (q.type === 'count_objects' && q.visual?.kind === 'object_count') {
        assert.equal(String(q.visual.count), q.correctAnswer, `Count objects mismatch in ${q.id}`);
      }
    }
  }

  for (const unit of ALL_UNITS) {
    for (const prereq of unit.prerequisites) {
      assert.ok(unitIds.has(prereq), `Unit ${unit.id} references unknown prerequisite ${prereq}`);
    }
  }

  const requiredActivities: ActivityType[] = [
    'tap_select',
    'drag_drop',
    'match_pair',
    'arrange_letters',
    'build_word',
    'complete_sentence',
    'trace_letter',
    'listen_choose',
    'count_objects',
    'number_matching',
    'number_line',
    'sort_group',
    'add_subtract',
    'everyday_math',
  ];
  for (const act of requiredActivities) {
    assert.ok(seenActivities.has(act), `Required activity type missing from content: ${act}`);
  }

  for (const item of INITIAL_ASSESSMENT_ITEMS) {
    assert.ok(item.options.some((o) => o.id === item.correctAnswer), `Assessment ${item.id} invalid answer`);
  }
});

test('backup validation accepts valid profile JSON and rejects malformed or cross-app files', () => {
  const valid = parseAndValidateBackup(
    JSON.stringify({
      schemaVersion: 1,
      app: 'RUANGTUMBUH',
      exportedAt: '2026-01-01T00:00:00.000Z',
      profile: makeProfile({ nickname: 'Dina' }),
      progress: [],
      attempts: [],
      answers: [],
      notes: [],
    }),
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.payload?.profile.nickname, 'Dina');
  assert.equal(valid.payload?.app, 'CALISTUNG');

  const validCalistung = parseAndValidateBackup(
    JSON.stringify({
      schemaVersion: 1,
      app: 'CALISTUNG',
      exportedAt: '2026-01-01T00:00:00.000Z',
      profile: makeProfile({ nickname: 'Bima', gradeLevel: 2, gender: 'boy', avatarId: 'boy' }),
      progress: [],
      attempts: [],
      answers: [],
      notes: [],
    }),
  );
  assert.equal(validCalistung.valid, true);
  assert.equal(validCalistung.payload?.profile.gradeLevel, 2);
  assert.equal(validCalistung.payload?.profile.gender, 'boy');

  const wrongApp = parseAndValidateBackup(JSON.stringify({ app: 'OTHER', schemaVersion: 1 }));
  assert.equal(wrongApp.valid, false);

  const badJson = parseAndValidateBackup('{not json');
  assert.equal(badJson.valid, false);
});

test('privacy detector flags email, Indonesian phone numbers, and 16-digit NIK', () => {
  assert.ok(detectSensitivePii('Hubungi anak@example.com'));
  assert.ok(detectSensitivePii('WA 081234567890'));
  assert.ok(detectSensitivePii('NIK 3201012015010001'));
  assert.equal(detectSensitivePii('Modul ajar matematika kelas 4 tentang batik dan pasar.'), null);
});
