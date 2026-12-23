export interface MatchAccent {
  id: string;
  stroke: string;
  halo: string;
  bg: string;
  border: string;
  text: string;
}

export const MATCH_ACCENT_PALETTE: readonly MatchAccent[] = [
  {
    id: 'violet',
    stroke: '#6D28D9',
    halo: '#8B5CF6',
    bg: '#F3EEFF',
    border: '#7C3AED',
    text: '#3B0764',
  },
  {
    id: 'emerald',
    stroke: '#047857',
    halo: '#10B981',
    bg: '#ECFDF5',
    border: '#059669',
    text: '#064E3B',
  },
  {
    id: 'indigo',
    stroke: '#3730A3',
    halo: '#6366F1',
    bg: '#EEF2FF',
    border: '#4F46E5',
    text: '#1E1B4B',
  },
  {
    id: 'amber',
    stroke: '#B45309',
    halo: '#F59E0B',
    bg: '#FFFBEB',
    border: '#D97706',
    text: '#78350F',
  },
  {
    id: 'rose',
    stroke: '#BE185D',
    halo: '#EC4899',
    bg: '#FDF2F8',
    border: '#DB2777',
    text: '#831843',
  },
] as const;

export function getMatchAccent(matchOrderIndex: number): MatchAccent {
  const safeIdx = ((matchOrderIndex % MATCH_ACCENT_PALETTE.length) + MATCH_ACCENT_PALETTE.length) % MATCH_ACCENT_PALETTE.length;
  return MATCH_ACCENT_PALETTE[safeIdx];
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(state: { s: number }): number {
  // Mulberry32 deterministic PRNG
  state.s = (state.s + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state.s ^ (state.s >>> 15), 1 | state.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Returns a deterministic shuffled copy of `pairs` for the right-hand column.
 * When `pairs.length >= 2` and all IDs are unique, guarantees a full derangement
 * (no item remains directly across from its matching partner).
 */
export function getDerangedRightOrder<T extends { id: string }>(
  pairs: readonly T[],
  seed: string,
): T[] {
  const arr = [...pairs];
  const n = arr.length;
  if (n <= 1) return arr;

  const rng = { s: hashSeed(`${seed}::${pairs.map((p) => p.id).join('|')}`) };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(nextRand(rng) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  // Eliminate any fixed point so partners never line up straight across
  for (let i = 0; i < n; i++) {
    if (arr[i].id === pairs[i].id) {
      const swapIdx = (i + 1) % n;
      [arr[i], arr[swapIdx]] = [arr[swapIdx], arr[i]];
    }
  }
  // If swapping the final index created a fixed point at index 0, swap with 1
  if (n >= 3 && arr[0].id === pairs[0].id) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }

  return arr;
}

/**
 * Builds a smooth horizontal-tangent S-curve cubic Bézier path between two anchor pins.
 */
export function buildConnectorBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  const span = Math.abs(x2 - x1);
  const vertical = Math.abs(y2 - y1);
  const pull =
    span < 64
      ? Math.max(16, span * 0.44)
      : Math.max(28, Math.min(180, span * 0.52 + vertical * 0.08));
  const dir = x2 >= x1 ? 1 : -1;
  const cx1 = x1 + pull * dir;
  const cx2 = x2 - pull * dir;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${y1.toFixed(1)}, ${cx2.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function getSparkOffsets(count = 6, radius = 17): Array<{ dx: number; dy: number }> {
  const items: Array<{ dx: number; dy: number }> = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 6;
    items.push({
      dx: Math.round(Math.cos(angle) * radius),
      dy: Math.round(Math.sin(angle) * radius),
    });
  }
  return items;
}
