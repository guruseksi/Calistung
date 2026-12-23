import {
  DEFAULT_MASTERY_CONFIG,
  DEFAULT_SETTINGS,
  type AlphabetProgress,
  type ProfileBackupPayload,
} from '../models/types';

export interface BackupValidationResult {
  valid: boolean;
  payload?: ProfileBackupPayload;
  error?: string;
}

const VALID_DOMAINS = new Set(['reading', 'writing', 'numeracy']);
const VALID_AGE_MODES = new Set(['early', 'teen']);
const VALID_STATUSES = new Set([
  'not_started',
  'in_progress',
  'needs_practice',
  'emerging',
  'mastered',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const VALID_ALPHABET_STAGES = new Set(['stage-1', 'stage-2', 'stage-3', 'stage-4', 'stage-5']);

function sanitizeShortString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen) || fallback;
}

function sanitizeLetterList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const ch = item.trim().toUpperCase();
    if (/^[A-Z]$/.test(ch) && !seen.has(ch)) {
      seen.add(ch);
      out.push(ch);
      if (out.length >= 26) break;
    }
  }
  return out;
}

function sanitizeStageIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && VALID_ALPHABET_STAGES.has(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

export function parseAndValidateBackup(rawJson: string): BackupValidationResult {
  if (!rawJson || rawJson.length > 5 * 1024 * 1024) {
    return { valid: false, error: 'Ukuran berkas cadangan tidak valid atau terlalu besar (maks. 5 MB).' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Berkas bukan format JSON yang valid.' };
  }

  if (!isPlainObject(parsed)) {
    return { valid: false, error: 'Struktur berkas cadangan tidak dikenali.' };
  }

  if (parsed.app !== 'CALISTUNG' && parsed.app !== 'RUANGTUMBUH') {
    return { valid: false, error: 'Berkas ini bukan cadangan resmi dari Calistung.' };
  }

  const version = Number(parsed.schemaVersion);
  if (!Number.isInteger(version) || version < 1 || version > 2) {
    return {
      valid: false,
      error: `Versi skema cadangan (${String(parsed.schemaVersion)}) belum didukung.`,
    };
  }

  if (!isPlainObject(parsed.profile)) {
    return { valid: false, error: 'Data profil murid tidak ditemukan dalam cadangan.' };
  }

  const p = parsed.profile;
  const id = sanitizeShortString(p.id, 100);
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return { valid: false, error: 'ID profil pada berkas cadangan tidak valid.' };
  }

  const ageMode = VALID_AGE_MODES.has(String(p.ageMode)) ? (p.ageMode as 'early' | 'teen') : 'early';
  const rawGrade = Number(p.gradeLevel);
  const gradeLevel =
    Number.isInteger(rawGrade) && rawGrade >= 1 && rawGrade <= 6
      ? (rawGrade as 1 | 2 | 3 | 4 | 5 | 6)
      : undefined;
  const gender = p.gender === 'boy' || p.gender === 'girl' ? p.gender : undefined;
  const rawDomains = Array.isArray(p.selectedDomains) ? p.selectedDomains : ['reading', 'writing', 'numeracy'];
  const selectedDomains = rawDomains.filter((d): d is 'reading' | 'writing' | 'numeracy' =>
    VALID_DOMAINS.has(String(d)),
  );
  if (selectedDomains.length === 0) {
    selectedDomains.push('reading', 'writing', 'numeracy');
  }

  const rawSettings = isPlainObject(p.settings) ? p.settings : {};
  const rawMastery = isPlainObject(p.masteryConfig) ? p.masteryConfig : {};

  const now = new Date().toISOString();
  const profile: ProfileBackupPayload['profile'] = {
    id,
    nickname: sanitizeShortString(p.nickname, 40, 'Sahabat Belajar'),
    ageMode,
    ...(gradeLevel ? { gradeLevel } : {}),
    ...(gender ? { gender } : {}),
    avatarId: sanitizeShortString(p.avatarId, 40, gender ?? 'boy'),
    selectedDomains,
    settings: {
      textSize:
        rawSettings.textSize === 'large' || rawSettings.textSize === 'xlarge'
          ? rawSettings.textSize
          : 'normal',
      contrast: rawSettings.contrast === 'high' ? 'high' : 'normal',
      soundEnabled: typeof rawSettings.soundEnabled === 'boolean' ? rawSettings.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
      ambientEnabled: typeof rawSettings.ambientEnabled === 'boolean' ? rawSettings.ambientEnabled : true,
      autoReadInstructions: Boolean(rawSettings.autoReadInstructions),
      speechRate:
        typeof rawSettings.speechRate === 'number' && rawSettings.speechRate >= 0.6 && rawSettings.speechRate <= 1.4
          ? rawSettings.speechRate
          : DEFAULT_SETTINGS.speechRate,
      voicePersona: rawSettings.voicePersona === 'ramah' ? 'ramah' : 'ceria',
      reducedMotion: Boolean(rawSettings.reducedMotion),
      simpleMode: Boolean(rawSettings.simpleMode),
    },
    masteryConfig: {
      minAccuracyPercent:
        typeof rawMastery.minAccuracyPercent === 'number'
          ? Math.min(100, Math.max(50, Math.round(rawMastery.minAccuracyPercent)))
          : DEFAULT_MASTERY_CONFIG.minAccuracyPercent,
      minConsistentSessions:
        typeof rawMastery.minConsistentSessions === 'number'
          ? Math.min(5, Math.max(1, Math.round(rawMastery.minConsistentSessions)))
          : DEFAULT_MASTERY_CONFIG.minConsistentSessions,
      unlockByEducatorOverride: Boolean(rawMastery.unlockByEducatorOverride),
    },
    initialAssessmentCompleted: Boolean(p.initialAssessmentCompleted),
    initialAssessmentResult: isPlainObject(p.initialAssessmentResult)
      ? (p.initialAssessmentResult as unknown as ProfileBackupPayload['profile']['initialAssessmentResult'])
      : undefined,
    unlockedUnitIds: Array.isArray(p.unlockedUnitIds)
      ? p.unlockedUnitIds.map((u) => sanitizeShortString(u, 60)).filter(Boolean)
      : [],
    companionConsentAccepted: Boolean(p.companionConsentAccepted),
    isGuestSession: false,
    createdAt: sanitizeShortString(p.createdAt, 40, now),
    updatedAt: now,
    lastActiveUnitId: sanitizeShortString(p.lastActiveUnitId, 60) || undefined,
    totalMinutesActive:
      typeof p.totalMinutesActive === 'number' && Number.isFinite(p.totalMinutesActive) && p.totalMinutesActive >= 0
        ? Math.round(p.totalMinutesActive)
        : 0,
    ...(isPlainObject(p.alphabetProgress)
      ? {
          alphabetProgress: {
            readLetters: sanitizeLetterList(p.alphabetProgress.readLetters),
            writtenUpper: sanitizeLetterList(p.alphabetProgress.writtenUpper),
            writtenLower: sanitizeLetterList(p.alphabetProgress.writtenLower),
            completedStagesReading: sanitizeStageIds(p.alphabetProgress.completedStagesReading),
            completedStagesWriting: sanitizeStageIds(p.alphabetProgress.completedStagesWriting),
          } satisfies AlphabetProgress,
        }
      : {}),
  };

  const progress = Array.isArray(parsed.progress)
    ? parsed.progress
        .filter((item): item is Record<string, unknown> => isPlainObject(item) && item.profileId === id)
        .map((item) => ({
          id: sanitizeShortString(item.id, 140),
          profileId: id,
          unitId: sanitizeShortString(item.unitId, 60),
          domain: (VALID_DOMAINS.has(String(item.domain)) ? item.domain : 'reading') as 'reading' | 'writing' | 'numeracy',
          status: (VALID_STATUSES.has(String(item.status)) ? item.status : 'not_started') as ProfileBackupPayload['progress'][number]['status'],
          sessionsCompleted: Math.max(0, Number(item.sessionsCompleted) || 0),
          passingSessions: Math.max(0, Number(item.passingSessions) || 0),
          totalAttempts: Math.max(0, Number(item.totalAttempts) || 0),
          correctCount: Math.max(0, Number(item.correctCount) || 0),
          wrongCount: Math.max(0, Number(item.wrongCount) || 0),
          hintsUsed: Math.max(0, Number(item.hintsUsed) || 0),
          bestAccuracy: Math.min(100, Math.max(0, Number(item.bestAccuracy) || 0)),
          lastAccuracy: Math.min(100, Math.max(0, Number(item.lastAccuracy) || 0)),
          currentDifficulty: (item.currentDifficulty === 1 || item.currentDifficulty === 3 ? item.currentDifficulty : 2) as 1 | 2 | 3,
          spacedStage: Math.min(4, Math.max(0, Number(item.spacedStage) || 0)),
          nextReviewAt: typeof item.nextReviewAt === 'string' ? item.nextReviewAt.slice(0, 40) : null,
          lastPracticedAt: typeof item.lastPracticedAt === 'string' ? item.lastPracticedAt.slice(0, 40) : null,
        }))
        .filter((item) => item.id && item.unitId)
    : [];

  const attempts = Array.isArray(parsed.attempts)
    ? parsed.attempts.filter(
        (item): item is ProfileBackupPayload['attempts'][number] =>
          isPlainObject(item) && item.profileId === id && typeof item.id === 'string' && typeof item.unitId === 'string',
      )
    : [];

  const answers = Array.isArray(parsed.answers)
    ? parsed.answers.filter(
        (item): item is ProfileBackupPayload['answers'][number] =>
          isPlainObject(item) && item.profileId === id && typeof item.id === 'string' && typeof item.questionId === 'string',
      )
    : [];

  const notes = Array.isArray(parsed.notes)
    ? parsed.notes
        .filter((item): item is Record<string, unknown> => isPlainObject(item) && item.profileId === id)
        .map((item) => ({
          id: sanitizeShortString(item.id, 100),
          profileId: id,
          text: sanitizeShortString(item.text, 2000),
          category: (
            item.category === 'dukungan' || item.category === 'target' ? item.category : 'observasi'
          ) as 'observasi' | 'dukungan' | 'target',
          createdAt: sanitizeShortString(item.createdAt, 40, now),
          updatedAt: sanitizeShortString(item.updatedAt, 40, now),
        }))
        .filter((item) => item.id && item.text)
    : [];

  return {
    valid: true,
    payload: {
      schemaVersion: 1,
      app: 'CALISTUNG',
      exportedAt: sanitizeShortString(parsed.exportedAt, 40, now),
      profile,
      progress,
      attempts,
      answers,
      notes,
    },
  };
}
