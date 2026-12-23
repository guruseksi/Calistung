import type {
  ActivityAttempt,
  DomainId,
  GradeLevel,
  LeaderboardEntry,
  LearnerProfile,
  LearningUnit,
  MasteryStatus,
  UnitProgress,
} from '../../models/types';
import {
  POINTS_PASS_BONUS,
  POINTS_PER_CORRECT,
  POINTS_PER_LEVEL,
  getUnitStars,
} from '../adaptive-learning/roadmap';
import {
  evaluateKktp,
  getFaseForGrade,
  type FaseInfo,
  type KktpEvaluation,
} from '../reporting/nationalStandards';

export type LeaderboardDomainFilter = 'all' | DomainId;

export interface RankedLeaderboardEntry extends LeaderboardEntry {
  rank: number;
  displayPoints: number;
  displayMastered: number;
  displayAvg: number | null;
}

export interface DomainBreakdownSummary {
  domain: DomainId;
  mastered: number;
  inProgress: number;
  notStarted: number;
  total: number;
  avgAccuracy: number | null;
  progressPercent: number;
  kktp: KktpEvaluation | null;
  summaryText: string;
}

export interface UnitScoreRow {
  unitId: string;
  domain: DomainId;
  levelNumber: number;
  levelCode: string;
  title: string;
  status: MasteryStatus;
  sessionsCompleted: number;
  bestAccuracy: number;
  lastAccuracy: number;
  stars: 0 | 1 | 2 | 3;
  kktp: KktpEvaluation | null;
  lastPracticedAt: string | null;
}

export interface StudentAchievementReport {
  profile: LearnerProfile;
  fase: FaseInfo;
  points: number;
  level: number;
  totalStars: number;
  masteredCount: number;
  totalUnits: number;
  overallProgressPercent: number;
  sessionsCompleted: number;
  totalMinutesActive: number;
  avgAccuracy: number | null;
  overallKktp: KktpEvaluation | null;
  domains: DomainBreakdownSummary[];
  unitRows: UnitScoreRow[];
}

function calcAvgAccuracy(list: ActivityAttempt[]): number | null {
  if (list.length === 0) return null;
  const sum = list.reduce((acc, a) => acc + Math.max(0, Math.min(100, a.accuracyPercent)), 0);
  return Math.round(sum / list.length);
}

function calcProgressFallbackAvg(list: UnitProgress[]): number | null {
  const active = list.filter((p) => p.sessionsCompleted > 0);
  if (active.length === 0) return null;
  const sum = active.reduce((acc, p) => acc + Math.max(0, Math.min(100, p.bestAccuracy)), 0);
  return Math.round(sum / active.length);
}

/**
 * Computes a permanent leaderboard snapshot for a learner profile.
 * Falls back gracefully to permanent `UnitProgress` scores if 30-day detailed
 * attempts have already been pruned, preserving permanent rankings forever.
 */
export function computeLeaderboardEntry(
  profile: LearnerProfile,
  progress: UnitProgress[],
  attempts: ActivityAttempt[],
  allUnits: LearningUnit[],
  nowIso: string = new Date().toISOString(),
  previousEntry?: LeaderboardEntry,
): LeaderboardEntry {
  const progressMap = new Map(progress.map((p) => [p.unitId, p]));
  const totalUnits = allUnits.length;

  const domainUnits: Record<DomainId, LearningUnit[]> = {
    reading: allUnits.filter((u) => u.domain === 'reading'),
    writing: allUnits.filter((u) => u.domain === 'writing'),
    numeracy: allUnits.filter((u) => u.domain === 'numeracy'),
  };

  const countMastered = (domain: DomainId) =>
    domainUnits[domain].filter((u) => progressMap.get(u.id)?.status === 'mastered').length;

  const readingMastered = countMastered('reading');
  const writingMastered = countMastered('writing');
  const numeracyMastered = countMastered('numeracy');
  const masteredCount = readingMastered + writingMastered + numeracyMastered;

  const totalStars = allUnits.reduce((sum, u) => sum + getUnitStars(progressMap.get(u.id)), 0);

  const computedPoints = attempts.reduce(
    (sum, a) =>
      sum +
      Math.max(0, a.correctCount) * POINTS_PER_CORRECT +
      (a.accuracyPercent >= 80 ? POINTS_PASS_BONUS : 0),
    0,
  );
  // Keep highest permanent score if detailed 30-day attempt logs were pruned later.
  const floorFromProgress = masteredCount * (POINTS_PASS_BONUS + POINTS_PER_CORRECT * 4);
  const points = Math.max(computedPoints, previousEntry?.points ?? 0, floorFromProgress);
  const level = Math.floor(points / POINTS_PER_LEVEL) + 1;

  const avgFromAttempts = calcAvgAccuracy(attempts);
  const avgFromProgress = calcProgressFallbackAvg(progress);
  const avgAccuracy = avgFromAttempts ?? avgFromProgress ?? previousEntry?.avgAccuracy ?? 0;

  const bestFromAttempts =
    attempts.length > 0 ? Math.max(...attempts.map((a) => Math.round(a.accuracyPercent))) : 0;
  const bestFromProgress =
    progress.length > 0 ? Math.max(...progress.map((p) => Math.round(p.bestAccuracy))) : 0;
  const bestAccuracy = Math.max(bestFromAttempts, bestFromProgress, previousEntry?.bestAccuracy ?? 0);

  const domainAvg = (domain: DomainId, fallback: number | null): number | null => {
    const domAttempts = attempts.filter((a) => a.domain === domain);
    const fromAtt = calcAvgAccuracy(domAttempts);
    if (fromAtt !== null) return fromAtt;
    const domProgress = progress.filter((p) => p.domain === domain);
    return calcProgressFallbackAvg(domProgress) ?? fallback;
  };

  const progressSessions = progress.reduce((sum, p) => sum + Math.max(0, p.sessionsCompleted), 0);
  const sessionsCompleted = Math.max(
    attempts.length,
    progressSessions,
    previousEntry?.sessionsCompleted ?? 0,
  );

  return {
    id: profile.id,
    profileId: profile.id,
    nickname: profile.nickname.trim() || 'Sahabat Belajar',
    gradeLevel: (profile.gradeLevel ?? 1) as GradeLevel,
    gender: profile.gender === 'girl' ? 'girl' : 'boy',
    avatarId: profile.avatarId || (profile.gender === 'girl' ? 'girl' : 'boy'),
    points,
    level,
    totalStars,
    masteredCount,
    totalUnits,
    avgAccuracy,
    bestAccuracy,
    readingMastered,
    writingMastered,
    numeracyMastered,
    readingAvg: domainAvg('reading', previousEntry?.readingAvg ?? null),
    writingAvg: domainAvg('writing', previousEntry?.writingAvg ?? null),
    numeracyAvg: domainAvg('numeracy', previousEntry?.numeracyAvg ?? null),
    sessionsCompleted,
    totalMinutesActive: Math.max(0, profile.totalMinutesActive, previousEntry?.totalMinutesActive ?? 0),
    updatedAt: nowIso,
  };
}

function getDomainScore(entry: LeaderboardEntry, filter: LeaderboardDomainFilter) {
  if (filter === 'reading') {
    return {
      mastered: entry.readingMastered,
      avg: entry.readingAvg,
      points: entry.readingMastered * 150 + (entry.readingAvg ?? 0),
    };
  }
  if (filter === 'writing') {
    return {
      mastered: entry.writingMastered,
      avg: entry.writingAvg,
      points: entry.writingMastered * 150 + (entry.writingAvg ?? 0),
    };
  }
  if (filter === 'numeracy') {
    return {
      mastered: entry.numeracyMastered,
      avg: entry.numeracyAvg,
      points: entry.numeracyMastered * 150 + (entry.numeracyAvg ?? 0),
    };
  }
  return {
    mastered: entry.masteredCount,
    avg: entry.sessionsCompleted > 0 || entry.masteredCount > 0 ? entry.avgAccuracy : null,
    points: entry.points,
  };
}

/**
 * Deterministic multi-key leaderboard ranking.
 */
export function rankLeaderboardEntries(
  entries: LeaderboardEntry[],
  filter: LeaderboardDomainFilter = 'all',
): RankedLeaderboardEntry[] {
  const sorted = [...entries].sort((a, b) => {
    const sa = getDomainScore(a, filter);
    const sb = getDomainScore(b, filter);
    if (sb.points !== sa.points) return sb.points - sa.points;
    if (sb.mastered !== sa.mastered) return sb.mastered - sa.mastered;
    if ((sb.avg ?? -1) !== (sa.avg ?? -1)) return (sb.avg ?? -1) - (sa.avg ?? -1);
    if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
    if (b.totalMinutesActive !== a.totalMinutesActive) return b.totalMinutesActive - a.totalMinutesActive;
    return a.nickname.localeCompare(b.nickname, 'id');
  });

  return sorted.map((entry, idx) => {
    const sc = getDomainScore(entry, filter);
    return {
      ...entry,
      rank: idx + 1,
      displayPoints: filter === 'all' ? entry.points : sc.points,
      displayMastered: sc.mastered,
      displayAvg: sc.avg,
    };
  });
}

function buildShortDomainNote(
  domain: DomainId,
  mastered: number,
  inProgress: number,
  total: number,
  avg: number | null,
): string {
  const label = domain === 'reading' ? 'Membaca' : domain === 'writing' ? 'Menulis' : 'Berhitung';
  if (mastered === 0 && inProgress === 0) {
    return `Belum dimulai. Ajak berlatih dari Level 1 ${label}.`;
  }
  if (mastered >= total) {
    return `Semua ${total} level ${label} tuntas dikuasai.`;
  }
  if (avg !== null) {
    const kktp = evaluateKktp(avg);
    if (kktp.id === 'sangat_baik') return `Sangat baik (${avg}%). Lanjut ke level berikutnya.`;
    if (kktp.id === 'baik') return `Berkembang baik (${avg}%). Jaga latihan rutin.`;
    if (kktp.id === 'cukup') return `Cukup baik (${avg}%). Perlu penguatan bertahap.`;
    return `Perlu pendampingan lembut (${avg}%). Ulang dari dasar.`;
  }
  return `${mastered} dari ${total} level dikuasai.`;
}

/**
 * Generates a neat, concise achievement & score breakdown for a specific student
 * used in the Parent Area (Panel Pendamping) when clicking a student's name.
 */
export function buildStudentAchievementReport(
  profile: LearnerProfile,
  progress: UnitProgress[],
  attempts: ActivityAttempt[],
  allUnits: LearningUnit[],
): StudentAchievementReport {
  const grade: GradeLevel = (profile.gradeLevel ?? 1) as GradeLevel;
  const fase = getFaseForGrade(grade);
  const progressMap = new Map(progress.map((p) => [p.unitId, p]));

  const unitRows: UnitScoreRow[] = [];
  const domains: DomainBreakdownSummary[] = (['reading', 'writing', 'numeracy'] as DomainId[]).map(
    (domain) => {
      const units = allUnits.filter((u) => u.domain === domain);
      let mastered = 0;
      let inProgress = 0;
      let notStarted = 0;

      units.forEach((u, idx) => {
        const p = progressMap.get(u.id);
        const status: MasteryStatus = p?.status ?? 'not_started';
        if (status === 'mastered') mastered += 1;
        else if (status === 'not_started') notStarted += 1;
        else inProgress += 1;

        const sessionsCompleted = p?.sessionsCompleted ?? 0;
        const bestAccuracy = Math.round(p?.bestAccuracy ?? 0);
        const lastAccuracy = Math.round(p?.lastAccuracy ?? 0);
        const hasScore = sessionsCompleted > 0;
        unitRows.push({
          unitId: u.id,
          domain,
          levelNumber: idx + 1,
          levelCode: u.level,
          title: u.title,
          status,
          sessionsCompleted,
          bestAccuracy,
          lastAccuracy,
          stars: getUnitStars(p),
          kktp: hasScore ? evaluateKktp(bestAccuracy) : null,
          lastPracticedAt: p?.lastPracticedAt ?? null,
        });
      });

      const domAttempts = attempts.filter((a) => a.domain === domain);
      const domAvg =
        calcAvgAccuracy(domAttempts) ?? calcProgressFallbackAvg(progress.filter((p) => p.domain === domain));
      const total = units.length;
      return {
        domain,
        mastered,
        inProgress,
        notStarted,
        total,
        avgAccuracy: domAvg,
        progressPercent: total > 0 ? Math.round((mastered / total) * 100) : 0,
        kktp: domAvg !== null ? evaluateKktp(domAvg) : null,
        summaryText: buildShortDomainNote(domain, mastered, inProgress, total, domAvg),
      };
    },
  );

  const masteredCount = domains.reduce((sum, d) => sum + d.mastered, 0);
  const totalUnits = allUnits.length;
  const totalStars = unitRows.reduce((sum, r) => sum + r.stars, 0);
  const avgAccuracy = calcAvgAccuracy(attempts) ?? calcProgressFallbackAvg(progress);
  const computedPoints = attempts.reduce(
    (sum, a) =>
      sum +
      Math.max(0, a.correctCount) * POINTS_PER_CORRECT +
      (a.accuracyPercent >= 80 ? POINTS_PASS_BONUS : 0),
    0,
  );
  const points = Math.max(computedPoints, masteredCount * (POINTS_PASS_BONUS + POINTS_PER_CORRECT * 4));
  const sessionsCompleted = Math.max(
    attempts.length,
    progress.reduce((sum, p) => sum + p.sessionsCompleted, 0),
  );

  return {
    profile,
    fase,
    points,
    level: Math.floor(points / POINTS_PER_LEVEL) + 1,
    totalStars,
    masteredCount,
    totalUnits,
    overallProgressPercent: totalUnits > 0 ? Math.round((masteredCount / totalUnits) * 100) : 0,
    sessionsCompleted,
    totalMinutesActive: Math.max(0, profile.totalMinutesActive),
    avgAccuracy,
    overallKktp: avgAccuracy !== null ? evaluateKktp(avgAccuracy) : null,
    domains,
    unitRows,
  };
}

/**
 * Computes which unit IDs become newly unlocked across all domains compared to
 * a previously seen set of unlocked unit IDs. Used to fire surprise unlock
 * confetti once per newly unlocked level.
 */
export function findNewlyUnlockedUnits(
  previousUnlockedIds: Iterable<string>,
  currentUnlockedIds: Iterable<string>,
): string[] {
  const prev = new Set(previousUnlockedIds);
  const fresh: string[] = [];
  for (const id of currentUnlockedIds) {
    if (!prev.has(id)) fresh.push(id);
  }
  return fresh;
}
