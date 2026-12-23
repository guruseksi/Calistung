import type { LearningUnit } from '../../models/types';
import { buildRoadmapRows } from './roadmap';

export const MAP_WIDTH = 440;
export const TOP_OFFSET = 64;
export const ROW_SPACING = 156;
export const BOTTOM_PAD = 128;
export const LEFT_X = 128;
export const RIGHT_X = 312;
export const CENTER_X = 220;

export type NodeSlot = 'left' | 'right' | 'center';

export interface NodePoint {
  unit: LearningUnit;
  index: number;
  rowIndex: number;
  slot: NodeSlot;
  x: number;
  y: number;
}

export interface CubicSegment {
  p0: { x: number; y: number };
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  p3: { x: number; y: number };
}

export interface RoadLayout {
  width: number;
  height: number;
  points: NodePoint[];
  rowCount: number;
  stageMarkers: Array<{ rowIndex: number; y: number; index: number }>;
}

export function computeRoadLayout(units: LearningUnit[]): RoadLayout {
  const rows = buildRoadmapRows(units);
  const points: NodePoint[] = [];
  let runningIdx = 0;

  rows.forEach((row, rIdx) => {
    const y = TOP_OFFSET + rIdx * ROW_SPACING;
    if (row.kind === 'pair') {
      points.push({ unit: row.items[0], index: runningIdx++, rowIndex: rIdx, slot: 'left', x: LEFT_X, y });
      points.push({ unit: row.items[1], index: runningIdx++, rowIndex: rIdx, slot: 'right', x: RIGHT_X, y });
    } else {
      points.push({ unit: row.item, index: runningIdx++, rowIndex: rIdx, slot: 'center', x: CENTER_X, y });
    }
  });

  const height = TOP_OFFSET + Math.max(0, rows.length - 1) * ROW_SPACING + BOTTOM_PAD;
  return {
    width: MAP_WIDTH,
    height,
    points,
    rowCount: rows.length,
    stageMarkers: [],
  };
}

/**
 * Generates C1-continuous cubic Bézier segments forming a smooth serpentine
 * stadium road. Horizontal tangents at every left/right/center station prevent
 * sharp kinks while sweeping wide enough around outer lanes to keep labels clear.
 */
export function buildCubicSegments(points: ReadonlyArray<Pick<NodePoint, 'x' | 'y' | 'slot'>>): CubicSegment[] {
  if (points.length < 2) return [];

  const segments: CubicSegment[] = [];
  const rightOuterHandle = MAP_WIDTH - 4; // B_x peaks around ~396, leaving >28px outer margin for road stroke
  const leftOuterHandle = 4; // Symmetric mirror; B_x dips around ~44

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];

    if (prev.slot === 'left' && curr.slot === 'right') {
      const span = (curr.x - prev.x) / 3;
      segments.push({
        p0: { x: prev.x, y: prev.y },
        p1: { x: prev.x + span, y: prev.y },
        p2: { x: curr.x - span, y: curr.y },
        p3: { x: curr.x, y: curr.y },
      });
    } else if (prev.slot === 'right' && curr.slot === 'center') {
      segments.push({
        p0: { x: prev.x, y: prev.y },
        p1: { x: rightOuterHandle, y: prev.y },
        p2: { x: rightOuterHandle, y: curr.y },
        p3: { x: curr.x, y: curr.y },
      });
    } else if (prev.slot === 'center' && curr.slot === 'left') {
      segments.push({
        p0: { x: prev.x, y: prev.y },
        p1: { x: leftOuterHandle, y: prev.y },
        p2: { x: leftOuterHandle, y: curr.y },
        p3: { x: curr.x, y: curr.y },
      });
    } else {
      const midY = (prev.y + curr.y) / 2;
      segments.push({
        p0: { x: prev.x, y: prev.y },
        p1: { x: prev.x, y: midY },
        p2: { x: curr.x, y: midY },
        p3: { x: curr.x, y: curr.y },
      });
    }
  }

  return segments;
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function segmentsToSvgPath(segments: ReadonlyArray<CubicSegment>): string {
  if (segments.length === 0) return '';
  const first = segments[0].p0;
  const parts: string[] = [`M ${fmt(first.x)} ${fmt(first.y)}`];
  for (const s of segments) {
    parts.push(
      `C ${fmt(s.p1.x)} ${fmt(s.p1.y)}, ${fmt(s.p2.x)} ${fmt(s.p2.y)}, ${fmt(s.p3.x)} ${fmt(s.p3.y)}`,
    );
  }
  return parts.join(' ');
}

export function buildSmoothRoadPath(points: ReadonlyArray<Pick<NodePoint, 'x' | 'y' | 'slot'>>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;
  return segmentsToSvgPath(buildCubicSegments(points));
}

export function evalCubicPoint(seg: CubicSegment, t: number): { x: number; y: number } {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * seg.p0.x + 3 * uu * t * seg.p1.x + 3 * u * tt * seg.p2.x + ttt * seg.p3.x,
    y: uuu * seg.p0.y + 3 * uu * t * seg.p1.y + 3 * u * tt * seg.p2.y + ttt * seg.p3.y,
  };
}

export function evalCubicTangent(seg: CubicSegment, t: number): { x: number; y: number } {
  const u = 1 - t;
  const dx =
    3 * u * u * (seg.p1.x - seg.p0.x) +
    6 * u * t * (seg.p2.x - seg.p1.x) +
    3 * t * t * (seg.p3.x - seg.p2.x);
  const dy =
    3 * u * u * (seg.p1.y - seg.p0.y) +
    6 * u * t * (seg.p2.y - seg.p1.y) +
    3 * t * t * (seg.p3.y - seg.p2.y);
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/**
 * Generates evenly spaced chevron direction guide points along the full road
 * (excluding stations right under the level buttons) so the road's visual flow
 * reads effortlessly even before the learner scrolls.
 */
export function buildRoadFlowChevrons(
  points: ReadonlyArray<Pick<NodePoint, 'x' | 'y' | 'slot'>>,
  minNodeClearance = 56,
): Array<{ x: number; y: number; angleDeg: number; segmentIndex: number }> {
  const segments = buildCubicSegments(points);
  const chevrons: Array<{ x: number; y: number; angleDeg: number; segmentIndex: number }> = [];

  segments.forEach((seg, segmentIndex) => {
    const isStraight = Math.abs(seg.p0.y - seg.p3.y) < 1;
    const samples = isStraight ? [0.5] : [0.34, 0.52, 0.7];
    for (const t of samples) {
      const pt = evalCubicPoint(seg, t);
      const tooClose = points.some((n) => Math.hypot(n.x - pt.x, n.y - pt.y) < minNodeClearance);
      if (tooClose) continue;
      const tan = evalCubicTangent(seg, t);
      const angleDeg = (Math.atan2(tan.y, tan.x) * 180) / Math.PI;
      chevrons.push({ x: pt.x, y: pt.y, angleDeg, segmentIndex });
    }
  });

  return chevrons;
}
