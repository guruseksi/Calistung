import type {
  ActivityAttempt,
  GradeLevel,
  LearnerProfile,
  LearningUnit,
  UnitProgress,
} from '../../models/types';
import { isUnitUnlocked } from './engine';

export const POINTS_PER_LEVEL = 500;
export const POINTS_PER_CORRECT = 25;
export const POINTS_PASS_BONUS = 50;

export function getUnitStars(progress?: UnitProgress): 0 | 1 | 2 | 3 {
  if (!progress || progress.sessionsCompleted <= 0) return 0;
  if (progress.status === 'mastered') return 3;
  if (progress.status === 'emerging' || progress.bestAccuracy >= 80) return 2;
  return 1;
}

export interface LearnerHudStats {
  totalStars: number;
  sessionsCompleted: number;
  masteredCount: number;
  points: number;
  level: number;
  pointsInLevel: number;
  pointsToNextLevel: number;
  levelProgressRatio: number;
}

export function computeLearnerHud(
  progress: UnitProgress[],
  attempts: ActivityAttempt[],
  scopedUnitIds?: Set<string>,
): LearnerHudStats {
  const relevantProgress = scopedUnitIds
    ? progress.filter((p) => scopedUnitIds.has(p.unitId))
    : progress;
  const relevantAttempts = scopedUnitIds
    ? attempts.filter((a) => scopedUnitIds.has(a.unitId))
    : attempts;

  const totalStars = relevantProgress.reduce((sum, p) => sum + getUnitStars(p), 0);
  const masteredCount = relevantProgress.filter((p) => p.status === 'mastered').length;
  const points = relevantAttempts.reduce(
    (sum, a) => sum + Math.max(0, a.correctCount) * POINTS_PER_CORRECT + (a.accuracyPercent >= 80 ? POINTS_PASS_BONUS : 0),
    0,
  );
  const level = Math.floor(points / POINTS_PER_LEVEL) + 1;
  const pointsInLevel = points % POINTS_PER_LEVEL;
  const pointsToNextLevel = POINTS_PER_LEVEL - pointsInLevel;
  const levelProgressRatio = Math.min(1, Math.max(0, pointsInLevel / POINTS_PER_LEVEL));

  return {
    totalStars,
    sessionsCompleted: relevantAttempts.length,
    masteredCount,
    points,
    level,
    pointsInLevel,
    pointsToNextLevel,
    levelProgressRatio,
  };
}

/**
 * Only Level 1 starts unlocked; every subsequent unit stays locked until its
 * prerequisite is mastered (or explicitly unlocked by an educator override).
 */
export function isRoadmapUnitUnlocked(
  unit: LearningUnit,
  firstCoreUnitId: string | undefined,
  progressMap: Map<string, UnitProgress>,
  profile: LearnerProfile,
): boolean {
  if (unit.id === firstCoreUnitId) return true;
  return isUnitUnlocked(unit, progressMap, profile);
}

/**
 * Picks the highlighted active node on a category roadmap strictly sequentially:
 * the first unlocked unmastered level (never skips ahead by grade).
 */
export function getActiveRoadmapUnitId(
  units: LearningUnit[],
  progressMap: Map<string, UnitProgress>,
  profile: LearnerProfile,
  _grade?: GradeLevel,
): string | null {
  if (units.length === 0) return null;
  const firstId = units[0]?.id;

  const isPlayableUnmastered = (u: LearningUnit) => {
    const status = progressMap.get(u.id)?.status ?? 'not_started';
    return status !== 'mastered' && isRoadmapUnitUnlocked(u, firstId, progressMap, profile);
  };

  const nextSequential = units.find(isPlayableUnmastered);
  if (nextSequential) return nextSequential.id;

  return units[units.length - 1]?.id ?? null;
}

export type RoadmapStage = 'Dasar' | 'Berkembang' | 'Lancar' | 'Mahir';

export function getRoadmapStageLabel(index: number, total: number): RoadmapStage {
  if (total <= 1) return 'Dasar';
  const ratio = index / (total - 1);
  if (ratio < 0.28) return 'Dasar';
  if (ratio < 0.56) return 'Berkembang';
  if (ratio < 0.82) return 'Lancar';
  return 'Mahir';
}

export type RoadmapRow =
  | { kind: 'pair'; items: [LearningUnit, LearningUnit] }
  | { kind: 'single'; item: LearningUnit };

/** Groups roadmap units into alternating 2-1-2-1 rows for a balanced winding map. */
export function buildRoadmapRows(units: LearningUnit[]): RoadmapRow[] {
  const rows: RoadmapRow[] = [];
  let i = 0;
  let wantPair = true;
  while (i < units.length) {
    if (wantPair && i + 1 < units.length) {
      rows.push({ kind: 'pair', items: [units[i], units[i + 1]] });
      i += 2;
    } else {
      rows.push({ kind: 'single', item: units[i] });
      i += 1;
    }
    wantPair = !wantPair;
  }
  return rows;
}
