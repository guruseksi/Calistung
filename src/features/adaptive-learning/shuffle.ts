/**
 * Pure, deterministic-when-seeded shuffling helpers for answer options,
 * sorting items, and scrambled letter tiles.
 */

let seedCounter = 0;

/** Creates a unique seed for each new quiz session or restart. */
export function createShuffleSeed(prefix = 'run'): string {
  seedCounter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${seedCounter}-${rand}`;
}

export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(state: { s: number }): number {
  state.s = (state.s + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state.s ^ (state.s >>> 15), 1 | state.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Returns a Fisher-Yates shuffled copy of `items` without mutating input. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  const rng = { s: hashSeed(seed) };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand(rng) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Picks balanced target slots (0..optionCount-1) using shuffled bags so correct
 * answers are distributed evenly across a session instead of clustering at index 0.
 */
export function createBalancedSlotPicker(seed: string): (optionCount: number) => number {
  const bags = new Map<number, { queue: number[]; round: number }>();
  const recent: number[] = [];

  return (optionCount: number): number => {
    if (optionCount <= 1) return 0;
    let entry = bags.get(optionCount);
    if (!entry) {
      entry = { queue: [], round: 0 };
      bags.set(optionCount, entry);
    }
    if (entry.queue.length === 0) {
      entry.round += 1;
      const fresh = Array.from({ length: optionCount }, (_, i) => i);
      const shuffled = seededShuffle(fresh, `${seed}::bag-${optionCount}-${entry.round}`);
      // Avoid 3 identical correct positions in a row across bag boundaries
      if (
        shuffled.length >= 2 &&
        recent.length >= 2 &&
        recent[recent.length - 1] === recent[recent.length - 2] &&
        shuffled[0] === recent[recent.length - 1]
      ) {
        const swapIdx = shuffled.length >= 3 && entry.round % 2 === 0 ? 2 : 1;
        [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
      }
      entry.queue = shuffled;
    }
    const picked = entry.queue.shift()!;
    recent.push(picked);
    if (recent.length > 4) recent.shift();
    return picked;
  };
}

const GENERIC_LETTER_LABEL_RE = /^(Gambar|Pilihan|Opsi)\s+[A-Z]$/;

/**
 * Shuffles option items and places the single correct option at `targetCorrectIndex`
 * (when provided) while preserving sequential generic labels (e.g. "Gambar A/B/C").
 */
export function shuffleOptionsBalanced<T extends { id: string; label?: string }>(
  items: readonly T[],
  isCorrect: (item: T) => boolean,
  seed: string,
  targetCorrectIndex?: number,
): T[] {
  if (items.length <= 1) return [...items];

  const correctItems = items.filter(isCorrect);
  const distractors = items.filter((item) => !isCorrect(item));

  let ordered: T[];
  if (correctItems.length !== 1 || targetCorrectIndex === undefined) {
    ordered = seededShuffle(items, `${seed}::all`);
  } else {
    const shuffledDistractors = seededShuffle(distractors, `${seed}::dist`);
    const slot = ((targetCorrectIndex % items.length) + items.length) % items.length;
    ordered = [...shuffledDistractors];
    ordered.splice(slot, 0, correctItems[0]);
  }

  // Keep sequential display captions if every label is a generic lettered placeholder
  const firstMatch = typeof items[0].label === 'string' ? items[0].label.match(GENERIC_LETTER_LABEL_RE) : null;
  if (firstMatch && items.length <= 26) {
    const prefix = firstMatch[1];
    const allGeneric = items.every(
      (item) => typeof item.label === 'string' && new RegExp(`^${prefix}\\s+[A-Z]$`).test(item.label),
    );
    if (allGeneric) {
      return ordered.map((item, idx) => ({
        ...item,
        label: `${prefix} ${String.fromCharCode(65 + idx)}`,
      }));
    }
  }

  return ordered;
}

/**
 * Rewrites a trailing "Pilihan: ..." list in Indonesian TTS audioText so spoken
 * choices always match the shuffled display order.
 */
export function syncAudioChoiceList(
  audioText: string,
  options: readonly { label: string }[],
): string {
  const match = audioText.match(/(\bPilihan:\s*)[^.]+\.?$/i);
  if (!match || options.length < 2) return audioText;
  const spoken = options.map((opt) =>
    opt.label
      .trim()
      .replace(/([a-zA-Z])-([a-zA-Z])/g, '$1$2')
      .toLowerCase(),
  );
  const listed =
    spoken.length === 2
      ? `${spoken[0]} atau ${spoken[1]}`
      : `${spoken.slice(0, -1).join(', ')}, atau ${spoken[spoken.length - 1]}`;
  return `${audioText.slice(0, match.index)}${match[1]}${listed}.`;
}

/**
 * Shuffles sorting items so items from the same group are mixed rather than clustered.
 */
export function shuffleSortItems<T extends { id: string; groupId: string }>(
  items: readonly T[],
  seed: string,
): T[] {
  if (items.length <= 2) return seededShuffle(items, seed);
  const uniqueGroups = new Set(items.map((item) => item.groupId)).size;
  if (uniqueGroups < 2) return seededShuffle(items, seed);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = seededShuffle(items, `${seed}::s${attempt}`);
    let transitions = 0;
    for (let i = 1; i < candidate.length; i += 1) {
      if (candidate[i].groupId !== candidate[i - 1].groupId) transitions += 1;
    }
    if (transitions >= uniqueGroups) return candidate;
  }

  // Fallback: swap one pair to break consecutive block grouping
  const fallback = seededShuffle(items, `${seed}::fb`);
  for (let i = 1; i < fallback.length - 1; i += 1) {
    if (fallback[i].groupId === fallback[i - 1].groupId) {
      const other = fallback.findIndex((it, idx) => idx > i && it.groupId !== fallback[i].groupId);
      if (other !== -1) {
        [fallback[i], fallback[other]] = [fallback[other], fallback[i]];
        break;
      }
    }
  }
  return fallback;
}

/**
 * Shuffles letter tiles while ensuring the result does not already spell the answer.
 */
export function shuffleLetterTiles(
  letters: readonly string[],
  correctAnswer: string,
  seed: string,
): string[] {
  if (letters.length <= 1) return [...letters];
  const target = correctAnswer.replace(/\s+/g, '').toLowerCase();
  const unique = new Set(letters.map((c) => c.toLowerCase()));
  if (unique.size <= 1) return [...letters];

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = seededShuffle(letters, `${seed}::l${attempt}`);
    if (candidate.join('').toLowerCase() !== target) return candidate;
  }

  const fallback = [...letters];
  const swapIdx = fallback.findIndex((c) => c.toLowerCase() !== fallback[0].toLowerCase());
  if (swapIdx > 0) {
    [fallback[0], fallback[swapIdx]] = [fallback[swapIdx], fallback[0]];
  }
  return fallback;
}

/**
 * Counts meaningful words in an answer option label (ignoring standalone symbol separators).
 */
export function countOptionWords(label: string): number {
  return label
    .trim()
    .split(/\s+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}
