import type { AgeMode, VoicePersona } from '../models/types';

/**
 * Pure, offline Indonesian speech normalization, phonics/spelling formatting,
 * natural prosody segmentation, and browser voice ranking (no external AI API).
 */

export const INDONESIAN_LETTER_NAMES: Readonly<Record<string, string>> = {
  A: 'a',
  B: 'be',
  C: 'ce',
  D: 'de',
  E: 'e',
  F: 'ef',
  G: 'ge',
  H: 'ha',
  I: 'i',
  J: 'je',
  K: 'ka',
  L: 'el',
  M: 'em',
  N: 'en',
  O: 'o',
  P: 'pe',
  Q: 'ki',
  R: 'er',
  S: 'es',
  T: 'te',
  U: 'u',
  V: 'fe',
  W: 'we',
  X: 'eks',
  Y: 'ye',
  Z: 'zet',
};

export const INDONESIAN_DIGRAPH_SOUNDS: Readonly<Record<string, string>> = {
  ng: 'eng',
  ny: 'enye',
  kh: 'ka ha',
  sy: 'es ye',
};

export interface SpeechSegment {
  text: string;
  rate: number;
  pitch: number;
  pauseAfterMs: number;
}

export interface VoiceCandidate {
  lang: string;
  name: string;
  localService?: boolean;
}

const VOWEL_RE = /[aiueo]/i;
const MAX_SEGMENT_CHARS = 140;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function capitalize(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Distinguishes Indonesian syllable breakdowns (e.g. "se-pe-da", "bu-ku", "pi-sang")
 * from reduplicated words ("anak-anak", "titik-titik", "berakit-rakit", "rata-ratanya").
 */
function isSyllableBreakdown(parts: readonly string[]): boolean {
  if (parts.length < 2) return false;
  const lower = parts.map((p) => p.toLowerCase());
  if (lower.some((p) => !VOWEL_RE.test(p))) return false;

  if (parts.length === 2) {
    const [a, b] = lower;
    // Skip reduplications and affixed reduplications (anak-anak, rata-ratanya, berakit-rakit, sehari-hari)
    if (a === b || b.startsWith(a) || a.endsWith(b)) return false;
    // Strip common Indonesian suffixes -nya/-ku/-mu/-kan/-an to compare base stems
    const stripSuffix = (s: string) => s.replace(/(nya|kan|ku|mu|an)$/, '');
    if (stripSuffix(a) === stripSuffix(b) && stripSuffix(a).length >= 2) return false;
    // Only split 2-part hyphenations when both sides are concise syllable-length units
    return a.length >= 1 && a.length <= 3 && b.length >= 1 && b.length <= 4 && a !== 's' && b !== 'd';
  }

  // 3+ parts (e.g. se-pe-da, ma-ta-ha-ri): every part must be a short syllable and not all identical
  if (new Set(lower).size === 1) return false;
  return lower.every((p) => p.length >= 1 && p.length <= 4);
}

/**
 * Normalizes written Indonesian educational text so browser Web Speech API (`id-ID`)
 * pronounces letters, syllables, math, currency, decimals, and punctuation accurately.
 */
export function normalizeIndonesianSpeechText(raw: string): string {
  let text = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[“”"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return '';

  // Blank placeholders (___ or ....)
  text = text.replace(/_{2,}/g, ' titik-titik ').replace(/\.{4,}/g, ' titik-titik ');

  // Common Indonesian abbreviations before single-letter expansion
  text = text
    .replace(/\bs\.d\./gi, 'sampai dengan')
    .replace(/\bNo\.\s*/g, 'nomor ')
    .replace(/±\s*/g, 'sekitar ')
    .replace(/°\s*C\b/gi, ' derajat Celsius')
    .replace(/(\d)\s*cm\b/gi, '$1 sentimeter')
    .replace(/(\d)\s*km\b/gi, '$1 kilometer')
    .replace(/(\d)\s*kg\b/gi, '$1 kilogram')
    .replace(/(\d)\s*ml\b/gi, '$1 mililiter')
    .replace(/(\d)\s*mnt\b/gi, '$1 menit')
    .replace(/(\d)\s*dtk\b/gi, '$1 detik')
    .replace(/(\d)\s*%/g, '$1 persen');

  // Rupiah currency: "Rp 5.000" / "Rp5.000" -> "5000 rupiah"
  text = text.replace(/\bRp\.?\s*(\d{1,3}(?:\.\d{3})+|\d+)/gi, (_m, amount: string) => {
    return `${amount.replace(/\./g, '')} rupiah`;
  });

  // Indonesian thousands separators (e.g. 12.500 -> 12500) so dots are not read as full stops
  text = text.replace(/\b(\d{1,3}(?:\.\d{3})+)\b(?!\d)/g, (m) => m.replace(/\./g, ''));

  // Indonesian decimal comma (e.g. 0,2 -> 0 koma 2) before comma segmentation
  text = text.replace(/(\d+),(\d+)/g, '$1 koma $2');

  // Letter & number ranges (e.g. A–Z -> a sampai zet, 1–6 -> 1 sampai 6)
  text = text.replace(/(?<![A-Za-z])([A-Z])\s*[–—-]\s*([A-Z])(?![A-Za-z])/g, (_m, a: string, b: string) => {
    return `${INDONESIAN_LETTER_NAMES[a] ?? a.toLowerCase()} sampai ${INDONESIAN_LETTER_NAMES[b] ?? b.toLowerCase()}`;
  });
  text = text.replace(/(\d+)\s*[–—]\s*(\d+)/g, '$1 sampai $2');

  // Fractions (e.g. 1/2 -> 1 per 2)
  text = text.replace(/(\d+)\s*\/\s*(\d+)/g, '$1 per $2');

  // Math operators (keep clock times like 07:30 intact by requiring spaces around ':')
  text = text
    .replace(/≤/g, ' kurang dari atau sama dengan ')
    .replace(/≥/g, ' lebih dari atau sama dengan ')
    .replace(/=/g, ' sama dengan ')
    .replace(/(\d+)\s*\+\s*(\d+)/g, '$1 tambah $2')
    .replace(/(\d+)\s*[×*]\s*(\d+)/g, '$1 kali $2')
    .replace(/(\d+)\s*÷\s*(\d+)/g, '$1 bagi $2')
    .replace(/(\d+)\s+:\s+(\d+)/g, '$1 bagi $2')
    .replace(/(\d+)\s+−\s+(\d+)/g, '$1 kurang $2')
    .replace(/(\d+)\s+-\s+(\d+)/g, '$1 kurang $2')
    .replace(/</g, ' kurang dari ')
    .replace(/>/g, ' lebih dari ');

  // Middle dots / bullets used as syllable dividers -> gentle comma pause
  text = text.replace(/\s*[·•]\s*/g, ', ');

  // Hyphenated syllable breakdowns -> comma-separated syllables (preserving reduplications)
  text = text.replace(/\b[A-Za-z]+(?:-[A-Za-z]+)+\b/g, (token) => {
    const parts = token.split('-');
    if (isSyllableBreakdown(parts)) {
      return parts.join(', ');
    }
    return token;
  });

  // Ensure commas between words have a trailing space (e.g. "a,pel" -> "a, pel")
  text = text.replace(/,([^\s,])/g, ', $1');

  // Deduplicate "Huruf B, dibaca be" / "Pilih huruf C, dibaca ce" into crisp Indonesian reading
  text = text.replace(
    /\b(pilih\s+)?(huruf)\s+([A-Za-z])\s*,\s*dibaca\s+([a-z]+)/gi,
    (_m, lead: string | undefined, wordHuruf: string, letter: string) => {
      const spoken = INDONESIAN_LETTER_NAMES[letter.toUpperCase()] ?? letter.toLowerCase();
      return `${lead ?? ''}${wordHuruf} ${spoken}`;
    },
  );

  // Explicit Indonesian digraph sound prompts ("bunyi ng" -> "bunyi eng")
  text = text.replace(/\bbunyi\s+(ng|ny|kh|sy)\b/gi, (_m, dg: string) => {
    return `bunyi ${INDONESIAN_DIGRAPH_SOUNDS[dg.toLowerCase()] ?? dg}`;
  });

  // Standalone single Latin letters -> Indonesian ejaan abjad ("B" -> "be", "C" -> "ce", "R" -> "er")
  text = text.replace(
    /(?<![A-Za-zÀ-ÖØ-öø-ÿ-])([A-Za-z])(?![A-Za-zÀ-ÖØ-öø-ÿ-])/g,
    (letter: string, _g1: string, offset: number, full: string) => {
      const spoken = INDONESIAN_LETTER_NAMES[letter.toUpperCase()];
      if (!spoken) return letter;
      const before = full.slice(0, offset).trimEnd();
      const atSentenceStart = before.length === 0 || /[.!?]$/.test(before);
      if (atSentenceStart && letter === letter.toUpperCase() && full.trim().length > 1) {
        return capitalize(spoken);
      }
      return spoken;
    },
  );

  // Semicolons & colons/ellipsis cleanup
  text = text
    .replace(/\s*;\s*/g, ', ')
    .replace(/\.{3}/g, ', ')
    .replace(/\s+([,.:!?])/g, '$1')
    .replace(/,\s*,+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

const SINGLE_PHONICS_NAMES = new Set<string>([
  ...Object.values(INDONESIAN_LETTER_NAMES),
  'eng',
  'enye',
]);

function isShortPhonicsClause(clause: string): boolean {
  const stripped = clause.replace(/[.!?]+$/, '').trim();
  if (!stripped) return false;
  const parts = stripped.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return false;
  if (parts.length === 1) {
    const token = parts[0];
    const lower = token.toLowerCase();
    // Single letter name/digraph (e.g. "a", "be", "eks", "zet") or lowercase short syllable ("ba", "pa")
    // while keeping normal capitalized words like "Apel." or "Buku." at steady reading pace
    return (
      SINGLE_PHONICS_NAMES.has(lower) ||
      (token === lower && /^[a-z]{1,3}$/.test(lower) && VOWEL_RE.test(lower))
    );
  }
  // Comma-separated syllable drill (e.g. "ba, bi, bu, be, bo" or "se, pe, da" or "a, pel")
  return parts.length <= 6 && parts.every((p) => /^[a-zA-Z]{1,4}$/.test(p) && VOWEL_RE.test(p));
}

function splitLongSentence(sentence: string): string[] {
  if (sentence.length <= MAX_SEGMENT_CHARS) return [sentence];
  const parts = sentence.split(/(?<=[,:])\s+/);
  const chunks: string[] = [];
  let current = '';
  for (const part of parts) {
    if (!current) {
      current = part;
    } else if (current.length + 1 + part.length <= MAX_SEGMENT_CHARS) {
      current = `${current} ${part}`;
    } else {
      chunks.push(current);
      current = part;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Splits normalized Indonesian text into natural intonation segments with
 * gentle syllable-spelling cadence and safe lengths for Web Speech API.
 */
export function buildSpeechSegments(
  rawText: string,
  baseRate: number,
  persona: VoicePersona,
  ageMode: AgeMode,
): SpeechSegment[] {
  const normalized = normalizeIndonesianSpeechText(rawText);
  if (!normalized) return [];

  const safeRate = clamp(baseRate, 0.7, 1.25);
  const basePitch =
    persona === 'ceria'
      ? ageMode === 'early'
        ? 1.04
        : 1.01
      : ageMode === 'early'
        ? 0.95
        : 0.92;

  const rawSentences = normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments: SpeechSegment[] = [];

  for (const sentence of rawSentences) {
    if (isShortPhonicsClause(sentence)) {
      const stripped = sentence.replace(/[.!?]+$/, '').trim();
      const tokens = stripped.split(',').map((t) => t.trim()).filter(Boolean);
      const drillRate = clamp(safeRate * 0.8, 0.65, 1.05);
      tokens.forEach((tok, idx) => {
        const isLast = idx === tokens.length - 1;
        segments.push({
          text: tok,
          rate: drillRate,
          pitch: clamp(isLast && tokens.length > 1 ? basePitch - 0.02 : basePitch, 0.8, 1.2),
          pauseAfterMs: isLast ? 240 : 210,
        });
      });
      continue;
    }

    const chunks = splitLongSentence(sentence);
    chunks.forEach((chunk, idx) => {
      const isLastChunk = idx === chunks.length - 1;
      if (chunk.endsWith('?')) {
        segments.push({
          text: chunk,
          rate: clamp(safeRate * 0.96, 0.68, 1.2),
          pitch: clamp(basePitch + 0.04, 0.8, 1.2),
          pauseAfterMs: 240,
        });
      } else if (chunk.endsWith('!')) {
        segments.push({
          text: chunk,
          rate: safeRate,
          pitch: clamp(basePitch + 0.03, 0.8, 1.2),
          pauseAfterMs: 220,
        });
      } else if (chunk.endsWith(':')) {
        segments.push({
          text: chunk,
          rate: clamp(safeRate * 0.95, 0.68, 1.2),
          pitch: basePitch,
          pauseAfterMs: 200,
        });
      } else if (!isLastChunk && chunk.endsWith(',')) {
        segments.push({
          text: chunk,
          rate: safeRate,
          pitch: basePitch,
          pauseAfterMs: 130,
        });
      } else {
        segments.push({
          text: chunk,
          rate: safeRate,
          pitch: clamp(basePitch - 0.01, 0.8, 1.2),
          pauseAfterMs: 200,
        });
      }
    });
  }

  return segments;
}

/**
 * Ranks available browser voices strictly favoring Indonesian (`id-ID`) natural/neural
 * voices over fallback Malay, and rejecting unrelated locales like English.
 */
export function scoreIndonesianVoice(voice: VoiceCandidate, persona: VoicePersona): number {
  const lang = voice.lang.toLowerCase().replace('_', '-');
  const name = voice.name.toLowerCase();

  let score = 0;
  if (lang === 'id-id') score += 120;
  else if (lang.startsWith('id')) score += 95;
  else if (lang.startsWith('ms')) score += 15;
  else return -1;

  if (name.includes('google bahasa indonesia')) score += 100;
  else if (name.includes('natural')) score += 95;
  else if (name.includes('premium') || name.includes('enhanced')) score += 88;
  else if (name.includes('google')) score += 82;
  else if (name.includes('microsoft')) score += 76;
  else if (
    name.includes('damayanti') ||
    name.includes('gadis') ||
    name.includes('ardi') ||
    name.includes('andika') ||
    name.includes('siti')
  ) {
    score += 72;
  }

  // Slight tie-breaker for offline local voices of equal tier
  if (voice.localService) score += 6;

  if (
    persona === 'ceria' &&
    (name.includes('gadis') || name.includes('damayanti') || name.includes('siti') || /\bfemale\b/.test(name))
  ) {
    score += 18;
  }
  if (persona === 'ramah' && (name.includes('ardi') || name.includes('andika') || /\bmale\b/.test(name))) {
    score += 18;
  }

  return score;
}

export function selectBestIndonesianVoice<T extends VoiceCandidate>(
  voices: readonly T[],
  persona: VoicePersona,
): T | undefined {
  let best: T | undefined;
  let bestScore = -1;
  for (const voice of voices) {
    const score = scoreIndonesianVoice(voice, persona);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }
  return best;
}
