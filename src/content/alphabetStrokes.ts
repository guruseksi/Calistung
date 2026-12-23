export interface StrokePoint {
  x: number;
  y: number;
}

export type StrokePolyline = StrokePoint[];

/**
 * Garis bantu buku garis halus SD (ternormalisasi terhadap tinggi kotak huruf [0..1]).
 */
export const LINE_ASC = 0.18;
export const LINE_MID = 0.44;
export const LINE_BASE = 0.72;
export const LINE_DESC = 0.88;

function line(x1: number, y1: number, x2: number, y2: number, steps = 10): StrokePolyline {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t });
  }
  return pts;
}

function arc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startDeg: number,
  endDeg: number,
  steps = 18
): StrokePolyline {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const deg = startDeg + ((endDeg - startDeg) * i) / steps;
    const rad = (deg * Math.PI) / 180;
    pts.push({ x: cx + Math.cos(rad) * rx, y: cy + Math.sin(rad) * ry });
  }
  return pts;
}

function join(...parts: StrokePolyline[]): StrokePolyline {
  const out: StrokePoint[] = [];
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 1) {
      const pt = part[i];
      const prev = out[out.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.002) {
        out.push(pt);
      }
    }
  }
  return out;
}

/**
 * 26 huruf kapital A–Z (gaya manuskrip tegak standar SD Indonesia).
 */
export const LETTER_STROKES_UPPER: Record<string, StrokePolyline[]> = {
  A: [line(0.5, 0.18, 0.28, 0.72), line(0.5, 0.18, 0.72, 0.72), line(0.35, 0.54, 0.65, 0.54)],
  B: [
    line(0.34, 0.18, 0.34, 0.72),
    join(line(0.34, 0.18, 0.52, 0.18, 6), arc(0.52, 0.31, 0.13, 0.13, -90, 90, 16), line(0.52, 0.44, 0.34, 0.44, 6)),
    join(line(0.34, 0.44, 0.54, 0.44, 6), arc(0.54, 0.58, 0.15, 0.14, -90, 90, 16), line(0.54, 0.72, 0.34, 0.72, 6)),
  ],
  C: [arc(0.52, 0.45, 0.21, 0.27, -38, -322, 28)],
  D: [
    line(0.33, 0.18, 0.33, 0.72),
    join(line(0.33, 0.18, 0.47, 0.18, 6), arc(0.47, 0.45, 0.23, 0.27, -90, 90, 24), line(0.47, 0.72, 0.33, 0.72, 6)),
  ],
  E: [
    line(0.34, 0.18, 0.34, 0.72),
    line(0.34, 0.18, 0.66, 0.18),
    line(0.34, 0.44, 0.61, 0.44),
    line(0.34, 0.72, 0.66, 0.72),
  ],
  F: [line(0.35, 0.18, 0.35, 0.72), line(0.35, 0.18, 0.66, 0.18), line(0.35, 0.44, 0.6, 0.44)],
  G: [
    join(arc(0.51, 0.45, 0.21, 0.27, -36, -345, 28), line(0.713, 0.52, 0.713, 0.47, 4)),
    line(0.52, 0.47, 0.713, 0.47),
  ],
  H: [line(0.32, 0.18, 0.32, 0.72), line(0.68, 0.18, 0.68, 0.72), line(0.32, 0.44, 0.68, 0.44)],
  I: [line(0.5, 0.18, 0.5, 0.72), line(0.39, 0.18, 0.61, 0.18), line(0.39, 0.72, 0.61, 0.72)],
  J: [
    join(line(0.58, 0.18, 0.58, 0.56, 10), arc(0.46, 0.56, 0.12, 0.16, 0, 165, 18)),
    line(0.44, 0.18, 0.66, 0.18),
  ],
  K: [line(0.33, 0.18, 0.33, 0.72), line(0.66, 0.18, 0.33, 0.47), line(0.44, 0.38, 0.68, 0.72)],
  L: [line(0.35, 0.18, 0.35, 0.72), line(0.35, 0.72, 0.66, 0.72)],
  M: [
    line(0.26, 0.18, 0.26, 0.72),
    line(0.26, 0.18, 0.5, 0.56),
    line(0.74, 0.18, 0.5, 0.56),
    line(0.74, 0.18, 0.74, 0.72),
  ],
  N: [line(0.32, 0.18, 0.32, 0.72), line(0.32, 0.18, 0.68, 0.72), line(0.68, 0.18, 0.68, 0.72)],
  O: [arc(0.5, 0.45, 0.21, 0.27, -90, -450, 32)],
  P: [
    line(0.35, 0.18, 0.35, 0.72),
    join(line(0.35, 0.18, 0.52, 0.18, 6), arc(0.52, 0.32, 0.15, 0.14, -90, 90, 18), line(0.52, 0.46, 0.35, 0.46, 6)),
  ],
  Q: [arc(0.5, 0.45, 0.21, 0.27, -90, -450, 32), line(0.56, 0.58, 0.72, 0.73)],
  R: [
    line(0.34, 0.18, 0.34, 0.72),
    join(line(0.34, 0.18, 0.52, 0.18, 6), arc(0.52, 0.32, 0.15, 0.14, -90, 90, 18), line(0.52, 0.46, 0.34, 0.46, 6)),
    line(0.5, 0.46, 0.68, 0.72),
  ],
  S: [join(arc(0.5, 0.31, 0.16, 0.13, -22, -270, 18), arc(0.5, 0.58, 0.17, 0.14, -90, 158, 18))],
  T: [line(0.5, 0.18, 0.5, 0.72), line(0.3, 0.18, 0.7, 0.18)],
  U: [join(line(0.32, 0.18, 0.32, 0.54, 8), arc(0.5, 0.54, 0.18, 0.18, 180, 0, 20), line(0.68, 0.54, 0.68, 0.18, 8))],
  V: [line(0.29, 0.18, 0.5, 0.72), line(0.71, 0.18, 0.5, 0.72)],
  W: [
    line(0.23, 0.18, 0.36, 0.72),
    line(0.36, 0.72, 0.5, 0.38),
    line(0.5, 0.38, 0.64, 0.72),
    line(0.64, 0.72, 0.77, 0.18),
  ],
  X: [line(0.31, 0.18, 0.69, 0.72), line(0.69, 0.18, 0.31, 0.72)],
  Y: [line(0.3, 0.18, 0.5, 0.46), line(0.7, 0.18, 0.5, 0.46), line(0.5, 0.46, 0.5, 0.72)],
  Z: [line(0.31, 0.18, 0.69, 0.18), line(0.69, 0.18, 0.31, 0.72), line(0.31, 0.72, 0.69, 0.72)],
};

/**
 * 26 huruf kecil a–z (manuskrip tunggal / single-story a dan g untuk anak SD).
 */
export const LETTER_STROKES_LOWER: Record<string, StrokePolyline[]> = {
  a: [arc(0.48, 0.58, 0.125, 0.14, -40, -400, 28), line(0.605, 0.44, 0.605, 0.72)],
  b: [line(0.39, 0.18, 0.39, 0.72), arc(0.515, 0.58, 0.125, 0.14, -180, 180, 28)],
  c: [arc(0.51, 0.58, 0.13, 0.14, -36, -324, 24)],
  d: [arc(0.485, 0.58, 0.125, 0.14, -40, -400, 28), line(0.61, 0.18, 0.61, 0.72)],
  e: [join(line(0.37, 0.58, 0.63, 0.58, 8), arc(0.5, 0.58, 0.13, 0.14, 0, -322, 26))],
  f: [join(arc(0.55, 0.27, 0.08, 0.09, -20, -180, 14), line(0.47, 0.27, 0.47, 0.72, 10)), line(0.39, 0.44, 0.59, 0.44)],
  g: [
    arc(0.485, 0.58, 0.125, 0.14, -40, -400, 28),
    join(line(0.61, 0.44, 0.61, 0.76, 8), arc(0.5, 0.76, 0.11, 0.12, 0, 155, 16)),
  ],
  h: [
    line(0.38, 0.18, 0.38, 0.72),
    join(arc(0.5, 0.54, 0.12, 0.1, 180, 360, 16), line(0.62, 0.54, 0.62, 0.72, 6)),
  ],
  i: [line(0.5, 0.44, 0.5, 0.72), line(0.5, 0.295, 0.5, 0.31, 2)],
  j: [
    join(line(0.53, 0.44, 0.53, 0.77, 8), arc(0.44, 0.77, 0.09, 0.11, 0, 150, 14)),
    line(0.53, 0.295, 0.53, 0.31, 2),
  ],
  k: [line(0.39, 0.18, 0.39, 0.72), line(0.61, 0.44, 0.39, 0.58), line(0.47, 0.53, 0.62, 0.72)],
  l: [line(0.5, 0.18, 0.5, 0.72)],
  m: [
    line(0.28, 0.44, 0.28, 0.72),
    join(arc(0.39, 0.54, 0.11, 0.1, 180, 360, 14), line(0.5, 0.54, 0.5, 0.72, 6)),
    join(arc(0.61, 0.54, 0.11, 0.1, 180, 360, 14), line(0.72, 0.54, 0.72, 0.72, 6)),
  ],
  n: [
    line(0.38, 0.44, 0.38, 0.72),
    join(arc(0.5, 0.54, 0.12, 0.1, 180, 360, 16), line(0.62, 0.54, 0.62, 0.72, 6)),
  ],
  o: [arc(0.5, 0.58, 0.13, 0.14, -90, -450, 28)],
  p: [line(0.39, 0.44, 0.39, 0.88), arc(0.515, 0.58, 0.125, 0.14, -180, 180, 28)],
  q: [arc(0.485, 0.58, 0.125, 0.14, -40, -400, 28), line(0.61, 0.44, 0.61, 0.88)],
  r: [line(0.42, 0.44, 0.42, 0.72), arc(0.52, 0.54, 0.1, 0.1, 180, 315, 14)],
  s: [join(arc(0.5, 0.51, 0.11, 0.07, -22, -270, 16), arc(0.5, 0.65, 0.12, 0.07, -90, 158, 16))],
  t: [join(line(0.49, 0.26, 0.49, 0.64, 10), arc(0.56, 0.64, 0.07, 0.08, 180, 95, 10)), line(0.4, 0.44, 0.59, 0.44)],
  u: [join(line(0.38, 0.44, 0.38, 0.61, 6), arc(0.5, 0.61, 0.12, 0.11, 180, 0, 16)), line(0.62, 0.44, 0.62, 0.72)],
  v: [line(0.37, 0.44, 0.5, 0.72), line(0.63, 0.44, 0.5, 0.72)],
  w: [
    line(0.29, 0.44, 0.39, 0.72),
    line(0.39, 0.72, 0.5, 0.5),
    line(0.5, 0.5, 0.61, 0.72),
    line(0.61, 0.72, 0.71, 0.44),
  ],
  x: [line(0.38, 0.44, 0.62, 0.72), line(0.62, 0.44, 0.38, 0.72)],
  y: [line(0.38, 0.44, 0.5, 0.71), line(0.62, 0.44, 0.42, 0.88)],
  z: [line(0.38, 0.44, 0.62, 0.44), line(0.62, 0.44, 0.38, 0.72), line(0.38, 0.72, 0.62, 0.72)],
};

export function getLetterStrokes(char: string): StrokePolyline[] | null {
  if (!char || char.length !== 1) return null;
  if (LETTER_STROKES_UPPER[char]) return LETTER_STROKES_UPPER[char];
  if (LETTER_STROKES_LOWER[char]) return LETTER_STROKES_LOWER[char];
  return null;
}

/**
 * Mengembalikan transformasi kotak huruf bujur sangkar di tengah kanvas
 * agar proporsi huruf tetap rapi baik di layar lebar maupun ponsel.
 */
export function getGlyphBoxTransform(w: number, h: number): { originX: number; originY: number; scale: number } {
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const scale = Math.min(safeH, safeW * 0.96);
  return {
    originX: (safeW - scale) / 2,
    originY: (safeH - scale) / 2,
    scale,
  };
}

export function glyphToCanvas(
  pt: StrokePoint,
  w: number,
  h: number
): StrokePoint {
  const { originX, originY, scale } = getGlyphBoxTransform(w, h);
  return {
    x: originX + pt.x * scale,
    y: originY + pt.y * scale,
  };
}

function polylineLength(pts: StrokePolyline): number {
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return total;
}

export function isDotStroke(pts: StrokePolyline): boolean {
  return polylineLength(pts) < 0.03;
}

export function sampleStrokePolylines(strokes: StrokePolyline[], step = 0.025): StrokePoint[] {
  const sampled: StrokePoint[] = [];
  for (const stroke of strokes) {
    if (stroke.length === 0) continue;
    if (stroke.length === 1 || isDotStroke(stroke)) {
      sampled.push(stroke[0]);
      continue;
    }
    sampled.push(stroke[0]);
    let carry = 0;
    for (let i = 1; i < stroke.length; i += 1) {
      const a = stroke[i - 1];
      const b = stroke[i];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 1e-5) continue;
      let dist = step - carry;
      while (dist <= segLen) {
        const t = dist / segLen;
        sampled.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        dist += step;
      }
      carry = segLen - (dist - step);
    }
    const last = stroke[stroke.length - 1];
    const prev = sampled[sampled.length - 1];
    if (!prev || Math.hypot(last.x - prev.x, last.y - prev.y) > step * 0.5) {
      sampled.push(last);
    }
  }
  return sampled;
}

function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    const ex = px - ax;
    const ey = py - ay;
    return ex * ex + ey * ey;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

/**
 * Menghitung persentase cakupan titik panduan huruf yang berhasil ditebalkan pengguna (0..1).
 * `userCanvasStrokes` berisi koordinat ternormalisasi kanvas [0..1, 0..1].
 */
export function computeStrokeCoverage(
  guideStrokes: StrokePolyline[],
  userCanvasStrokes: StrokePolyline[],
  canvasW: number,
  canvasH: number,
  toleranceNorm = 0.088
): number {
  if (guideStrokes.length === 0 || userCanvasStrokes.length === 0) return 0;
  const guideSamples = sampleStrokePolylines(guideStrokes, 0.025);
  if (guideSamples.length === 0) return 0;

  const { scale } = getGlyphBoxTransform(canvasW, canvasH);
  const tolPx = toleranceNorm * scale;
  const tolSq = tolPx * tolPx;

  const userPx = userCanvasStrokes
    .filter((s) => s.length > 0)
    .map((s) => s.map((p) => ({ x: p.x * canvasW, y: p.y * canvasH })));

  if (userPx.length === 0) return 0;

  let covered = 0;
  for (const gp of guideSamples) {
    const cp = glyphToCanvas(gp, canvasW, canvasH);
    let hit = false;
    for (const stroke of userPx) {
      if (stroke.length === 1) {
        const dx = cp.x - stroke[0].x;
        const dy = cp.y - stroke[0].y;
        if (dx * dx + dy * dy <= tolSq) {
          hit = true;
          break;
        }
      } else {
        for (let i = 1; i < stroke.length; i += 1) {
          if (distToSegmentSq(cp.x, cp.y, stroke[i - 1].x, stroke[i - 1].y, stroke[i].x, stroke[i].y) <= tolSq) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
    }
    if (hit) covered += 1;
  }

  return Math.max(0, Math.min(1, covered / guideSamples.length));
}

function tracePolyline(ctx: CanvasRenderingContext2D, pts: StrokePoint[], w: number, h: number): void {
  if (pts.length === 0) return;
  const first = glyphToCanvas(pts[0], w, h);
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < pts.length; i += 1) {
    const p = glyphToCanvas(pts[i], w, h);
    ctx.lineTo(p.x, p.y);
  }
}

function drawNotebookLines(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const { originY, scale } = getGlyphBoxTransform(w, h);
  const yAsc = originY + LINE_ASC * scale;
  const yMid = originY + LINE_MID * scale;
  const yBase = originY + LINE_BASE * scale;
  const yDesc = originY + LINE_DESC * scale;

  ctx.save();
  // Latar lembut jalur huruf kecil (x-height)
  ctx.fillStyle = 'rgba(237, 233, 254, 0.34)';
  ctx.fillRect(0, yMid, w, yBase - yMid);

  // Garis atas (ascender) & bawah (descender)
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(18, yAsc);
  ctx.lineTo(w - 18, yAsc);
  ctx.moveTo(18, yDesc);
  ctx.lineTo(w - 18, yDesc);
  ctx.stroke();

  // Garis tengah putus-putus (midline)
  ctx.strokeStyle = 'rgba(124, 58, 237, 0.32)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(18, yMid);
  ctx.lineTo(w - 18, yMid);
  ctx.stroke();
  ctx.setLineDash([]);

  // Garis dasar utama (baseline)
  ctx.strokeStyle = 'rgba(91, 33, 182, 0.42)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(18, yBase);
  ctx.lineTo(w - 18, yBase);
  ctx.stroke();

  // Garis tepi kiri halus
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(30, 14);
  ctx.lineTo(30, h - 14);
  ctx.stroke();
  ctx.restore();
}

export interface DrawGuidedOptions {
  showGhost: boolean;
  showNumbers: boolean;
  drawLines?: boolean;
  activeProgress?: number | null;
}

export function drawGuidedLetterStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: StrokePolyline[],
  w: number,
  h: number,
  options: DrawGuidedOptions
): void {
  const { scale } = getGlyphBoxTransform(w, h);
  if (options.drawLines) {
    drawNotebookLines(ctx, w, h);
  }
  if (strokes.length === 0) return;

  const trackWidth = Math.max(18, Math.min(34, scale * 0.088));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Jalur bayangan lembut & garis tengah putus-putus
  if (options.showGhost) {
    for (const stroke of strokes) {
      if (isDotStroke(stroke)) {
        const p = glyphToCanvas(stroke[0], w, h);
        ctx.fillStyle = 'rgba(15, 27, 61, 0.14)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, trackWidth * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(109, 40, 217, 0.45)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(3, trackWidth * 0.16), 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      tracePolyline(ctx, stroke, w, h);
      ctx.strokeStyle = 'rgba(15, 27, 61, 0.1)';
      ctx.lineWidth = trackWidth;
      ctx.stroke();

      tracePolyline(ctx, stroke, w, h);
      ctx.strokeStyle = 'rgba(109, 40, 217, 0.34)';
      ctx.lineWidth = Math.max(1.8, trackWidth * 0.09);
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // 2. Animasi contoh urutan goresan (activeProgress: 0..1)
  if (typeof options.activeProgress === 'number' && options.activeProgress >= 0) {
    const clamped = Math.max(0, Math.min(1, options.activeProgress));
    const lengths = strokes.map((s) => Math.max(0.08, polylineLength(s)));
    const gap = 0.09;
    const total = lengths.reduce((sum, l) => sum + l, 0) + gap * Math.max(0, strokes.length - 1);
    let remaining = clamped * total;
    let nibPt: StrokePoint | null = null;

    for (let sIdx = 0; sIdx < strokes.length; sIdx += 1) {
      if (remaining <= 0) break;
      const stroke = strokes[sIdx];
      const len = lengths[sIdx];
      const frac = Math.min(1, remaining / len);

      if (isDotStroke(stroke)) {
        const p = glyphToCanvas(stroke[0], w, h);
        ctx.fillStyle = 'rgba(124, 58, 237, 0.72)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, trackWidth * 0.42 * frac, 0, Math.PI * 2);
        ctx.fill();
        nibPt = p;
      } else {
        const actualLen = polylineLength(stroke);
        const targetDist = actualLen * frac;
        let acc = 0;
        const p0 = glyphToCanvas(stroke[0], w, h);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        nibPt = p0;
        for (let i = 1; i < stroke.length; i += 1) {
          const a = stroke[i - 1];
          const b = stroke[i];
          const seg = Math.hypot(b.x - a.x, b.y - a.y);
          if (acc + seg <= targetDist) {
            const pb = glyphToCanvas(b, w, h);
            ctx.lineTo(pb.x, pb.y);
            nibPt = pb;
            acc += seg;
          } else {
            const t = seg > 1e-5 ? (targetDist - acc) / seg : 0;
            const pm = glyphToCanvas({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, w, h);
            ctx.lineTo(pm.x, pm.y);
            nibPt = pm;
            break;
          }
        }
        ctx.strokeStyle = 'rgba(124, 58, 237, 0.46)';
        ctx.lineWidth = trackWidth * 0.62;
        ctx.stroke();
      }

      remaining -= len + gap;
    }

    if (nibPt && clamped < 0.99) {
      ctx.fillStyle = 'rgba(245, 196, 81, 0.4)';
      ctx.beginPath();
      ctx.arc(nibPt.x, nibPt.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5B21B6';
      ctx.beginPath();
      ctx.arc(nibPt.x, nibPt.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  // 3. Titik nomor urutan & panah arah
  if (options.showNumbers) {
    const placedBadges: StrokePoint[] = [];
    const badgeR = Math.max(9, Math.min(11, scale * 0.032));

    for (let i = 0; i < strokes.length; i += 1) {
      const stroke = strokes[i];
      const start = glyphToCanvas(stroke[0], w, h);

      // Cari titik untuk arah panah
      if (!isDotStroke(stroke) && stroke.length >= 2) {
        let dirPt = glyphToCanvas(stroke[Math.min(stroke.length - 1, 2)], w, h);
        for (let k = 1; k < stroke.length; k += 1) {
          const cand = glyphToCanvas(stroke[k], w, h);
          if (Math.hypot(cand.x - start.x, cand.y - start.y) >= 16) {
            dirPt = cand;
            break;
          }
        }
        const angle = Math.atan2(dirPt.y - start.y, dirPt.x - start.x);
        const ax = start.x + Math.cos(angle) * (badgeR + 9);
        const ay = start.y + Math.sin(angle) * (badgeR + 9);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(angle);
        ctx.fillStyle = '#5B21B6';
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-3.5, -4);
        ctx.lineTo(-3.5, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Geser halus bila beberapa goresan dimulai dari titik yang sama
      let bx = start.x;
      let by = start.y;
      let overlapCount = 0;
      for (const prev of placedBadges) {
        if (Math.hypot(prev.x - bx, prev.y - by) < badgeR * 1.9) {
          overlapCount += 1;
        }
      }
      if (overlapCount > 0) {
        const offsets = [
          { dx: badgeR * 1.45, dy: -badgeR * 1.15 },
          { dx: -badgeR * 1.45, dy: -badgeR * 1.15 },
          { dx: badgeR * 1.45, dy: badgeR * 1.15 },
        ];
        const off = offsets[(overlapCount - 1) % offsets.length];
        bx += off.dx;
        by += off.dy;
      }
      placedBadges.push({ x: bx, y: by });

      ctx.fillStyle = i === 0 ? '#0F1B3D' : '#6D28D9';
      ctx.beginPath();
      ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(badgeR * 1.18)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), bx, by + 0.5);
    }
  }

  ctx.restore();
}
