import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_MASTERY_CONFIG,
  DEFAULT_SETTINGS,
  type AccessibilitySettings,
  type ActivityAttempt,
  type AgeMode,
  type AlphabetProgress,
  type AnswerRecord,
  type AssessmentResult,
  type CompanionNote,
  type DomainId,
  type EducatorModuleDraft,
  type Gender,
  type GradeLevel,
  type LeaderboardEntry,
  type LearnerProfile,
  type LearnerRoute,
  type LearningReportArchive,
  type MasteryRuleConfig,
  type ParentRoute,
  type ProfileBackupPayload,
  type UnitProgress,
} from '../models/types';
import {
  clearAllLocalData,
  clearLeaderboardStore,
  createId,
  deleteLeaderboardEntry,
  deleteMeta,
  deleteModuleDraft,
  deleteNote,
  deleteProfileCascade,
  deleteReportArchive,
  exportProfileData,
  getMeta,
  importProfileData,
  listAllAttempts,
  listAllProgress,
  listAttemptsForProfile,
  listLeaderboardEntries,
  listModuleDrafts,
  listNotesForProfile,
  listProfiles,
  listProgressForProfile,
  listReportArchivesForProfile,
  pruneExpiredLearningData,
  saveAttemptWithAnswers,
  saveLeaderboardEntry,
  saveModuleDraft,
  saveNote,
  saveProfile,
  saveReportArchive,
  setMeta,
} from '../storage/db';
import { ALL_UNITS, getStarterUnlockIdsForGrade, getUnitById } from '../content/index';
import { evaluateUnitProgress } from '../features/adaptive-learning/engine';
import { computeLeaderboardEntry } from '../features/leaderboard/leaderboard';
import { mergeSharedAndLocalLeaderboard } from '../../server/leaderboardCore';
import {
  deleteSharedLeaderboardEntry,
  fetchSharedLeaderboard,
  pushSharedLeaderboardEntries,
  resetSharedLeaderboard,
} from '../services/leaderboardSync';
import {
  bindAudioGestureUnlock,
  setAmbientPreferences,
  setDefaultSpeechPreferences,
} from '../services/audio';
import {
  buildAllLearnersExcelWorkbook,
  buildLearnerExcelWorkbook,
} from '../features/reporting/excelReport';
import {
  buildAllLearnersFileName,
  buildArchiveFileName,
  buildDailyArchiveId,
  computeDaysRemaining,
  getExpiryIso,
  getRetentionCutoffIso,
  toLocalDateKey,
} from '../features/reporting/learningArchive';
import { evaluateKktp, getFaseForGrade } from '../features/reporting/nationalStandards';

const ACTIVE_PROFILE_META_KEY = 'active_profile_id';
const LEADERBOARD_CHANNEL_NAME = 'calistung_leaderboard_sync';

export type AppArea = 'onboarding' | 'learner' | 'lesson' | 'alphabet' | 'parent';

interface CreateProfileInput {
  nickname: string;
  ageMode: AgeMode;
  gradeLevel?: GradeLevel;
  gender?: Gender;
  avatarId?: string;
  selectedDomains: DomainId[];
  settings?: Partial<AccessibilitySettings>;
  companionConsentAccepted: boolean;
  isGuestSession?: boolean;
}

interface RecordSessionInput {
  unitId: string;
  startedAt: string;
  durationSeconds: number;
  correctCount: number;
  totalQuestions: number;
  hintsUsed: number;
  scaffoldsTriggered: number;
  startingDifficulty: 1 | 2 | 3;
  endingDifficulty: 1 | 2 | 3;
  answers: Omit<AnswerRecord, 'id' | 'attemptId' | 'profileId'>[];
}

interface AppContextValue {
  ready: boolean;
  storageError: string | null;
  area: AppArea;
  learnerRoute: LearnerRoute;
  parentRoute: ParentRoute;
  activeUnitId: string | null;
  alphabetDomain: 'reading' | 'writing' | null;
  alphabetInitialLetter: string | null;
  profiles: LearnerProfile[];
  activeProfile: LearnerProfile | null;
  progress: UnitProgress[];
  progressMap: Map<string, UnitProgress>;
  attempts: ActivityAttempt[];
  notes: CompanionNote[];
  reportArchives: LearningReportArchive[];
  moduleDrafts: EducatorModuleDraft[];
  leaderboard: LeaderboardEntry[];
  leaderboardSyncStatus: 'shared' | 'local' | 'offline';
  parentGateOpen: boolean;
  openParentGate: () => void;
  closeParentGate: () => void;
  unlockParentArea: () => void;
  exitParentArea: () => void;
  setLearnerRoute: (route: LearnerRoute) => void;
  setParentRoute: (route: ParentRoute) => void;
  startLesson: (unitId: string) => void;
  exitLesson: (returnRoute?: LearnerRoute) => void;
  openAlphabetStudio: (domain: 'reading' | 'writing', letter?: string) => void;
  exitAlphabetStudio: (returnRoute?: LearnerRoute) => void;
  startNewProfileOnboarding: () => void;
  createProfile: (input: CreateProfileInput, activate?: boolean) => Promise<LearnerProfile>;
  selectProfile: (profileId: string) => Promise<void>;
  updateActiveProfile: (patch: Partial<LearnerProfile>) => Promise<void>;
  recordAlphabetProgress: (updater: (prev: AlphabetProgress | undefined) => AlphabetProgress) => Promise<void>;
  updateSettings: (patch: Partial<AccessibilitySettings>) => Promise<void>;
  updateMasteryConfig: (patch: Partial<MasteryRuleConfig>) => Promise<void>;
  toggleUnitUnlock: (unitId: string) => Promise<void>;
  saveInitialAssessment: (result: AssessmentResult, unlockedUnitIds: string[], profileOverride?: LearnerProfile) => Promise<void>;
  recordLessonSession: (input: RecordSessionInput) => Promise<{ attempt: ActivityAttempt; updatedProgress: UnitProgress }>;
  addNote: (text: string, category: CompanionNote['category']) => Promise<void>;
  removeNote: (noteId: string) => Promise<void>;
  removeProfile: (profileId: string) => Promise<void>;
  removeLeaderboardEntry: (profileId: string) => Promise<void>;
  clearAllLeaderboard: () => Promise<void>;
  refreshLeaderboard: () => Promise<void>;
  syncLeaderboardNow: () => Promise<void>;
  getStudentProgressBundle: (profileId: string) => Promise<{
    profile: LearnerProfile | null;
    progress: UnitProgress[];
    attempts: ActivityAttempt[];
  }>;
  exportProfile: (profileId: string) => Promise<ProfileBackupPayload>;
  importProfile: (payload: ProfileBackupPayload) => Promise<void>;
  wipeAllData: () => Promise<void>;
  saveCurrentReportArchive: () => Promise<LearningReportArchive>;
  removeReportArchive: (archiveId: string) => Promise<void>;
  exportAllLearnersExcel: () => Promise<{ fileName: string; bytes: Uint8Array }>;
  pruneExpiredNow: () => Promise<{ deletedArchives: number; deletedAttempts: number }>;
  upsertModuleDraft: (draft: EducatorModuleDraft) => Promise<void>;
  removeModuleDraft: (id: string) => Promise<void>;
  enterLearnerArea: (initialRoute?: LearnerRoute) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyDocumentTheme(profile: LearnerProfile | null) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  const ageMode = profile?.ageMode ?? 'early';
  const settings = profile?.settings ?? DEFAULT_SETTINGS;
  html.setAttribute('data-age-mode', ageMode);
  html.setAttribute('data-contrast', settings.contrast);
  html.setAttribute('data-text-size', settings.textSize);
  html.setAttribute('data-motion', settings.reducedMotion ? 'reduced' : 'normal');
  html.setAttribute('data-simple', settings.simpleMode ? 'true' : 'false');
  setDefaultSpeechPreferences({
    persona: settings.voicePersona ?? 'ceria',
    ageMode,
    rate: settings.speechRate,
  });
  setAmbientPreferences({
    soundEnabled: settings.soundEnabled,
    ambientEnabled: settings.ambientEnabled !== false,
  });
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [area, setArea] = useState<AppArea>('onboarding');
  const [learnerRoute, setLearnerRoute] = useState<LearnerRoute>('home');
  const [parentRoute, setParentRoute] = useState<ParentRoute>('dashboard');
  const [activeUnitId, setActiveUnitId] = useState<string | null>(null);
  const [alphabetDomain, setAlphabetDomain] = useState<'reading' | 'writing' | null>(null);
  const [alphabetInitialLetter, setAlphabetInitialLetter] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<LearnerProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const profilesRef = useRef<LearnerProfile[]>([]);
  const activeProfileIdRef = useRef<string | null>(null);
  profilesRef.current = profiles;
  activeProfileIdRef.current = activeProfileId;
  const [progress, setProgress] = useState<UnitProgress[]>([]);
  const [attempts, setAttempts] = useState<ActivityAttempt[]>([]);
  const [notes, setNotes] = useState<CompanionNote[]>([]);
  const [reportArchives, setReportArchives] = useState<LearningReportArchive[]>([]);
  const [moduleDrafts, setModuleDrafts] = useState<EducatorModuleDraft[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardSyncStatus, setLeaderboardSyncStatus] = useState<'shared' | 'local' | 'offline'>('offline');
  const leaderboardRef = useRef<LeaderboardEntry[]>([]);
  leaderboardRef.current = leaderboard;
  const leaderboardChannelRef = useRef<BroadcastChannel | null>(null);
  const syncInFlightRef = useRef(false);
  const [parentGateOpen, setParentGateOpen] = useState(false);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [profiles, activeProfileId],
  );

  const progressMap = useMemo(
    () => new Map(progress.map((p) => [p.unitId, p])),
    [progress],
  );

  const loadProfileScopedData = useCallback(async (profileId: string | null) => {
    if (!profileId) {
      setProgress([]);
      setAttempts([]);
      setNotes([]);
      setReportArchives([]);
      return;
    }
    const [prog, att, nts, arcs] = await Promise.all([
      listProgressForProfile(profileId),
      listAttemptsForProfile(profileId),
      listNotesForProfile(profileId),
      listReportArchivesForProfile(profileId),
    ]);
    setProgress(prog);
    setAttempts(att);
    setNotes(nts);
    setReportArchives(arcs);
  }, []);

  const buildAndSaveArchive = useCallback(
    async (
      profile: LearnerProfile,
      prog: UnitProgress[],
      atts: ActivityAttempt[],
      nts: CompanionNote[],
      nowIso: string = new Date().toISOString(),
    ): Promise<LearningReportArchive> => {
      const grade: GradeLevel = profile.gradeLevel ?? 1;
      const faseInfo = getFaseForGrade(grade);
      const dateKey = toLocalDateKey(nowIso);
      const cutoffIso = getRetentionCutoffIso(nowIso);
      const expiresAt = getExpiryIso(nowIso);
      const recentAttempts = atts.filter((a) => computeDaysRemaining(a.completedAt, nowIso) > 0);
      const sessionsCount = recentAttempts.length;
      const avgAccuracy =
        sessionsCount > 0
          ? Math.round(recentAttempts.reduce((sum, a) => sum + a.accuracyPercent, 0) / sessionsCount)
          : null;
      const progMap = new Map(prog.map((p) => [p.unitId, p]));
      const masteredCount = ALL_UNITS.filter((u) => progMap.get(u.id)?.status === 'mastered').length;
      const totalMinutes =
        sessionsCount > 0
          ? Math.max(1, Math.round(recentAttempts.reduce((sum, a) => sum + a.durationSeconds, 0) / 60))
          : 0;
      const kktpLabel = avgAccuracy !== null ? evaluateKktp(avgAccuracy).predikat : 'Belum dinilai';
      const bytes = buildLearnerExcelWorkbook({
        profile,
        units: ALL_UNITS,
        progress: prog,
        attempts: recentAttempts,
        notes: nts,
        nowIso,
      });
      const id = buildDailyArchiveId(profile.id, dateKey);
      const existing = (await listReportArchivesForProfile(profile.id)).find((a) => a.id === id);
      const archive: LearningReportArchive = {
        id,
        profileId: profile.id,
        profileNickname: profile.nickname,
        gradeLevel: grade,
        fase: faseInfo.fase,
        dateKey,
        fileName: buildArchiveFileName(profile.nickname, grade, dateKey),
        periodStart: cutoffIso,
        periodEnd: nowIso,
        sessionsCount,
        avgAccuracy,
        masteredCount,
        totalUnits: ALL_UNITS.length,
        totalMinutes,
        kktpLabel,
        sizeBytes: bytes.byteLength,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
        expiresAt,
        data: bytes,
      };
      await saveReportArchive(archive);
      setReportArchives((prev) => {
        const rest = prev.filter((a) => a.id !== archive.id);
        return [archive, ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      return archive;
    },
    [],
  );

  const broadcastLeaderboard = useCallback(() => {
    try {
      leaderboardChannelRef.current?.postMessage({ type: 'refresh', ts: Date.now() });
    } catch {
      // Non-fatal in environments without BroadcastChannel
    }
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const rows = await listLeaderboardEntries();
      setLeaderboard(rows);
    } catch {
      // Keep current state
    }
  }, []);

  const applyCanonicalLeaderboard = useCallback(async (rows: LeaderboardEntry[]) => {
    setLeaderboard(rows);
    leaderboardRef.current = rows;
    await Promise.all(rows.map((row) => saveLeaderboardEntry(row)));
  }, []);

  const syncLeaderboardNow = useCallback(async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      const localRows = await listLeaderboardEntries();
      const remote = await fetchSharedLeaderboard();
      if (!remote) {
        setLeaderboardSyncStatus('offline');
        setLeaderboard(localRows);
        return;
      }
      if (!remote.shared) {
        setLeaderboardSyncStatus('local');
        setLeaderboard(localRows);
        return;
      }
      setLeaderboardSyncStatus('shared');
      const { entries, toUpload, toDeleteLocal } = mergeSharedAndLocalLeaderboard(localRows, remote);

      if (toDeleteLocal.length > 0) {
        await Promise.all(toDeleteLocal.map((id) => deleteLeaderboardEntry(id)));
      }

      if (toUpload.length > 0) {
        const pushed = await pushSharedLeaderboardEntries(toUpload);
        if (pushed && pushed.shared) {
          await applyCanonicalLeaderboard(pushed.entries);
          broadcastLeaderboard();
          return;
        }
      }

      await applyCanonicalLeaderboard(entries);
    } catch {
      setLeaderboardSyncStatus('offline');
    } finally {
      syncInFlightRef.current = false;
    }
  }, [applyCanonicalLeaderboard, broadcastLeaderboard]);

  const syncLeaderboardForProfile = useCallback(
    async (
      profile: LearnerProfile,
      prog: UnitProgress[],
      atts: ActivityAttempt[],
      nowIso: string = new Date().toISOString(),
    ) => {
      try {
        const previous = leaderboardRef.current.find((e) => e.profileId === profile.id);
        const entry = computeLeaderboardEntry(profile, prog, atts, ALL_UNITS, nowIso, previous);
        await saveLeaderboardEntry(entry);
        setLeaderboard((prev) => {
          const rest = prev.filter((e) => e.profileId !== entry.profileId);
          return [...rest, entry];
        });
        broadcastLeaderboard();

        // Push live to shared cross-device leaderboard so other phones see updates immediately.
        const remote = await pushSharedLeaderboardEntries([entry]);
        if (remote && remote.shared) {
          setLeaderboardSyncStatus('shared');
          await applyCanonicalLeaderboard(remote.entries);
          broadcastLeaderboard();
        } else if (remote && !remote.shared) {
          setLeaderboardSyncStatus('local');
        } else {
          setLeaderboardSyncStatus('offline');
        }
      } catch {
        // Non-fatal: keep learning flow smooth
      }
    },
    [applyCanonicalLeaderboard, broadcastLeaderboard],
  );

  useEffect(() => {
    bindAudioGestureUnlock();
    const handleFocusOrOnline = () => {
      void syncLeaderboardNow();
    };
    window.addEventListener('focus', handleFocusOrOnline);
    window.addEventListener('online', handleFocusOrOnline);

    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(LEADERBOARD_CHANNEL_NAME);
      leaderboardChannelRef.current = ch;
      ch.onmessage = () => {
        void refreshLeaderboard();
      };
    }
    return () => {
      window.removeEventListener('focus', handleFocusOrOnline);
      window.removeEventListener('online', handleFocusOrOnline);
      leaderboardChannelRef.current = null;
      ch?.close();
    };
  }, [refreshLeaderboard, syncLeaderboardNow]);

  useEffect(() => {
    applyDocumentTheme(activeProfile);
  }, [activeProfile]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await pruneExpiredLearningData();
        const [allProfiles, savedActiveId, drafts, existingBoard] = await Promise.all([
          listProfiles(),
          getMeta(ACTIVE_PROFILE_META_KEY),
          listModuleDrafts(),
          listLeaderboardEntries(),
        ]);
        if (cancelled) return;
        setModuleDrafts(drafts);

        // Backfill missing leaderboard snapshots for pre-existing profiles so everyone appears immediately.
        let boardRows = existingBoard;
        const boardIds = new Set(existingBoard.map((e) => e.profileId));
        const missing = allProfiles.filter((p) => !boardIds.has(p.id));
        if (missing.length > 0) {
          const [allProg, allAtt] = await Promise.all([listAllProgress(), listAllAttempts()]);
          const now = new Date().toISOString();
          const newEntries: LeaderboardEntry[] = [];
          for (const p of missing) {
            const entry = computeLeaderboardEntry(
              p,
              allProg.filter((pr) => pr.profileId === p.id),
              allAtt.filter((at) => at.profileId === p.id),
              ALL_UNITS,
              now,
            );
            await saveLeaderboardEntry(entry);
            newEntries.push(entry);
          }
          boardRows = [...existingBoard, ...newEntries];
        }
        if (!cancelled) {
          setLeaderboard(boardRows);
          leaderboardRef.current = boardRows;
          void syncLeaderboardNow();
        }

        const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const autostart = params?.get('autostart') === '1';

        if (allProfiles.length > 0) {
          const chosen = allProfiles.find((p) => p.id === savedActiveId) ?? allProfiles[0];
          setProfiles(allProfiles);
          setActiveProfileId(chosen.id);
          await loadProfileScopedData(chosen.id);
          if (!cancelled) {
            setArea('learner');
          }
        } else if (autostart) {
          // Creates a clean blank guest profile with ZERO fabricated progress when ?autostart=1 is passed.
          const now = new Date().toISOString();
          const gradeParam = Number(params?.get('grade'));
          const gradeLevel: GradeLevel =
            gradeParam >= 1 && gradeParam <= 6 && Number.isInteger(gradeParam)
              ? (gradeParam as GradeLevel)
              : 1;
          const genderParam = params?.get('gender');
          const gender: Gender = genderParam === 'girl' ? 'girl' : 'boy';
          const nameParam = (params?.get('name') ?? '').trim().slice(0, 32);
          const guest: LearnerProfile = {
            id: createId('prof'),
            nickname: nameParam || 'Sahabat Belajar',
            ageMode: gradeLevel <= 3 ? 'early' : 'teen',
            gradeLevel,
            gender,
            avatarId: gender,
            selectedDomains: ['reading', 'writing', 'numeracy'],
            settings: { ...DEFAULT_SETTINGS },
            masteryConfig: { ...DEFAULT_MASTERY_CONFIG },
            initialAssessmentCompleted: false,
            unlockedUnitIds: getStarterUnlockIdsForGrade(gradeLevel),
            companionConsentAccepted: true,
            isGuestSession: true,
            createdAt: now,
            updatedAt: now,
            totalMinutesActive: 0,
          };
          await saveProfile(guest);
          await setMeta(ACTIVE_PROFILE_META_KEY, guest.id);
          await syncLeaderboardForProfile(guest, [], [], now);
          if (!cancelled) {
            setProfiles([guest]);
            setActiveProfileId(guest.id);
            await loadProfileScopedData(guest.id);
            setLearnerRoute('home');
            setArea('learner');
          }
        } else {
          setArea('onboarding');
        }
      } catch (err) {
        if (!cancelled) {
          setStorageError(
            err instanceof Error
              ? err.message
              : 'Penyimpanan lokal tidak dapat dibuka. Pastikan browser tidak memblokir IndexedDB.',
          );
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadProfileScopedData]);

  const createProfile = useCallback(
    async (input: CreateProfileInput, activate = true): Promise<LearnerProfile> => {
      const now = new Date().toISOString();
      const cleanedNick = input.nickname.trim().slice(0, 32) || 'Sahabat Belajar';
      const domains: DomainId[] =
        input.selectedDomains.length > 0 ? input.selectedDomains : ['reading', 'writing', 'numeracy'];
      const gradeLevel: GradeLevel = input.gradeLevel ?? 1;
      const gender: Gender = input.gender === 'girl' ? 'girl' : 'boy';
      const defaultAvatar = input.avatarId && (input.avatarId === 'boy' || input.avatarId === 'girl')
        ? input.avatarId
        : gender;
      const profile: LearnerProfile = {
        id: createId('prof'),
        nickname: cleanedNick,
        ageMode: input.ageMode,
        gradeLevel,
        gender,
        avatarId: defaultAvatar,
        selectedDomains: domains,
        settings: { ...DEFAULT_SETTINGS, ...(input.settings ?? {}) },
        masteryConfig: { ...DEFAULT_MASTERY_CONFIG },
        initialAssessmentCompleted: false,
        unlockedUnitIds: getStarterUnlockIdsForGrade(gradeLevel),
        companionConsentAccepted: input.companionConsentAccepted,
        isGuestSession: Boolean(input.isGuestSession),
        createdAt: now,
        updatedAt: now,
        totalMinutesActive: 0,
      };
      await saveProfile(profile);
      setProfiles((prev) => [...prev, profile]);
      await syncLeaderboardForProfile(profile, [], [], now);
      if (activate) {
        setActiveProfileId(profile.id);
        await setMeta(ACTIVE_PROFILE_META_KEY, profile.id);
        await loadProfileScopedData(profile.id);
      }
      return profile;
    },
    [loadProfileScopedData, syncLeaderboardForProfile],
  );

  const selectProfile = useCallback(
    async (profileId: string) => {
      setActiveProfileId(profileId);
      await setMeta(ACTIVE_PROFILE_META_KEY, profileId);
      await loadProfileScopedData(profileId);
    },
    [loadProfileScopedData],
  );

  const persistProfile = useCallback(async (updated: LearnerProfile) => {
    const stamped = { ...updated, updatedAt: new Date().toISOString() };
    await saveProfile(stamped);
    setProfiles((prev) => prev.map((p) => (p.id === stamped.id ? stamped : p)));
  }, []);

  const updateActiveProfile = useCallback(
    async (patch: Partial<LearnerProfile>) => {
      if (!activeProfile) return;
      const nextGender = patch.gender ?? activeProfile.gender;
      const nextGrade = patch.gradeLevel ?? activeProfile.gradeLevel;
      const nextAgeMode =
        patch.ageMode ?? (patch.gradeLevel ? (patch.gradeLevel <= 3 ? 'early' : 'teen') : activeProfile.ageMode);
      const nextAvatarId =
        patch.avatarId ?? (patch.gender ? patch.gender : activeProfile.avatarId);
      const updated: LearnerProfile = {
        ...activeProfile,
        ...patch,
        gender: nextGender,
        gradeLevel: nextGrade,
        ageMode: nextAgeMode,
        avatarId: nextAvatarId,
      };
      // Changing grade level updates metadata only; locked levels stay locked until mastered.
      await persistProfile(updated);
      // Keep permanent leaderboard metadata (name, grade, avatar) in sync when edited.
      if (leaderboardRef.current.some((e) => e.profileId === updated.id)) {
        await syncLeaderboardForProfile(updated, progress, attempts);
      }
    },
    [activeProfile, persistProfile, syncLeaderboardForProfile, progress, attempts],
  );

  const recordAlphabetProgress = useCallback(
    async (updater: (prev: AlphabetProgress | undefined) => AlphabetProgress) => {
      const currentId = activeProfileIdRef.current;
      if (!currentId) return;
      const current = profilesRef.current.find((p) => p.id === currentId);
      if (!current) return;
      const nextAlphabet = updater(current.alphabetProgress);
      const stamped: LearnerProfile = {
        ...current,
        alphabetProgress: nextAlphabet,
        updatedAt: new Date().toISOString(),
      };
      // Sinkronkan ref & state lebih dulu agar ketukan cepat beruntun tidak saling menimpa
      profilesRef.current = profilesRef.current.map((p) => (p.id === stamped.id ? stamped : p));
      setProfiles((prev) => prev.map((p) => (p.id === stamped.id ? stamped : p)));
      await saveProfile(stamped);
    },
    [],
  );

  const updateSettings = useCallback(
    async (patch: Partial<AccessibilitySettings>) => {
      if (!activeProfile) return;
      await persistProfile({
        ...activeProfile,
        settings: { ...activeProfile.settings, ...patch },
      });
    },
    [activeProfile, persistProfile],
  );

  const updateMasteryConfig = useCallback(
    async (patch: Partial<MasteryRuleConfig>) => {
      if (!activeProfile) return;
      await persistProfile({
        ...activeProfile,
        masteryConfig: { ...activeProfile.masteryConfig, ...patch },
      });
    },
    [activeProfile, persistProfile],
  );

  const toggleUnitUnlock = useCallback(
    async (unitId: string) => {
      if (!activeProfile) return;
      const set = new Set(activeProfile.unlockedUnitIds);
      if (set.has(unitId)) set.delete(unitId);
      else set.add(unitId);
      await persistProfile({ ...activeProfile, unlockedUnitIds: Array.from(set) });
    },
    [activeProfile, persistProfile],
  );

  const saveInitialAssessment = useCallback(
    async (result: AssessmentResult, unlockedUnitIds: string[], profileOverride?: LearnerProfile) => {
      const target = profileOverride ?? activeProfile;
      if (!target) return;
      const mergedUnlocks = Array.from(new Set([...target.unlockedUnitIds, ...unlockedUnitIds]));
      await persistProfile({
        ...target,
        initialAssessmentCompleted: true,
        initialAssessmentResult: result,
        unlockedUnitIds: mergedUnlocks,
      });
    },
    [activeProfile, persistProfile],
  );

  const recordLessonSession = useCallback(
    async (input: RecordSessionInput) => {
      if (!activeProfile) {
        throw new Error('Tidak ada profil aktif.');
      }
      const unit = getUnitById(input.unitId);
      if (!unit) {
        throw new Error('Materi tidak ditemukan.');
      }
      const nowIso = new Date().toISOString();
      const attemptId = createId('att');
      const existingProgress = progressMap.get(unit.id);
      const updatedProgress = evaluateUnitProgress(
        existingProgress,
        activeProfile.id,
        unit,
        {
          correctCount: input.correctCount,
          totalQuestions: input.totalQuestions,
          hintsUsed: input.hintsUsed,
          endingDifficulty: input.endingDifficulty,
        },
        activeProfile.masteryConfig,
        nowIso,
      );

      const answerRecords: AnswerRecord[] = input.answers.map((a, idx) => ({
        ...a,
        id: `${attemptId}_${idx}`,
        attemptId,
        profileId: activeProfile.id,
      }));

      const accuracyPercent =
        input.totalQuestions > 0 ? Math.round((input.correctCount / input.totalQuestions) * 100) : 0;

      const attempt: ActivityAttempt = {
        id: attemptId,
        profileId: activeProfile.id,
        unitId: unit.id,
        domain: unit.domain,
        startedAt: input.startedAt,
        completedAt: nowIso,
        durationSeconds: Math.max(1, Math.round(input.durationSeconds)),
        totalQuestions: input.totalQuestions,
        correctCount: input.correctCount,
        accuracyPercent,
        hintsUsed: input.hintsUsed,
        scaffoldsTriggered: input.scaffoldsTriggered,
        startingDifficulty: input.startingDifficulty,
        endingDifficulty: input.endingDifficulty,
        statusAfter: updatedProgress.status,
        answerIds: answerRecords.map((a) => a.id),
      };

      const addedMinutes = Math.max(1, Math.round(input.durationSeconds / 60));
      const updatedProfile: LearnerProfile = {
        ...activeProfile,
        lastActiveUnitId: unit.id,
        totalMinutesActive: activeProfile.totalMinutesActive + addedMinutes,
        updatedAt: nowIso,
      };

      await saveAttemptWithAnswers(attempt, answerRecords, updatedProgress, updatedProfile);

      const nextProgress = [...progress.filter((p) => p.id !== updatedProgress.id), updatedProgress];
      const nextAttempts = [attempt, ...attempts];

      setProgress(nextProgress);
      setAttempts(nextAttempts);
      setProfiles((prev) => prev.map((p) => (p.id === updatedProfile.id ? updatedProfile : p)));
      await syncLeaderboardForProfile(updatedProfile, nextProgress, nextAttempts, nowIso);

      try {
        await pruneExpiredLearningData(nowIso);
        await buildAndSaveArchive(updatedProfile, nextProgress, nextAttempts, notes, nowIso);
      } catch {
        // Keep the saved lesson session intact if automatic snapshot generation fails.
      }

      return { attempt, updatedProgress };
    },
    [activeProfile, progressMap, progress, attempts, notes, buildAndSaveArchive, syncLeaderboardForProfile],
  );

  const addNote = useCallback(
    async (text: string, category: CompanionNote['category']) => {
      if (!activeProfile) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      const note: CompanionNote = {
        id: createId('note'),
        profileId: activeProfile.id,
        text: trimmed.slice(0, 2000),
        category,
        createdAt: now,
        updatedAt: now,
      };
      await saveNote(note);
      setNotes((prev) => [note, ...prev]);
    },
    [activeProfile],
  );

  const removeNote = useCallback(async (noteId: string) => {
    await deleteNote(noteId);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  }, []);

  const removeProfile = useCallback(
    async (profileId: string) => {
      await deleteProfileCascade(profileId);
      const remaining = profiles.filter((p) => p.id !== profileId);
      setProfiles(remaining);
      setLeaderboard((prev) => prev.filter((e) => e.profileId !== profileId));
      broadcastLeaderboard();
      if (activeProfileId === profileId) {
        if (remaining.length > 0) {
          const next = remaining[0];
          setActiveProfileId(next.id);
          await setMeta(ACTIVE_PROFILE_META_KEY, next.id);
          await loadProfileScopedData(next.id);
        } else {
          setActiveProfileId(null);
          await deleteMeta(ACTIVE_PROFILE_META_KEY);
          await loadProfileScopedData(null);
          setArea('onboarding');
        }
      }
    },
    [profiles, activeProfileId, loadProfileScopedData, broadcastLeaderboard],
  );

  const removeLeaderboardEntry = useCallback(
    async (profileId: string) => {
      await deleteLeaderboardEntry(profileId);
      setLeaderboard((prev) => prev.filter((e) => e.profileId !== profileId));
      broadcastLeaderboard();
      const remote = await deleteSharedLeaderboardEntry(profileId);
      if (remote && remote.shared) {
        setLeaderboardSyncStatus('shared');
        await applyCanonicalLeaderboard(remote.entries);
      }
    },
    [applyCanonicalLeaderboard, broadcastLeaderboard],
  );

  const clearAllLeaderboard = useCallback(async () => {
    await clearLeaderboardStore();
    setLeaderboard([]);
    broadcastLeaderboard();
    const remote = await resetSharedLeaderboard();
    if (remote && remote.shared) {
      setLeaderboardSyncStatus('shared');
      await applyCanonicalLeaderboard(remote.entries);
    }
  }, [applyCanonicalLeaderboard, broadcastLeaderboard]);

  const getStudentProgressBundle = useCallback(async (profileId: string) => {
    const profile = profilesRef.current.find((p) => p.id === profileId) ?? null;
    const [prog, atts] = await Promise.all([
      listProgressForProfile(profileId),
      listAttemptsForProfile(profileId),
    ]);
    return { profile, progress: prog, attempts: atts };
  }, []);

  const exportProfile = useCallback(async (profileId: string) => {
    return exportProfileData(profileId);
  }, []);

  const importProfile = useCallback(
    async (payload: ProfileBackupPayload) => {
      await importProfileData(payload);
      const all = await listProfiles();
      setProfiles(all);
      setActiveProfileId(payload.profile.id);
      await setMeta(ACTIVE_PROFILE_META_KEY, payload.profile.id);
      await loadProfileScopedData(payload.profile.id);
      await syncLeaderboardForProfile(payload.profile, payload.progress, payload.attempts);
    },
    [loadProfileScopedData, syncLeaderboardForProfile],
  );

  const saveCurrentReportArchive = useCallback(async (): Promise<LearningReportArchive> => {
    if (!activeProfile) {
      throw new Error('Tidak ada profil aktif.');
    }
    const nowIso = new Date().toISOString();
    await pruneExpiredLearningData(nowIso);
    const freshAttempts = await listAttemptsForProfile(activeProfile.id);
    setAttempts(freshAttempts);
    return buildAndSaveArchive(activeProfile, progress, freshAttempts, notes, nowIso);
  }, [activeProfile, progress, notes, buildAndSaveArchive]);

  const removeReportArchive = useCallback(async (archiveId: string) => {
    await deleteReportArchive(archiveId);
    setReportArchives((prev) => prev.filter((a) => a.id !== archiveId));
  }, []);

  const exportAllLearnersExcel = useCallback(async () => {
    const nowIso = new Date().toISOString();
    const [allProfiles, allProgress, allAttempts] = await Promise.all([
      listProfiles(),
      listAllProgress(),
      listAllAttempts(),
    ]);
    const entries = allProfiles.map((profile) => ({
      profile,
      progress: allProgress.filter((p) => p.profileId === profile.id),
      attempts: allAttempts.filter((a) => a.profileId === profile.id),
    }));
    const bytes = buildAllLearnersExcelWorkbook(entries, ALL_UNITS.length, nowIso);
    const fileName = buildAllLearnersFileName(toLocalDateKey(nowIso));
    return { fileName, bytes };
  }, []);

  const pruneExpiredNow = useCallback(async () => {
    const res = await pruneExpiredLearningData();
    if (activeProfileId) {
      await loadProfileScopedData(activeProfileId);
    }
    return { deletedArchives: res.deletedArchives, deletedAttempts: res.deletedAttempts };
  }, [activeProfileId, loadProfileScopedData]);

  const wipeAllData = useCallback(async () => {
    await clearAllLocalData();
    setProfiles([]);
    setActiveProfileId(null);
    setProgress([]);
    setAttempts([]);
    setNotes([]);
    setReportArchives([]);
    setModuleDrafts([]);
    setLeaderboard([]);
    broadcastLeaderboard();
    setArea('onboarding');
  }, [broadcastLeaderboard]);

  const upsertModuleDraft = useCallback(async (draft: EducatorModuleDraft) => {
    await saveModuleDraft(draft);
    setModuleDrafts((prev) => {
      const rest = prev.filter((d) => d.id !== draft.id);
      return [draft, ...rest];
    });
  }, []);

  const removeModuleDraft = useCallback(async (id: string) => {
    await deleteModuleDraft(id);
    setModuleDrafts((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const startLesson = useCallback((unitId: string) => {
    setActiveUnitId(unitId);
    setArea('lesson');
  }, []);

  const exitLesson = useCallback((returnRoute?: LearnerRoute) => {
    setActiveUnitId(null);
    if (returnRoute) setLearnerRoute(returnRoute);
    setArea('learner');
  }, []);

  const openAlphabetStudio = useCallback((domain: 'reading' | 'writing', letter?: string) => {
    setActiveUnitId(null);
    setAlphabetDomain(domain);
    setAlphabetInitialLetter(letter ?? null);
    setArea('alphabet');
  }, []);

  const exitAlphabetStudio = useCallback((returnRoute?: LearnerRoute) => {
    if (returnRoute) setLearnerRoute(returnRoute);
    setArea('learner');
  }, []);

  const value: AppContextValue = {
    ready,
    storageError,
    area,
    learnerRoute,
    parentRoute,
    activeUnitId,
    alphabetDomain,
    alphabetInitialLetter,
    profiles,
    activeProfile,
    progress,
    progressMap,
    attempts,
    notes,
    reportArchives,
    moduleDrafts,
    leaderboard,
    leaderboardSyncStatus,
    parentGateOpen,
    openParentGate: () => setParentGateOpen(true),
    closeParentGate: () => setParentGateOpen(false),
    unlockParentArea: () => {
      setParentGateOpen(false);
      setParentRoute('dashboard');
      setArea('parent');
    },
    exitParentArea: () => {
      if (activeProfile) setArea('learner');
      else setArea('onboarding');
    },
    setLearnerRoute,
    setParentRoute,
    startLesson,
    exitLesson,
    openAlphabetStudio,
    exitAlphabetStudio,
    startNewProfileOnboarding: () => setArea('onboarding'),
    createProfile,
    selectProfile,
    updateActiveProfile,
    recordAlphabetProgress,
    updateSettings,
    updateMasteryConfig,
    toggleUnitUnlock,
    saveInitialAssessment,
    recordLessonSession,
    addNote,
    removeNote,
    removeProfile,
    removeLeaderboardEntry,
    clearAllLeaderboard,
    refreshLeaderboard,
    syncLeaderboardNow,
    getStudentProgressBundle,
    exportProfile,
    importProfile,
    wipeAllData,
    saveCurrentReportArchive,
    removeReportArchive,
    exportAllLearnersExcel,
    pruneExpiredNow,
    upsertModuleDraft,
    removeModuleDraft,
    enterLearnerArea: (initialRoute?: LearnerRoute) => {
      setLearnerRoute(initialRoute ?? 'reading');
      setArea('learner');
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp harus dipakai di dalam AppProvider.');
  }
  return ctx;
}
