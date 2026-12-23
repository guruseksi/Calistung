import type { DomainId, GradeLevel, LearningUnit } from '../models/types';
import { READING_UNITS as BASE_READING_UNITS } from './reading/units';
import { WRITING_UNITS as BASE_WRITING_UNITS } from './writing/units';
import { NUMERACY_UNITS as BASE_NUMERACY_UNITS } from './numeracy/units';
import { EXTRA_READING_QUESTIONS } from './reading/extraQuestions';
import { EXTRA_WRITING_QUESTIONS } from './writing/extraQuestions';
import { EXTRA_NUMERACY_QUESTIONS } from './numeracy/extraQuestions';
import { SD_NUMERACY_EXTRA, SD_READING_EXTRA, SD_WRITING_EXTRA } from './sdExtraUnits';

/** Maps all 29 foundational-to-mastery units across SD Kelas 1–6. */
export const UNIT_GRADE_MAP: Record<string, GradeLevel> = {
  'read-a0': 1,
  'read-a1': 1,
  'read-a2': 2,
  'read-a3': 2,
  'read-a4': 3,
  'read-a5': 3,
  'read-a6': 4,
  'read-a7': 4,
  'read-a8': 5,
  'read-a9': 5,
  'read-a10': 6,
  'write-b0': 1,
  'write-b1': 1,
  'write-b2': 2,
  'write-b3': 3,
  'write-b4': 3,
  'write-b5': 4,
  'write-b6': 5,
  'write-b7': 6,
  'write-b8': 6,
  'num-c0': 1,
  'num-c1': 1,
  'num-c2': 2,
  'num-c3': 3,
  'num-c4': 4,
  'num-c5': 5,
  'num-c6': 5,
  'num-c7': 6,
  'num-c8': 6,
};

function attachGradeAndSort(
  units: LearningUnit[],
  extras: Record<string, LearningUnit['questions']>,
): LearningUnit[] {
  return [...units]
    .sort((a, b) => a.order - b.order)
    .map((u) => {
      const appended = extras[u.id] ?? [];
      const questions = appended.length > 0 ? [...u.questions, ...appended] : u.questions;
      const interactionTypes = Array.from(new Set(questions.map((q) => q.type)));
      const estimatedMinutes = Math.max(u.estimatedMinutes, Math.min(14, Math.ceil(questions.length * 1.15)));
      return {
        ...u,
        grade: UNIT_GRADE_MAP[u.id] ?? u.grade ?? 1,
        questions,
        interactionTypes,
        estimatedMinutes,
      };
    });
}

export const READING_UNITS: LearningUnit[] = attachGradeAndSort(
  [...BASE_READING_UNITS, ...SD_READING_EXTRA],
  EXTRA_READING_QUESTIONS,
);
export const WRITING_UNITS: LearningUnit[] = attachGradeAndSort(
  [...BASE_WRITING_UNITS, ...SD_WRITING_EXTRA],
  EXTRA_WRITING_QUESTIONS,
);
export const NUMERACY_UNITS: LearningUnit[] = attachGradeAndSort(
  [...BASE_NUMERACY_UNITS, ...SD_NUMERACY_EXTRA],
  EXTRA_NUMERACY_QUESTIONS,
);

export const ALL_UNITS: LearningUnit[] = [
  ...READING_UNITS,
  ...WRITING_UNITS,
  ...NUMERACY_UNITS,
];

export const UNITS_BY_DOMAIN: Record<DomainId, LearningUnit[]> = {
  reading: READING_UNITS,
  writing: WRITING_UNITS,
  numeracy: NUMERACY_UNITS,
};

/** Full foundational-to-mastery unit sequence per category (no hidden basics). */
export const SD_CORE_UNIT_IDS: Record<DomainId, readonly string[]> = {
  reading: READING_UNITS.map((u) => u.id),
  writing: WRITING_UNITS.map((u) => u.id),
  numeracy: NUMERACY_UNITS.map((u) => u.id),
};

/** Strict Level-1 starter unit IDs unlocked for every new profile. */
export const STARTER_UNIT_IDS: readonly string[] = ['read-a0', 'write-b0', 'num-c0'] as const;

/** Short, warm labels rendered beneath circular nodes on each category roadmap. */
export const ROADMAP_SHORT_TITLE: Record<string, string> = {
  'read-a0': 'Bunyi & Suara',
  'read-a1': 'Huruf A–Z',
  'read-a2': 'Suku Kata',
  'read-a3': 'Kata Harian',
  'read-a4': 'Kalimat Pendek',
  'read-a5': 'Baca Paragraf',
  'read-a6': 'Paham Bacaan',
  'read-a7': 'Literasi & Info',
  'read-a8': 'Fakta & Opini',
  'read-a9': 'Makna Tersirat',
  'read-a10': 'Teks Eksplanasi',
  'write-b0': 'Garis & Arah',
  'write-b1': 'Huruf A–Z',
  'write-b2': 'Suku Kata & Kata',
  'write-b3': 'Tulis Kalimat',
  'write-b4': 'Pesan & Catatan',
  'write-b5': 'Paragraf Deskripsi',
  'write-b6': 'Tanda Baca & Ejaan',
  'write-b7': 'Teks Prosedur',
  'write-b8': 'Ringkasan & Surat',
  'num-c0': 'Hitung Benda',
  'num-c1': 'Simbol Angka',
  'num-c2': 'Tambah & Kurang',
  'num-c3': 'Nilai Tempat',
  'num-c4': 'Kali & Bagi',
  'num-c5': 'Pecahan & Desimal',
  'num-c6': 'Uang & Waktu',
  'num-c7': 'Bangun & Luas',
  'num-c8': 'Rasio & Rata-rata',
};

export function getUnitById(id: string): LearningUnit | undefined {
  return ALL_UNITS.find((u) => u.id === id);
}

/** Returns all units for the domain ordered strictly from Level 1 (dasar) to Mahir. */
export function getRoadmapUnits(domain: DomainId, _includeFoundation = true): LearningUnit[] {
  return UNITS_BY_DOMAIN[domain];
}

/** Kept for compatibility; foundational units are now part of the primary roadmap. */
export function getFoundationUnits(_domain: DomainId): LearningUnit[] {
  return [];
}

/**
 * Every new learner (Kelas 1–6 SD) starts from Level 1 in each category so
 * struggling readers/writers/counters build solid basics before advancing.
 */
export function getStarterUnlockIdsForGrade(_grade?: GradeLevel): string[] {
  return [...STARTER_UNIT_IDS];
}

export function getRoadmapLabel(unit: LearningUnit): string {
  return ROADMAP_SHORT_TITLE[unit.id] ?? unit.title;
}
