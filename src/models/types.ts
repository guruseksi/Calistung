export type AgeMode = 'early' | 'teen';

export type GradeLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type Gender = 'boy' | 'girl';

export type DomainId = 'reading' | 'writing' | 'numeracy';

export type MasteryStatus =
  | 'not_started'
  | 'in_progress'
  | 'needs_practice'
  | 'emerging'
  | 'mastered';

export type DifficultyTier = 1 | 2 | 3;

export type ActivityType =
  | 'tap_select'
  | 'drag_drop'
  | 'match_pair'
  | 'arrange_letters'
  | 'build_word'
  | 'complete_sentence'
  | 'trace_letter'
  | 'listen_choose'
  | 'count_objects'
  | 'number_matching'
  | 'number_line'
  | 'sort_group'
  | 'add_subtract'
  | 'everyday_math';

export type ScaffoldType =
  | 'direct_example'
  | 'visual_hint'
  | 'audio_hint'
  | 'step_breakdown'
  | 'guided_choice';

export type TextSize = 'normal' | 'large' | 'xlarge';
export type ContrastMode = 'normal' | 'high';
export type VoicePersona = 'ceria' | 'ramah';

export interface AccessibilitySettings {
  textSize: TextSize;
  contrast: ContrastMode;
  soundEnabled: boolean;
  ambientEnabled?: boolean;
  autoReadInstructions: boolean;
  speechRate: number;
  voicePersona?: VoicePersona;
  reducedMotion: boolean;
  simpleMode: boolean;
}

export interface MasteryRuleConfig {
  minAccuracyPercent: number;
  minConsistentSessions: number;
  unlockByEducatorOverride: boolean;
}

export interface AssessmentDomainSummary {
  domain: DomainId;
  correct: number;
  total: number;
  recommendedUnitId: string;
  masteredSkills: string[];
  focusSkills: string[];
}

export interface AssessmentResponse {
  questionId: string;
  domain: DomainId;
  level: string;
  isCorrect: boolean;
  usedHint: boolean;
}

export interface AssessmentResult {
  completedAt: string;
  responses: AssessmentResponse[];
  domains: AssessmentDomainSummary[];
}

export interface AlphabetProgress {
  readLetters: string[];
  writtenUpper: string[];
  writtenLower: string[];
  completedStagesReading?: string[];
  completedStagesWriting?: string[];
}

export interface LearnerProfile {
  id: string;
  nickname: string;
  ageMode: AgeMode;
  gradeLevel?: GradeLevel;
  gender?: Gender;
  avatarId: string;
  selectedDomains: DomainId[];
  settings: AccessibilitySettings;
  masteryConfig: MasteryRuleConfig;
  initialAssessmentCompleted: boolean;
  initialAssessmentResult?: AssessmentResult;
  unlockedUnitIds: string[];
  companionConsentAccepted: boolean;
  isGuestSession?: boolean;
  createdAt: string;
  updatedAt: string;
  lastActiveUnitId?: string;
  totalMinutesActive: number;
  alphabetProgress?: AlphabetProgress;
}

export type ObjectArtKey =
  | 'mangga'
  | 'apel'
  | 'pisang'
  | 'buku'
  | 'bola'
  | 'bintang'
  | 'daun'
  | 'perahu'
  | 'rumah'
  | 'sepeda'
  | 'ikan'
  | 'gelas'
  | 'kelereng'
  | 'pensil'
  | 'koin'
  | 'angklung'
  | 'batik'
  | 'matahari'
  | 'hujan'
  | 'bus'
  | 'jam'
  | 'uang'
  | 'kotak';

export interface VisualSpec {
  kind: 'object_single' | 'object_count' | 'object_compare' | 'rupiah' | 'clock' | 'fraction' | 'place_value' | 'schedule' | 'bar_chart';
  objectKey?: ObjectArtKey;
  count?: number;
  countRight?: number;
  label?: string;
  labelRight?: string;
  amounts?: number[];
  hour?: number;
  minute?: number;
  numerator?: number;
  denominator?: number;
  hundreds?: number;
  tens?: number;
  ones?: number;
  rows?: { label: string; value: string }[];
  bars?: { label: string; value: number }[];
}

export interface QuestionOption {
  id: string;
  label: string;
  audioText?: string;
  visual?: VisualSpec;
}

export interface PairItem {
  id: string;
  left: string;
  right: string;
  leftVisual?: VisualSpec;
  rightVisual?: VisualSpec;
}

export interface SortGroup {
  id: string;
  label: string;
}

export interface SortItem {
  id: string;
  label: string;
  groupId: string;
  visual?: VisualSpec;
}

export interface TraceTarget {
  symbol: string;
  kind: 'line_h' | 'line_v' | 'curve' | 'shape_circle' | 'letter' | 'syllable' | 'word' | 'sentence';
  guideLabel: string;
  strokeHint: string;
  allowFreeWrite?: boolean;
}

export interface NumberLineSpec {
  min: number;
  max: number;
  start: number;
  target: number;
  operationLabel: string;
  jumpLabel?: string;
}

export interface MathConcreteSpec {
  a: number;
  b: number;
  operator: '+' | '-';
  objectKey: ObjectArtKey;
  label: string;
}

export interface QuestionItem {
  id: string;
  type: ActivityType;
  difficulty: DifficultyTier;
  ageVariant?: 'both' | 'early' | 'teen';
  prompt: string;
  promptTeen?: string;
  passage?: string;
  passageTeen?: string;
  instruction: string;
  audioText: string;
  transcript?: string;
  visual?: VisualSpec;
  options?: QuestionOption[];
  correctAnswer: string;
  acceptableAnswers?: string[];
  pairs?: PairItem[];
  letters?: string[];
  sentenceParts?: { before: string; after: string };
  traceTarget?: TraceTarget;
  numberLine?: NumberLineSpec;
  sortGroups?: SortGroup[];
  sortItems?: SortItem[];
  mathConcrete?: MathConcreteSpec;
  hint: string;
  stepHint: string;
  explanation: string;
  positiveFeedback: string;
  rubricNote?: string;
}

export interface LearningUnit {
  id: string;
  domain: DomainId;
  level: string;
  grade?: GradeLevel;
  order: number;
  title: string;
  titleTeen?: string;
  objective: string;
  prerequisites: string[];
  description: string;
  descriptionTeen?: string;
  instruction: string;
  interactionTypes: ActivityType[];
  difficulty: DifficultyTier;
  estimatedMinutes: number;
  example: {
    title: string;
    items: string[];
    note: string;
  };
  demonstration: {
    prompt: string;
    steps: string[];
    audioText: string;
  };
  questions: QuestionItem[];
  masteryRule: {
    minAccuracy: number;
    minSessions: number;
  };
  feedbackSummary: string;
}

export interface UnitProgress {
  id: string;
  profileId: string;
  unitId: string;
  domain: DomainId;
  status: MasteryStatus;
  sessionsCompleted: number;
  passingSessions: number;
  totalAttempts: number;
  correctCount: number;
  wrongCount: number;
  hintsUsed: number;
  bestAccuracy: number;
  lastAccuracy: number;
  currentDifficulty: DifficultyTier;
  spacedStage: number;
  nextReviewAt: string | null;
  lastPracticedAt: string | null;
}

export interface AnswerRecord {
  id: string;
  attemptId: string;
  profileId: string;
  unitId: string;
  questionId: string;
  activityType: ActivityType;
  userAnswer: string;
  isCorrect: boolean;
  selfChecked?: boolean;
  hintsUsed: number;
  difficultyAtAttempt: DifficultyTier;
  scaffoldShown?: ScaffoldType;
  answeredAt: string;
}

export interface ActivityAttempt {
  id: string;
  profileId: string;
  unitId: string;
  domain: DomainId;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  totalQuestions: number;
  correctCount: number;
  accuracyPercent: number;
  hintsUsed: number;
  scaffoldsTriggered: number;
  startingDifficulty: DifficultyTier;
  endingDifficulty: DifficultyTier;
  statusAfter: MasteryStatus;
  answerIds: string[];
}

export interface CompanionNote {
  id: string;
  profileId: string;
  text: string;
  category: 'observasi' | 'dukungan' | 'target';
  createdAt: string;
  updatedAt: string;
}

export interface EducatorModuleDraft {
  id: string;
  title: string;
  jenjang: string;
  kelas: string;
  materi: string;
  alokasiWaktu: string;
  kearifanLokal: string;
  identitas: string;
  tujuanPembelajaran: string;
  pemahamanBermakna: string;
  pertanyaanPemantik: string;
  pendahuluan: string;
  inti: string;
  penutup: string;
  asesmenFormatif: string;
  asesmenSumatif: string;
  source: 'manual_template' | 'ai_generated';
  createdAt: string;
  updatedAt: string;
}

export interface AppMeta {
  key: string;
  value: string;
}

export interface LearningReportArchive {
  id: string;
  profileId: string;
  profileNickname: string;
  gradeLevel: GradeLevel;
  fase: 'A' | 'B' | 'C';
  dateKey: string;
  fileName: string;
  periodStart: string;
  periodEnd: string;
  sessionsCount: number;
  avgAccuracy: number | null;
  masteredCount: number;
  totalUnits: number;
  totalMinutes: number;
  kktpLabel: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  data: Uint8Array;
}

export interface LeaderboardEntry {
  /** Keyed strictly by profileId so entries update atomically without duplicates. */
  id: string;
  profileId: string;
  nickname: string;
  gradeLevel: GradeLevel;
  gender: Gender;
  avatarId: string;
  points: number;
  level: number;
  totalStars: number;
  masteredCount: number;
  totalUnits: number;
  avgAccuracy: number;
  bestAccuracy: number;
  readingMastered: number;
  writingMastered: number;
  numeracyMastered: number;
  readingAvg: number | null;
  writingAvg: number | null;
  numeracyAvg: number | null;
  sessionsCompleted: number;
  totalMinutesActive: number;
  updatedAt: string;
}

export interface ProfileBackupPayload {
  schemaVersion: number;
  app: 'CALISTUNG' | 'RUANGTUMBUH';
  exportedAt: string;
  profile: LearnerProfile;
  progress: UnitProgress[];
  attempts: ActivityAttempt[];
  answers: AnswerRecord[];
  notes: CompanionNote[];
}

export type LearnerRoute =
  | 'home'
  | 'reading'
  | 'writing'
  | 'numeracy'
  | 'journey'
  | 'settings';

export type ParentRoute =
  | 'dashboard'
  | 'leaderboard'
  | 'profiles'
  | 'assessment'
  | 'competency'
  | 'report'
  | 'recommendations'
  | 'studio'
  | 'settings'
  | 'backup';

export const DEFAULT_SETTINGS: AccessibilitySettings = {
  textSize: 'normal',
  contrast: 'normal',
  soundEnabled: true,
  ambientEnabled: true,
  autoReadInstructions: false,
  speechRate: 0.95,
  voicePersona: 'ceria',
  reducedMotion: false,
  simpleMode: false,
};

export const DEFAULT_MASTERY_CONFIG: MasteryRuleConfig = {
  minAccuracyPercent: 80,
  minConsistentSessions: 1,
  unlockByEducatorOverride: false,
};

export const STATUS_LABELS: Record<MasteryStatus, string> = {
  not_started: 'Belum dimulai',
  in_progress: 'Sedang dipelajari',
  needs_practice: 'Perlu latihan',
  emerging: 'Mulai dikuasai',
  mastered: 'Sudah dikuasai',
};

export const DOMAIN_LABELS: Record<DomainId, string> = {
  reading: 'Membaca',
  writing: 'Menulis',
  numeracy: 'Berhitung',
};

export const DOMAIN_DESCRIPTIONS: Record<DomainId, string> = {
  reading: 'Bunyi, huruf, hingga bacaan',
  writing: 'Garis, huruf, hingga paragraf',
  numeracy: 'Hitung angka hingga pecahan',
};

export const ALL_GRADES: readonly GradeLevel[] = [1, 2, 3, 4, 5, 6] as const;

export const GENDER_OPTIONS: readonly { id: Gender; label: string }[] = [
  { id: 'boy', label: 'Laki-laki' },
  { id: 'girl', label: 'Perempuan' },
] as const;

export const GRADE_LABELS: Record<GradeLevel, string> = {
  1: 'Kelas 1 SD',
  2: 'Kelas 2 SD',
  3: 'Kelas 3 SD',
  4: 'Kelas 4 SD',
  5: 'Kelas 5 SD',
  6: 'Kelas 6 SD',
};

export const GRADE_DESCRIPTIONS: Record<GradeLevel, string> = {
  1: 'Bunyi, huruf A–Z, garis, & mengenal jumlah angka',
  2: 'Suku kata, kata harian, ejaan, & tambah kurang',
  3: 'Kalimat pendek, baca paragraf, catatan, & nilai tempat',
  4: 'Pemahaman bacaan, literasi info, deskripsi, & kali bagi',
  5: 'Fakta-opini, makna tersirat, tanda baca, & pecahan',
  6: 'Teks eksplanasi, prosedur, surat, luas, & rasio',
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  tap_select: 'Pilih Jawaban',
  drag_drop: 'Seret atau Pasangkan',
  match_pair: 'Cocokkan Pasangan',
  arrange_letters: 'Susun Huruf',
  build_word: 'Rangkai Kata',
  complete_sentence: 'Lengkapi Kalimat',
  trace_letter: 'Telusuri & Tulis',
  listen_choose: 'Dengar & Pilih',
  count_objects: 'Hitung Benda',
  number_matching: 'Cocokkan Angka',
  number_line: 'Garis Bilangan',
  sort_group: 'Kelompokkan',
  add_subtract: 'Tambah & Kurang',
  everyday_math: 'Matematika Sehari-hari',
};
