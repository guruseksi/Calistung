import type {
  ActivityType,
  AgeMode,
  AssessmentDomainSummary,
  AssessmentResponse,
  DifficultyTier,
  DomainId,
  LearnerProfile,
  LearningUnit,
  MasteryRuleConfig,
  MasteryStatus,
  QuestionItem,
  QuestionOption,
  ScaffoldType,
  UnitProgress,
} from '../../models/types';
import {
  createBalancedSlotPicker,
  seededShuffle,
  shuffleLetterTiles,
  shuffleOptionsBalanced,
  shuffleSortItems,
  syncAudioChoiceList,
} from './shuffle';

export const POSITIVE_REINFORCEMENTS = {
  correct: [
    'Bagus, kamu sedang berkembang.',
    'Kamu sudah menemukan caranya.',
    'Hebat, hari ini kamu belajar sesuatu yang baru.',
    'Tepat sekali. Langkahmu makin mantap.',
  ],
  correctTeen: [
    'Tepat. Pemahamanmu terus menguat.',
    'Kamu sudah menemukan polanya dengan baik.',
    'Langkah yang konsisten. Lanjutkan.',
    'Bagus, jawabanmu akurat.',
  ],
  retry: [
    'Sedikit lagi, terus berlatih.',
    'Tidak apa-apa, kita coba sekali lagi pelan-pelan.',
    'Hampir tepat. Coba perhatikan petunjuknya.',
  ],
  scaffold: [
    'Ayo kita coba dengan cara yang lebih mudah.',
    'Mari kita pecah langkahnya satu per satu.',
    'Kita lihat petunjuk bantuannya dulu, ya.',
  ],
} as const;

export const SPACED_INTERVAL_DAYS = [1, 3, 7, 14] as const;

export const SPACED_STAGE_LABELS = [
  'Penguatan hari berikutnya',
  'Pengulangan hari ke-3',
  'Evaluasi retensi hari ke-7',
  'Pemeliharaan hari ke-14',
] as const;

export interface AdaptiveSessionState {
  difficulty: DifficultyTier;
  consecutiveWrong: number;
  consecutiveCorrect: number;
  activeScaffold: ScaffoldType | null;
  showStepBreakdown: boolean;
  reducedOptions: boolean;
  scaffoldsTriggered: number;
  encouragement: string;
}

export function createAdaptiveSessionState(initialDifficulty: DifficultyTier = 2): AdaptiveSessionState {
  return {
    difficulty: initialDifficulty,
    consecutiveWrong: 0,
    consecutiveCorrect: 0,
    activeScaffold: null,
    showStepBreakdown: false,
    reducedOptions: false,
    scaffoldsTriggered: 0,
    encouragement: '',
  };
}

export function selectScaffoldForActivity(type: ActivityType): ScaffoldType {
  switch (type) {
    case 'listen_choose':
      return 'audio_hint';
    case 'count_objects':
    case 'add_subtract':
    case 'number_line':
    case 'number_matching':
      return 'visual_hint';
    case 'arrange_letters':
    case 'build_word':
    case 'complete_sentence':
    case 'everyday_math':
      return 'step_breakdown';
    case 'trace_letter':
      return 'direct_example';
    default:
      return 'guided_choice';
  }
}

export function applyAdaptiveResponse(
  state: AdaptiveSessionState,
  isCorrect: boolean,
  activityType: ActivityType,
  ageMode: AgeMode,
  stepIndex: number,
): AdaptiveSessionState {
  if (isCorrect) {
    const nextCorrect = state.consecutiveCorrect + 1;
    const shouldFadeScaffold = nextCorrect >= 2;
    const shouldRaiseDifficulty = nextCorrect >= 3 && state.difficulty < 3;
    const pool = ageMode === 'teen' ? POSITIVE_REINFORCEMENTS.correctTeen : POSITIVE_REINFORCEMENTS.correct;
    const encouragement = pool[stepIndex % pool.length];

    return {
      difficulty: shouldRaiseDifficulty ? ((state.difficulty + 1) as DifficultyTier) : state.difficulty,
      consecutiveWrong: 0,
      consecutiveCorrect: shouldRaiseDifficulty ? 0 : nextCorrect,
      activeScaffold: shouldFadeScaffold ? null : state.activeScaffold,
      showStepBreakdown: shouldFadeScaffold ? false : state.showStepBreakdown,
      reducedOptions: shouldFadeScaffold ? false : state.reducedOptions,
      scaffoldsTriggered: state.scaffoldsTriggered,
      encouragement,
    };
  }

  const nextWrong = state.consecutiveWrong + 1;
  // Rule: after 2 consecutive mistakes, display supportive explanation & scaffold.
  if (nextWrong === 2) {
    const scaffold = selectScaffoldForActivity(activityType);
    return {
      difficulty: state.difficulty,
      consecutiveWrong: nextWrong,
      consecutiveCorrect: 0,
      activeScaffold: scaffold,
      showStepBreakdown: true,
      reducedOptions: state.reducedOptions,
      scaffoldsTriggered: state.scaffoldsTriggered + 1,
      encouragement: POSITIVE_REINFORCEMENTS.scaffold[0],
    };
  }

  // Rule: if still struggling (3+ consecutive mistakes), lower complexity & narrow choices.
  if (nextWrong >= 3) {
    const scaffold = selectScaffoldForActivity(activityType);
    return {
      difficulty: Math.max(1, state.difficulty - 1) as DifficultyTier,
      consecutiveWrong: nextWrong,
      consecutiveCorrect: 0,
      activeScaffold: scaffold,
      showStepBreakdown: true,
      reducedOptions: true,
      scaffoldsTriggered: state.scaffoldsTriggered + 1,
      encouragement: POSITIVE_REINFORCEMENTS.scaffold[1],
    };
  }

  return {
    difficulty: state.difficulty,
    consecutiveWrong: nextWrong,
    consecutiveCorrect: 0,
    activeScaffold: state.activeScaffold,
    showStepBreakdown: state.showStepBreakdown,
    reducedOptions: state.reducedOptions,
    scaffoldsTriggered: state.scaffoldsTriggered,
    encouragement: POSITIVE_REINFORCEMENTS.retry[stepIndex % POSITIVE_REINFORCEMENTS.retry.length],
  };
}

export function getVisibleOptions(
  question: QuestionItem,
  reducedOptions: boolean,
  seed?: string,
): QuestionOption[] {
  const opts = question.options ?? [];
  if (!reducedOptions || opts.length <= 2) {
    return opts;
  }
  const correct = opts.find(
    (o) => o.id === question.correctAnswer || normalizeAnswer(o.label) === normalizeAnswer(question.correctAnswer),
  );
  if (!correct) return opts;
  const distractors = opts.filter((o) => o.id !== correct.id);
  const chosenDistractor = seededShuffle(distractors, seed ?? `${question.id}::reduce`)[0];
  if (!chosenDistractor) return opts;
  // Preserve current shuffled order so layout does not jump unfairly while answering
  return opts.filter((o) => o.id === correct.id || o.id === chosenDistractor.id);
}

export function normalizeAnswer(value: string): string {
  const collapsed = value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (/^[.!?]+$/.test(collapsed)) {
    return collapsed;
  }
  return collapsed.replace(/[.!?]+$/g, '');
}

export function checkQuestionAnswer(question: QuestionItem, submitted: string): boolean {
  if (question.type === 'trace_letter' && submitted === '__TRACED_SELF_CHECK__') {
    return true;
  }
  if (
    question.type === 'match_pair' ||
    question.type === 'number_matching' ||
    question.type === 'drag_drop' ||
    question.type === 'sort_group'
  ) {
    return submitted === '__ALL_MATCHED__' || normalizeAnswer(submitted) === normalizeAnswer(question.correctAnswer);
  }
  if (submitted.trim() === question.correctAnswer.trim()) return true;
  const norm = normalizeAnswer(submitted);
  if (!norm) return false;
  if (norm === normalizeAnswer(question.correctAnswer)) return true;
  if (question.options) {
    const matchedOpt = question.options.find(
      (o) => normalizeAnswer(o.id) === norm || normalizeAnswer(o.label) === norm,
    );
    if (matchedOpt && normalizeAnswer(matchedOpt.id) === normalizeAnswer(question.correctAnswer)) {
      return true;
    }
  }
  if (question.acceptableAnswers?.some((a) => normalizeAnswer(a) === norm)) {
    return true;
  }
  return false;
}

export function addDaysIso(baseIso: string, days: number): string {
  const date = new Date(baseIso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
}

export function calculateSpacedSchedule(
  previousStage: number,
  passedSession: boolean,
  nowIso: string,
): { spacedStage: number; nextReviewAt: string } {
  if (!passedSession) {
    return {
      spacedStage: 0,
      nextReviewAt: addDaysIso(nowIso, SPACED_INTERVAL_DAYS[0]),
    };
  }
  const clampedStage = Math.min(SPACED_INTERVAL_DAYS.length - 1, Math.max(0, previousStage));
  const days = SPACED_INTERVAL_DAYS[clampedStage];
  return {
    spacedStage: Math.min(SPACED_INTERVAL_DAYS.length - 1, clampedStage + 1),
    nextReviewAt: addDaysIso(nowIso, days),
  };
}

export function evaluateUnitProgress(
  existing: UnitProgress | undefined,
  profileId: string,
  unit: LearningUnit,
  session: {
    correctCount: number;
    totalQuestions: number;
    hintsUsed: number;
    endingDifficulty: DifficultyTier;
  },
  config: MasteryRuleConfig,
  nowIso: string,
): UnitProgress {
  const accuracy =
    session.totalQuestions > 0 ? Math.round((session.correctCount / session.totalQuestions) * 100) : 0;
  const minAcc = Math.max(50, Math.min(100, config.minAccuracyPercent));
  const minSessions = Math.max(1, Math.min(5, config.minConsistentSessions));
  const passed = accuracy >= minAcc;

  const prevSessions = existing?.sessionsCompleted ?? 0;
  const prevPassing = existing?.passingSessions ?? 0;
  const nextPassing = passed ? prevPassing + 1 : prevPassing;

  let status: MasteryStatus;
  if (passed) {
    status = nextPassing >= minSessions ? 'mastered' : 'emerging';
  } else if (accuracy >= 50) {
    status = existing?.status === 'mastered' ? 'needs_practice' : 'in_progress';
  } else {
    status = 'needs_practice';
  }

  const spaced = calculateSpacedSchedule(existing?.spacedStage ?? 0, passed, nowIso);

  return {
    id: `${profileId}::${unit.id}`,
    profileId,
    unitId: unit.id,
    domain: unit.domain,
    status,
    sessionsCompleted: prevSessions + 1,
    passingSessions: nextPassing,
    totalAttempts: (existing?.totalAttempts ?? 0) + session.totalQuestions,
    correctCount: (existing?.correctCount ?? 0) + session.correctCount,
    wrongCount: (existing?.wrongCount ?? 0) + Math.max(0, session.totalQuestions - session.correctCount),
    hintsUsed: (existing?.hintsUsed ?? 0) + session.hintsUsed,
    bestAccuracy: Math.max(existing?.bestAccuracy ?? 0, accuracy),
    lastAccuracy: accuracy,
    currentDifficulty: session.endingDifficulty,
    spacedStage: spaced.spacedStage,
    nextReviewAt: spaced.nextReviewAt,
    lastPracticedAt: nowIso,
  };
}

export function isUnitUnlocked(
  unit: LearningUnit,
  progressMap: Map<string, UnitProgress>,
  profile: LearnerProfile,
): boolean {
  if (unit.prerequisites.length === 0) return true;
  if (profile.masteryConfig.unlockByEducatorOverride) return true;
  if (profile.unlockedUnitIds.includes(unit.id)) return true;

  return unit.prerequisites.every((prereqId) => {
    const p = progressMap.get(prereqId);
    return p?.status === 'mastered';
  });
}

export function getDueReviews(
  progressList: UnitProgress[],
  units: LearningUnit[],
  nowIso: string,
): Array<{ unit: LearningUnit; progress: UnitProgress; stageLabel: string }> {
  const nowMs = new Date(nowIso).getTime();
  const unitMap = new Map(units.map((u) => [u.id, u]));
  return progressList
    .filter((p) => p.nextReviewAt !== null && new Date(p.nextReviewAt).getTime() <= nowMs)
    .sort((a, b) => (a.nextReviewAt ?? '').localeCompare(b.nextReviewAt ?? ''))
    .map((progress) => {
      const unit = unitMap.get(progress.unitId);
      if (!unit) return null;
      const stageIdx = Math.min(SPACED_STAGE_LABELS.length - 1, Math.max(0, progress.spacedStage - 1));
      return {
        unit,
        progress,
        stageLabel: progress.status === 'needs_practice' ? 'Latihan penguatan' : SPACED_STAGE_LABELS[stageIdx],
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export function recommendNextUnit(
  units: LearningUnit[],
  progressList: UnitProgress[],
  profile: LearnerProfile,
  nowIso: string,
): { unit: LearningUnit; reason: string } | null {
  const progressMap = new Map(progressList.map((p) => [p.unitId, p]));
  const allowedDomains = new Set(profile.selectedDomains.length > 0 ? profile.selectedDomains : ['reading', 'writing', 'numeracy']);
  const domainUnits = units.filter((u) => allowedDomains.has(u.domain));
  if (domainUnits.length === 0) return null;

  // 1. Due spaced practice / needs_practice first
  const due = getDueReviews(progressList, domainUnits, nowIso);
  if (due.length > 0) {
    return {
      unit: due[0].unit,
      reason: due[0].progress.status === 'needs_practice' ? 'Perlu penguatan kembali' : due[0].stageLabel,
    };
  }

  // 2. Currently in progress or emerging (needs consistency session)
  const active = domainUnits.find((u) => {
    const st = progressMap.get(u.id)?.status;
    return st === 'in_progress' || st === 'emerging' || st === 'needs_practice';
  });
  if (active) {
    const st = progressMap.get(active.id)?.status;
    return {
      unit: active,
      reason: st === 'emerging' ? 'Satu langkah lagi menuju mantap' : 'Lanjutkan materi yang sedang dipelajari',
    };
  }

  // 3. Initial assessment recommendation
  if (profile.initialAssessmentResult) {
    for (const d of profile.initialAssessmentResult.domains) {
      if (!allowedDomains.has(d.domain)) continue;
      const rec = domainUnits.find((u) => u.id === d.recommendedUnitId);
      if (rec && progressMap.get(rec.id)?.status !== 'mastered' && isUnitUnlocked(rec, progressMap, profile)) {
        return { unit: rec, reason: 'Rekomendasi dari asesmen awal' };
      }
    }
  }

  // 4. First unlocked unmastered unit
  const nextUnlocked = domainUnits.find(
    (u) => isUnitUnlocked(u, progressMap, profile) && progressMap.get(u.id)?.status !== 'mastered',
  );
  if (nextUnlocked) {
    return { unit: nextUnlocked, reason: 'Langkah berikutnya di jalur belajarmu' };
  }

  return { unit: domainUnits[0], reason: 'Ulangi materi untuk menjaga ingatan' };
}

export function buildSessionQueue(
  unit: LearningUnit,
  startingDifficulty: DifficultyTier,
  ageMode: AgeMode,
  sessionSeed: string = unit.id,
): QuestionItem[] {
  const eligible = unit.questions.filter(
    (q) => !q.ageVariant || q.ageVariant === 'both' || q.ageVariant === ageMode,
  );
  const pool = eligible.length >= 3 ? eligible : unit.questions;
  // Sort so items closest to startingDifficulty appear first, keeping pedagogical progression
  const ordered = [...pool].sort((a, b) => {
    const da = Math.abs(a.difficulty - startingDifficulty);
    const db = Math.abs(b.difficulty - startingDifficulty);
    if (da !== db) return da - db;
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });

  const pickSlot = createBalancedSlotPicker(`${unit.id}::${sessionSeed}`);
  return ordered.map((q) => {
    let next = q;
    const qSeed = `${sessionSeed}::${q.id}`;
    if (q.options && q.options.length >= 2) {
      const slot = pickSlot(q.options.length);
      const shuffledOptions = shuffleOptionsBalanced(
        q.options,
        (o) => o.id === q.correctAnswer || normalizeAnswer(o.label) === normalizeAnswer(q.correctAnswer),
        qSeed,
        slot,
      );
      const syncedAudio = syncAudioChoiceList(q.audioText, shuffledOptions);
      next = { ...next, options: shuffledOptions, audioText: syncedAudio };
    }
    if (q.sortItems && q.sortItems.length >= 2) {
      next = { ...next, sortItems: shuffleSortItems(q.sortItems, `${qSeed}::sort`) };
    }
    if ((q.type === 'arrange_letters' || q.type === 'build_word') && q.letters && q.letters.length >= 2) {
      next = { ...next, letters: shuffleLetterTiles(q.letters, q.correctAnswer, `${qSeed}::tiles`) };
    }
    return next;
  });
}

export function evaluateInitialAssessment(
  responses: AssessmentResponse[],
  selectedDomains: DomainId[],
  allUnits: LearningUnit[],
): { domains: AssessmentDomainSummary[]; unlockedUnitIds: string[] } {
  const domains: AssessmentDomainSummary[] = [];
  const unlockedUnitIds: string[] = [];

  for (const domain of selectedDomains) {
    const domainUnits = allUnits
      .filter((u) => u.domain === domain)
      .sort((a, b) => a.order - b.order);
    const domainResp = responses.filter((r) => r.domain === domain);
    const correct = domainResp.filter((r) => r.isCorrect).length;
    const total = domainResp.length;

    const masteredSkills: string[] = [];
    const focusSkills: string[] = [];
    let firstMissedIndex = domainResp.length;

    domainResp.forEach((r, idx) => {
      if (r.isCorrect && !r.usedHint) {
        masteredSkills.push(`Level ${r.level}`);
      } else {
        focusSkills.push(`Level ${r.level}`);
        if (firstMissedIndex === domainResp.length) {
          firstMissedIndex = idx;
        }
      }
    });

    // Map consecutive confident answers to a supportive starting unit (never skips too aggressively)
    const startIdx = Math.min(domainUnits.length - 1, Math.max(0, firstMissedIndex));
    const recommendedUnit = domainUnits[startIdx] ?? domainUnits[0];

    if (recommendedUnit) {
      domains.push({
        domain,
        correct,
        total,
        recommendedUnitId: recommendedUnit.id,
        masteredSkills,
        focusSkills: focusSkills.length > 0 ? focusSkills : [`Pengayaan mulai ${recommendedUnit.level}`],
      });
      // Unlock all units up to and including recommended start point
      for (let i = 0; i <= startIdx; i++) {
        unlockedUnitIds.push(domainUnits[i].id);
      }
    }
  }

  return { domains, unlockedUnitIds: Array.from(new Set(unlockedUnitIds)) };
}
