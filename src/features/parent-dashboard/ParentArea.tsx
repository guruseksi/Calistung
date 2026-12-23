import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Database,
  Download,
  FileSpreadsheet,
  Grid,
  LayoutDashboard,
  Lock,
  Menu,
  Plus,
  Printer,
  Settings,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DOMAIN_LABELS,
  STATUS_LABELS,
  type AssessmentResponse,
  type CompanionNote,
  type DomainId,
  type GradeLevel,
  type LearningReportArchive,
  type ParentRoute,
  type TextSize,
} from '../../models/types';
import { ALL_UNITS, UNITS_BY_DOMAIN, getUnitById } from '../../content/index';
import { INITIAL_ASSESSMENT_ITEMS } from '../../content/assessment';
import {
  evaluateInitialAssessment,
  getDueReviews,
  isUnitUnlocked,
  recommendNextUnit,
} from '../adaptive-learning/engine';
import {
  createBalancedSlotPicker,
  createShuffleSeed,
  shuffleOptionsBalanced,
} from '../adaptive-learning/shuffle';
import { parseAndValidateBackup } from '../../storage/backup';
import { useApp } from '../../app/AppContext';
import { playUiSound, setAmbientPreferences } from '../../services/audio';
import { buildLearnerExcelWorkbook } from '../reporting/excelReport';
import {
  buildArchiveFileName,
  RETENTION_DAYS,
  toLocalDateKey,
} from '../reporting/learningArchive';
import {
  buildDomainAchievementNarrative,
  DOMAIN_SUBJECT_CP,
  evaluateKktp,
  getFaseForGrade,
  NATIONAL_STANDARD_REFS,
} from '../reporting/nationalStandards';
import { BrandMark } from '../../components/BrandMark';
import { AVATAR_OPTIONS, LearnerAvatar } from '../../components/Avatars';
import { ParentDashboardCard } from '../../components/Cards';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  InstallPWAButton,
  ProgressIndicator,
  StatusLabel,
} from '../../components/CommonUI';
import { AnswerOption } from '../../components/ActivityPrimitives';
import { QuestionVisual } from '../../components/Illustrations';
import { SettingToggleRow } from '../../pages/LearnerPages';
import { EducatorStudio } from './EducatorStudio';
import { LeaderboardPanel } from './LeaderboardPanel';
import { ReportArchivePanel } from './ReportArchivePanel';
import { StudentScoreDetailModal } from './StudentScoreDetailModal';

const PARENT_NAV: Array<{
  id: ParentRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'leaderboard', label: 'Peringkat & Nilai', icon: Trophy },
  { id: 'profiles', label: 'Profil Murid', icon: Users },
  { id: 'assessment', label: 'Asesmen Awal', icon: ClipboardCheck },
  { id: 'competency', label: 'Peta Kompetensi', icon: Grid },
  { id: 'report', label: 'Laporan Belajar', icon: FileSpreadsheet },
  { id: 'recommendations', label: 'Rekomendasi', icon: Compass },
  { id: 'studio', label: 'Studio Guru', icon: Sparkles },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
  { id: 'backup', label: 'Cadangan & Data', icon: Database },
];

const NOTE_CATEGORY_LABELS: Record<CompanionNote['category'], string> = {
  observasi: 'Observasi',
  dukungan: 'Dukungan',
  target: 'Target',
};

function formatDateId(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function downloadUint8Array(filename: string, bytes: Uint8Array, mime: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const ParentArea: React.FC = () => {
  const {
    parentRoute,
    setParentRoute,
    exitParentArea,
    profiles,
    activeProfile,
    selectProfile,
    updateActiveProfile,
    updateSettings,
    updateMasteryConfig,
    toggleUnitUnlock,
    saveInitialAssessment,
    progress,
    progressMap,
    attempts,
    notes,
    reportArchives,
    saveCurrentReportArchive,
    removeReportArchive,
    exportAllLearnersExcel,
    addNote,
    removeNote,
    removeProfile,
    leaderboard,
    leaderboardSyncStatus,
    syncLeaderboardNow,
    removeLeaderboardEntry,
    clearAllLeaderboard,
    getStudentProgressBundle,
    exportProfile,
    importProfile,
    wipeAllData,
    startNewProfileOnboarding,
    startLesson,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Notes state
  const [noteText, setNoteText] = useState('');
  const [noteCategory, setNoteCategory] = useState<CompanionNote['category']>('observasi');

  // Profile edit state
  const [editNick, setEditNick] = useState(activeProfile?.nickname ?? '');
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  // Re-assessment state
  const [reassessing, setReassessing] = useState(false);
  const [assessIdx, setAssessIdx] = useState(0);
  const [assessResponses, setAssessResponses] = useState<AssessmentResponse[]>([]);
  const [assessShowHint, setAssessShowHint] = useState(false);
  const [assessSeed, setAssessSeed] = useState<string>(() => createShuffleSeed('assess'));

  // Backup & delete state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteProfileId, setConfirmDeleteProfileId] = useState<string | null>(null);
  const [confirmWipeOpen, setConfirmWipeOpen] = useState(false);

  // Leaderboard & per-student breakdown modal state
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailRank, setDetailRank] = useState<number | null>(null);
  const [detailBundle, setDetailBundle] = useState<{
    profile: typeof activeProfile;
    remoteEntry: (typeof leaderboard)[number] | null;
    progress: typeof progress;
    attempts: typeof attempts;
  }>({ profile: null, remoteEntry: null, progress: [], attempts: [] });
  const [confirmDeleteLb, setConfirmDeleteLb] = useState<{ profileId: string; nickname: string } | null>(null);
  const [confirmResetLbOpen, setConfirmResetLbOpen] = useState(false);

  const openStudentScoreDetail = (
    profileId: string,
    rank: number | null = null,
    entry?: (typeof leaderboard)[number] | null,
  ) => {
    setDetailModalOpen(true);
    setDetailLoading(true);
    setDetailRank(rank);
    void getStudentProgressBundle(profileId)
      .then((bundle) => {
        setDetailBundle({ ...bundle, remoteEntry: entry ?? null });
      })
      .finally(() => {
        setDetailLoading(false);
      });
  };

  // Excel archive state
  const [excelBusy, setExcelBusy] = useState<'download' | 'snapshot' | 'all' | null>(null);
  const [reportFeedback, setReportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const nowIso = useMemo(() => new Date().toISOString(), []);
  const activeGrade: GradeLevel = activeProfile?.gradeLevel ?? 1;
  const faseInfo = useMemo(() => getFaseForGrade(activeGrade), [activeGrade]);

  const stats = useMemo(() => {
    const masteredCount = ALL_UNITS.filter((u) => progressMap.get(u.id)?.status === 'mastered').length;
    const totalSessions = attempts.length;
    const avgAccuracy =
      totalSessions > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.accuracyPercent, 0) / totalSessions)
        : 0;
    const byDomain = (['reading', 'writing', 'numeracy'] as DomainId[]).map((domain) => {
      const units = UNITS_BY_DOMAIN[domain];
      const mastered = units.filter((u) => progressMap.get(u.id)?.status === 'mastered').length;
      const inProgress = units.filter((u) => {
        const s = progressMap.get(u.id)?.status;
        return s === 'in_progress' || s === 'emerging' || s === 'needs_practice';
      }).length;
      const domAttempts = attempts.filter((a) => a.domain === domain);
      const domAvg =
        domAttempts.length > 0
          ? Math.round(domAttempts.reduce((sum, a) => sum + a.accuracyPercent, 0) / domAttempts.length)
          : null;
      return { domain, total: units.length, mastered, inProgress, avgAccuracy: domAvg };
    });
    const overallKktp = totalSessions > 0 ? evaluateKktp(avgAccuracy) : null;
    return { masteredCount, totalSessions, avgAccuracy, overallKktp, byDomain };
  }, [progressMap, attempts]);

  const recommendation = useMemo(
    () => (activeProfile ? recommendNextUnit(ALL_UNITS, progress, activeProfile, nowIso) : null),
    [activeProfile, progress, nowIso],
  );

  const dueReviews = useMemo(
    () => getDueReviews(progress, ALL_UNITS, nowIso),
    [progress, nowIso],
  );

  const assessItems = useMemo(() => {
    const domains = activeProfile?.selectedDomains ?? ['reading', 'writing', 'numeracy'];
    const pickSlot = createBalancedSlotPicker(assessSeed);
    return INITIAL_ASSESSMENT_ITEMS.filter((i) => domains.includes(i.domain)).map((item) => ({
      ...item,
      options: shuffleOptionsBalanced(
        item.options,
        (o) => o.id === item.correctAnswer,
        `${assessSeed}::${item.id}`,
        pickSlot(item.options.length),
      ),
    }));
  }, [activeProfile, assessSeed]);

  const navigate = (route: ParentRoute) => {
    playUiSound('nav');
    setParentRoute(route);
    setMobileMenuOpen(false);
    setProfileSavedMsg(null);
    setBackupMsg(null);
    setReportFeedback(null);
    if (route === 'profiles' && activeProfile) {
      setEditNick(activeProfile.nickname);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await addNote(noteText, noteCategory);
    setNoteText('');
  };

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;
    const cleaned = editNick.trim().slice(0, 32);
    if (!cleaned) return;
    await updateActiveProfile({ nickname: cleaned });
    setProfileSavedMsg('Perubahan profil tersimpan.');
  };

  const handleToggleProfileDomain = async (domain: DomainId) => {
    if (!activeProfile) return;
    const exists = activeProfile.selectedDomains.includes(domain);
    if (exists && activeProfile.selectedDomains.length <= 1) return;
    const next = exists
      ? activeProfile.selectedDomains.filter((d) => d !== domain)
      : [...activeProfile.selectedDomains, domain];
    await updateActiveProfile({ selectedDomains: next });
  };

  const handleAnswerReassess = async (optionId: string) => {
    const item = assessItems[assessIdx];
    if (!item || !activeProfile) return;
    const nextResponses: AssessmentResponse[] = [
      ...assessResponses,
      {
        questionId: item.id,
        domain: item.domain,
        level: item.level,
        isCorrect: optionId === item.correctAnswer,
        usedHint: assessShowHint,
      },
    ];
    if (assessIdx + 1 < assessItems.length) {
      setAssessResponses(nextResponses);
      setAssessIdx(assessIdx + 1);
      setAssessShowHint(false);
    } else {
      const evaluated = evaluateInitialAssessment(nextResponses, activeProfile.selectedDomains, ALL_UNITS);
      await saveInitialAssessment(
        {
          completedAt: new Date().toISOString(),
          responses: nextResponses,
          domains: evaluated.domains,
        },
        evaluated.unlockedUnitIds,
      );
      setReassessing(false);
      setAssessResponses([]);
      setAssessIdx(0);
    }
  };

  const handleExportActive = async () => {
    if (!activeProfile) return;
    try {
      const payload = await exportProfile(activeProfile.id);
      const safeName = activeProfile.nickname.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'profil';
      downloadBlob(
        `calistung-cadangan-${safeName}-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(payload, null, 2),
        'application/json;charset=utf-8',
      );
      setBackupMsg({ type: 'ok', text: `Cadangan profil "${activeProfile.nickname}" berhasil diunduh.` });
    } catch (err) {
      setBackupMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengekspor cadangan.' });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupMsg(null);
    try {
      const raw = await file.text();
      const validated = parseAndValidateBackup(raw);
      if (!validated.valid || !validated.payload) {
        setBackupMsg({ type: 'err', text: validated.error ?? 'Berkas cadangan tidak valid.' });
        return;
      }
      await importProfile(validated.payload);
      setBackupMsg({
        type: 'ok',
        text: `Profil "${validated.payload.profile.nickname}" berhasil dipulihkan (${validated.payload.progress.length} catatan unit, ${validated.payload.attempts.length} sesi).`,
      });
    } catch (err) {
      setBackupMsg({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membaca berkas cadangan.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadReportTxt = () => {
    if (!activeProfile) return;
    const masteredUnits = ALL_UNITS.filter((u) => progressMap.get(u.id)?.status === 'mastered');
    const inProgressUnits = ALL_UNITS.filter((u) => {
      const s = progressMap.get(u.id)?.status;
      return s && s !== 'not_started' && s !== 'mastered';
    });
    const lines = [
      `LAPORAN PERKEMBANGAN BELAJAR — CALISTUNG`,
      `Tanggal: ${formatDateId(nowIso)}`,
      `Nama Panggilan: ${activeProfile.nickname}`,
      `Kelas: Kelas ${activeProfile.gradeLevel ?? 1} SD`,
      `------------------------------------------------------------`,
      `CATATAN NON-DIAGNOSTIK:`,
      `Laporan ini merangkum latihan mandiri pada Calistung sebagai panduan pendampingan belajar, bukan diagnosis medis atau psikologis.`,
      ``,
      `RINGKASAN PERKEMBANGAN`,
      `- Unit dikuasai: ${stats.masteredCount} dari ${ALL_UNITS.length}`,
      `- Total sesi selesai: ${stats.totalSessions}`,
      `- Rata-rata akurasi sesi: ${stats.totalSessions > 0 ? `${stats.avgAccuracy}%` : 'Belum ada sesi'}`,
      `- Perkiraan waktu belajar aktif: ${activeProfile.totalMinutesActive} menit`,
      ``,
      `PER BIDANG`,
      ...stats.byDomain.map((d) => `- ${DOMAIN_LABELS[d.domain]}: ${d.mastered}/${d.total} dikuasai (${d.inProgress} sedang dilatih)`),
      ``,
      `KOMPETENSI SUDAH DIKUASAI`,
      ...(masteredUnits.length > 0 ? masteredUnits.map((u) => `- ${u.level} ${u.title}`) : ['- Belum ada unit yang mencapai status dikuasai.']),
      ``,
      `KOMPETENSI SEDANG DIPELAJARI`,
      ...(inProgressUnits.length > 0
        ? inProgressUnits.map((u) => {
            const p = progressMap.get(u.id);
            return `- ${u.level} ${u.title} (${STATUS_LABELS[p?.status ?? 'in_progress']}, akurasi terakhir ${p?.lastAccuracy ?? 0}%)`;
          })
        : ['- Belum ada unit yang sedang berlangsung.']),
      ``,
      `REKOMENDASI BERIKUTNYA`,
      recommendation ? `- ${recommendation.unit.level} ${recommendation.unit.title} — ${recommendation.reason}` : '- Pilih unit awal sesuai minat murid.',
      ``,
      `CATATAN PENDAMPING`,
      ...(notes.length > 0
        ? notes.map((n) => `- [${NOTE_CATEGORY_LABELS[n.category]} · ${formatDateId(n.createdAt)}] ${n.text}`)
        : ['- Belum ada catatan pendamping.']),
    ];
    downloadBlob(
      `laporan-belajar-${activeProfile.nickname.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'murid'}.txt`,
      lines.join('\n'),
      'text/plain;charset=utf-8',
    );
  };

  const handleDownloadLiveExcel = () => {
    if (!activeProfile) return;
    setExcelBusy('download');
    setReportFeedback(null);
    try {
      const currentIso = new Date().toISOString();
      const bytes = buildLearnerExcelWorkbook({
        profile: activeProfile,
        units: ALL_UNITS,
        progress,
        attempts,
        notes,
        nowIso: currentIso,
      });
      const fileName = buildArchiveFileName(
        activeProfile.nickname,
        activeProfile.gradeLevel ?? 1,
        toLocalDateKey(currentIso),
      );
      downloadUint8Array(fileName, bytes, XLSX_MIME);
      playUiSound('download');
      setReportFeedback({ type: 'ok', text: `Berkas ${fileName} berhasil diunduh.` });
    } catch (err) {
      setReportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat berkas Excel.',
      });
    } finally {
      setExcelBusy(null);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!activeProfile) return;
    setExcelBusy('snapshot');
    setReportFeedback(null);
    try {
      const saved = await saveCurrentReportArchive();
      playUiSound('gentle_ok');
      setReportFeedback({
        type: 'ok',
        text: `Snapshot ${saved.fileName} tersimpan untuk ${RETENTION_DAYS} hari.`,
      });
    } catch (err) {
      setReportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan snapshot laporan.',
      });
    } finally {
      setExcelBusy(null);
    }
  };

  const handleDownloadAllExcel = async () => {
    setExcelBusy('all');
    setReportFeedback(null);
    try {
      const { fileName, bytes } = await exportAllLearnersExcel();
      downloadUint8Array(fileName, bytes, XLSX_MIME);
      playUiSound('download');
      setReportFeedback({ type: 'ok', text: `Rekap semua murid (${fileName}) berhasil diunduh.` });
    } catch (err) {
      setReportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat rekap semua murid.',
      });
    } finally {
      setExcelBusy(null);
    }
  };

  const handleDownloadSavedArchive = (archive: LearningReportArchive) => {
    downloadUint8Array(archive.fileName, archive.data, XLSX_MIME);
    playUiSound('download');
    setReportFeedback({ type: 'ok', text: `Mengunduh arsip ${archive.fileName}.` });
  };

  const handleDeleteSavedArchive = async (archiveId: string) => {
    setReportFeedback(null);
    try {
      await removeReportArchive(archiveId);
      playUiSound('erase');
      setReportFeedback({ type: 'ok', text: 'Arsip laporan dihapus dari perangkat.' });
    } catch (err) {
      setReportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus arsip laporan.',
      });
    }
  };

  const renderSidebarNav = () => (
    <>
      <div className="px-4 py-3 border-b border-border space-y-2">
        <label htmlFor="parent-profile-select" className="block text-xs font-medium text-ink-muted">
          Murid yang dipantau
        </label>
        {profiles.length > 0 ? (
          <select
            id="parent-profile-select"
            value={activeProfile?.id ?? ''}
            onChange={(e) => {
              const id = e.target.value;
              const found = profiles.find((p) => p.id === id);
              if (found) setEditNick(found.nickname);
              void selectProfile(id);
            }}
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border-strong bg-surface text-sm font-medium text-ink"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname} (Kelas {p.gradeLevel ?? 1} SD)
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs text-ink-muted">Belum ada profil tersimpan.</p>
        )}
      </div>

      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto" aria-label="Menu area pendamping">
        {PARENT_NAV.map((item) => {
          const Icon = item.icon;
          const active = parentRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-lg text-sm transition-colors text-left ${
                active
                  ? 'bg-accent-soft text-accent font-semibold'
                  : 'text-ink-muted hover:text-ink hover:bg-surface-subtle'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-border">
        <button
          type="button"
          onClick={exitParentArea}
          className="rt-btn-secondary w-full flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] text-sm"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Kembali ke Area Murid</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="parent-surface flex-1 min-h-0 bg-canvas text-ink flex flex-col lg:flex-row print:block">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex no-print flex-col w-64 shrink-0 bg-surface border-r border-border h-full">
        <div className="px-5 h-16 shrink-0 flex items-center justify-between border-b border-border">
          <div className="flex items-center gap-2">
            <BrandMark size={26} showWordmark={false} />
            <div>
              <p className="text-sm font-display font-bold text-ink leading-tight">Area Pendamping</p>
              <p className="text-[11px] text-ink-muted leading-tight">Orang Tua &amp; Guru</p>
            </div>
          </div>
        </div>
        {renderSidebarNav()}
      </aside>

      {/* Mobile header */}
      <header className="lg:hidden shrink-0 no-print bg-surface border-b border-border pt-safe">
        <div className="flex items-center justify-between gap-2 px-4 h-14">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka menu area pendamping"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="text-sm font-display font-bold text-ink truncate">
            {PARENT_NAV.find((n) => n.id === parentRoute)?.label ?? 'Area Pendamping'}
          </span>
          <button
            type="button"
            onClick={exitParentArea}
            className="min-h-[44px] px-2.5 text-xs font-semibold text-accent whitespace-nowrap"
          >
            Ke Murid
          </button>
        </div>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print" role="dialog" aria-modal="true" aria-label="Menu pendamping">
          <div className="w-72 max-w-[85vw] bg-surface h-full flex flex-col border-r border-border shadow-xl">
            <div className="px-4 h-14 flex items-center justify-between border-b border-border">
              <span className="text-sm font-display font-bold text-ink">Area Pendamping</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarNav()}
          </div>
          <button
            type="button"
            aria-label="Tutup latar menu"
            className="flex-1 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main content */}
      <main id="main-content" className="flex-1 min-w-0 overflow-y-auto print:overflow-visible px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-5xl w-full mx-auto">
        {parentRoute === 'studio' ? (
          <EducatorStudio />
        ) : parentRoute === 'leaderboard' ? (
          <LeaderboardPanel
            entries={leaderboard}
            activeProfileId={activeProfile?.id}
            syncStatus={leaderboardSyncStatus}
            onRefresh={syncLeaderboardNow}
            onSelectStudent={(pid, r, entry) => openStudentScoreDetail(pid, r, entry)}
            onRequestDeleteEntry={(profileId, nickname) => setConfirmDeleteLb({ profileId, nickname })}
            onRequestResetAll={() => setConfirmResetLbOpen(true)}
          />
        ) : !activeProfile && parentRoute !== 'backup' && parentRoute !== 'profiles' ? (
          <EmptyState
            title="Belum ada profil murid"
            description="Buat profil murid terlebih dahulu agar perkembangan belajar dapat dicatat secara lokal di perangkat ini."
            action={
              <button
                type="button"
                onClick={startNewProfileOnboarding}
                className="rt-btn-primary px-5 py-2.5 min-h-[44px] text-sm"
              >
                Buat Profil Murid
              </button>
            }
          />
        ) : (
          <>
            {/* 1. DASHBOARD */}
            {parentRoute === 'dashboard' && activeProfile && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold text-ink">Ringkasan — {activeProfile.nickname}</h1>
                    <p className="text-sm text-ink-muted">
                      Kelas {activeGrade} SD · {faseInfo.label} ({faseInfo.gradeRange}) · Asesmen awal{' '}
                      {activeProfile.initialAssessmentCompleted ? 'selesai' : 'belum dilakukan'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
                    <button
                      type="button"
                      disabled={excelBusy !== null}
                      onClick={handleDownloadLiveExcel}
                      className="rt-btn-primary px-4 py-2.5 min-h-[44px] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Unduh Excel (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('report')}
                      className="rt-btn-secondary px-4 py-2.5 min-h-[44px] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Buka Laporan</span>
                    </button>
                  </div>
                </div>

                {reportFeedback && (
                  reportFeedback.type === 'err' ? (
                    <ErrorState message={reportFeedback.text} />
                  ) : (
                    <div role="status" className="rt-card-flat px-4 py-3 flex items-center gap-2 text-sm text-success no-print">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{reportFeedback.text}</span>
                    </div>
                  )
                )}

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <ParentDashboardCard
                    label="Unit dikuasai"
                    value={`${stats.masteredCount}/${ALL_UNITS.length}`}
                    helper={`${activeProfile.masteryConfig.minAccuracyPercent}% × ${activeProfile.masteryConfig.minConsistentSessions} sesi`}
                  />
                  <ParentDashboardCard
                    label="Sesi selesai"
                    value={stats.totalSessions}
                    helper={dueReviews.length > 0 ? `${dueReviews.length} siap diulang` : 'Belum ada jadwal ulang'}
                  />
                  <ParentDashboardCard
                    label="Rata-rata akurasi"
                    value={stats.totalSessions > 0 ? `${stats.avgAccuracy}%` : '—'}
                    helper={
                      stats.overallKktp
                        ? `${stats.overallKktp.predikat} (${stats.overallKktp.rubrik})`
                        : 'Belum ada data sesi'
                    }
                  />
                  <ParentDashboardCard
                    label="Waktu belajar"
                    value={`${activeProfile.totalMinutesActive} mnt`}
                    helper="Total tercatat lokal"
                  />
                </div>

                {profiles.length > 0 && (
                  <section className="rt-card-flat p-5 space-y-3 no-print">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-ink">Daftar Murid &amp; Rincian Nilai</h2>
                        <p className="text-xs text-ink-muted">
                          Ketuk nama murid untuk melihat rincian nilai dan indikator ketercapaian belajar.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('leaderboard')}
                        className="rt-btn-secondary px-3 py-1.5 min-h-[38px] text-xs font-bold shrink-0 inline-flex items-center gap-1.5"
                      >
                        <Trophy className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                        <span>Peringkat</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {profiles.map((p) => {
                        const lb = leaderboard.find((e) => e.profileId === p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => openStudentScoreDetail(p.id, null)}
                            className={`inline-flex items-center gap-2 px-3 py-2 min-h-[42px] rounded-xl border text-left transition-colors cursor-pointer ${
                              p.id === activeProfile.id
                                ? 'bg-[#F3EEFF] border-[#7C3AED] text-[#0F1B3D]'
                                : 'bg-surface border-border hover:border-[#C4B5FD] text-ink'
                            }`}
                          >
                            <LearnerAvatar avatarId={p.avatarId} gender={p.gender} size={26} />
                            <span className="text-sm font-bold">{p.nickname}</span>
                            {lb && (
                              <span className="text-xs font-mono text-[#5B21B6] font-semibold tabular-nums">
                                {lb.points}p
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section className="rt-card-flat p-5 space-y-4">
                  <h2 className="text-base font-bold text-ink">Perkembangan per Bidang</h2>
                  <div className="space-y-4">
                    {stats.byDomain.map((d) => (
                      <ProgressIndicator
                        key={d.domain}
                        value={d.mastered}
                        max={d.total}
                        tone={d.domain}
                        label={`${DOMAIN_LABELS[d.domain]} — ${d.mastered} dikuasai · ${d.inProgress} dilatih · ${d.total} unit`}
                      />
                    ))}
                  </div>
                </section>

                <ReportArchivePanel
                  profileNickname={activeProfile.nickname}
                  archives={reportArchives}
                  profileCount={profiles.length}
                  compact
                  busyAction={excelBusy}
                  onDownloadLive={handleDownloadLiveExcel}
                  onSaveSnapshot={() => void handleSaveSnapshot()}
                  onDownloadAll={() => void handleDownloadAllExcel()}
                  onDownloadArchive={handleDownloadSavedArchive}
                  onDeleteArchive={(id) => void handleDeleteSavedArchive(id)}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <section className="lg:col-span-7 rt-card-flat p-5 space-y-3">
                    <h2 className="text-base font-bold text-ink">Riwayat Sesi Terbaru</h2>
                    {attempts.length === 0 ? (
                      <p className="text-sm text-ink-muted py-4">
                        Belum ada sesi selesai. Ringkasan sesi muncul di sini setelah latihan selesai.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left border-collapse">
                          <thead>
                            <tr className="border-b border-border text-xs text-ink-muted">
                              <th className="py-2 pr-3 font-medium">Unit</th>
                              <th className="py-2 px-2 font-medium">Akurasi &amp; KKTP</th>
                              <th className="py-2 px-2 font-medium">Status</th>
                              <th className="py-2 pl-2 font-medium">Tanggal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/70">
                            {attempts.slice(0, 8).map((att) => {
                              const u = getUnitById(att.unitId);
                              const kktp = evaluateKktp(att.accuracyPercent);
                              return (
                                <tr key={att.id}>
                                  <td className="py-2.5 pr-3 text-ink font-medium">
                                    {u ? `${u.level} · ${u.title}` : att.unitId}
                                  </td>
                                  <td className="py-2.5 px-2 whitespace-nowrap">
                                    <span className="font-mono tabular-nums font-medium text-ink">
                                      {att.accuracyPercent}%
                                    </span>
                                    <span className="block text-[11px] text-ink-muted">
                                      {kktp.predikat}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-2 whitespace-nowrap">
                                    <StatusLabel status={att.statusAfter} />
                                  </td>
                                  <td className="py-2.5 pl-2 text-xs text-ink-muted whitespace-nowrap">
                                    {formatDateId(att.completedAt)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  <section className="lg:col-span-5 rt-card-flat p-5 space-y-4">
                    <h2 className="text-base font-bold text-ink">Catatan Pendamping</h2>
                    <form onSubmit={(e) => void handleAddNote(e)} className="space-y-2.5">
                      <select
                        aria-label="Kategori catatan"
                        value={noteCategory}
                        onChange={(e) => setNoteCategory(e.target.value as CompanionNote['category'])}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-xs text-ink"
                      >
                        <option value="observasi">Observasi</option>
                        <option value="dukungan">Dukungan</option>
                        <option value="target">Target</option>
                      </select>
                      <textarea
                        rows={3}
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        maxLength={2000}
                        placeholder="Catat hal yang berjalan baik atau bagian yang perlu didampingi..."
                        aria-label="Isi catatan pendamping"
                        className="w-full px-3 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink"
                      />
                      <button type="submit" className="rt-btn-primary px-4 py-2 min-h-[44px] text-xs sm:text-sm w-full">
                        Simpan Catatan
                      </button>
                    </form>
                    {notes.length === 0 ? (
                      <p className="text-xs text-ink-muted">Belum ada catatan untuk {activeProfile.nickname}.</p>
                    ) : (
                      <ul className="divide-y divide-border/70">
                        {notes.map((n) => (
                          <li key={n.id} className="py-2.5 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs text-ink-muted">
                                <span className="font-semibold text-ink">{NOTE_CATEGORY_LABELS[n.category]}</span> ·{' '}
                                {formatDateId(n.createdAt)}
                              </p>
                              <p className="text-sm text-ink mt-0.5 break-words">{n.text}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void removeNote(n.id)}
                              aria-label="Hapus catatan"
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded hover:bg-surface-subtle text-ink-muted hover:text-[#991B1B] shrink-0"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </div>
            )}

            {/* 2. PROFILES */}
            {parentRoute === 'profiles' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold text-ink">Profil Murid</h1>
                    <p className="text-sm text-ink-muted">
                      Semua profil tersimpan lokal di perangkat ini tanpa akun daring. Gunakan nama panggilan saja.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={startNewProfileOnboarding}
                    className="rt-btn-primary px-4 py-2.5 min-h-[44px] text-sm inline-flex items-center gap-2 self-start"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Buat Profil Baru</span>
                  </button>
                </div>

                {profiles.length === 0 ? (
                  <EmptyState
                    title="Belum ada profil tersimpan"
                    description="Buat profil murid baru untuk mulai belajar."
                  />
                ) : (
                  <ul className="divide-y divide-border rt-card-flat">
                    {profiles.map((p) => {
                      const isActive = p.id === activeProfile?.id;
                      return (
                        <li key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <LearnerAvatar avatarId={p.avatarId} gender={p.gender} size={44} />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => openStudentScoreDetail(p.id, null)}
                                className="text-left cursor-pointer hover:underline focus-visible:outline-offset-2 rounded"
                              >
                                <span className="text-sm font-bold text-ink hover:text-[#5B21B6] truncate inline-block align-bottom">
                                  {p.nickname}
                                </span>
                                {isActive && <span className="text-xs font-semibold text-accent ml-1">· Aktif</span>}
                              </button>
                              <p className="text-xs text-ink-muted">
                                Kelas {p.gradeLevel ?? 1} SD · Diperbarui{' '}
                                {formatDateId(p.updatedAt)} · Ketuk nama untuk rincian nilai
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {!isActive && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditNick(p.nickname);
                                  void selectProfile(p.id);
                                }}
                                className="rt-btn-secondary px-3.5 py-2 min-h-[44px] text-xs font-semibold"
                              >
                                Jadikan Aktif
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProfileId(p.id)}
                              aria-label={`Hapus profil ${p.nickname}`}
                              className="rt-btn-secondary px-3 py-2 min-h-[44px] text-xs text-[#991B1B] inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {activeProfile && (
                  <section className="rt-card-flat p-5 space-y-5">
                    <h2 className="text-base font-bold text-ink">Ubah Profil Aktif</h2>
                    <form onSubmit={(e) => void handleSaveNickname(e)} className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={editNick}
                        onChange={(e) => setEditNick(e.target.value)}
                        maxLength={32}
                        aria-label="Nama panggilan"
                        placeholder="Nama panggilan"
                        className="flex-1 min-h-[44px] px-3.5 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink"
                      />
                      <button type="submit" className="rt-btn-primary px-4 py-2 min-h-[44px] text-sm">
                        Simpan Nama
                      </button>
                    </form>
                    {profileSavedMsg && (
                      <p role="status" className="text-xs text-success flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>{profileSavedMsg}</span>
                      </p>
                    )}

                    <div>
                      <p className="text-xs font-semibold text-ink mb-2">Kelas SD</p>
                      <div className="flex flex-wrap gap-2">
                        {([1, 2, 3, 4, 5, 6] as const).map((g) => (
                          <button
                            key={g}
                            type="button"
                            aria-pressed={(activeProfile.gradeLevel ?? 1) === g}
                            onClick={() => void updateActiveProfile({ gradeLevel: g })}
                            className={`px-3.5 py-2.5 min-h-[44px] rounded-lg border text-sm font-medium ${
                              (activeProfile.gradeLevel ?? 1) === g
                                ? 'border-[#6D28D9] bg-[#EFEAFF] text-ink font-semibold'
                                : 'border-border-strong bg-surface text-ink'
                            }`}
                          >
                            Kelas {g} SD
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-ink mb-2">Jenis Kelamin &amp; Avatar</p>
                      <div className="flex flex-wrap gap-2.5">
                        {AVATAR_OPTIONS.map((av) => {
                          const selected = (activeProfile.gender ?? activeProfile.avatarId) === av.id;
                          return (
                            <button
                              key={av.id}
                              type="button"
                              aria-label={`Pilih ${av.label}`}
                              aria-pressed={selected}
                              onClick={() => void updateActiveProfile({ gender: av.id, avatarId: av.id })}
                              className={`inline-flex items-center gap-2 px-3 py-1.5 min-h-[44px] rounded-xl border text-sm font-medium ${
                                selected
                                  ? 'border-[#6D28D9] bg-[#EFEAFF] text-ink font-semibold'
                                  : 'border-border-strong bg-surface text-ink'
                              }`}
                            >
                              <LearnerAvatar avatarId={av.id} gender={av.id} size={32} />
                              <span>{av.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-ink mb-2">Bidang Fokus Belajar</p>
                      <div className="flex flex-wrap gap-2">
                        {(['reading', 'writing', 'numeracy'] as DomainId[]).map((d) => {
                          const selected = activeProfile.selectedDomains.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => void handleToggleProfileDomain(d)}
                              className={`px-4 py-2.5 min-h-[44px] rounded-lg border text-sm font-medium ${
                                selected
                                  ? 'border-accent bg-accent-soft text-accent'
                                  : 'border-border-strong bg-surface text-ink-muted'
                              }`}
                            >
                              {DOMAIN_LABELS[d]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* 3. ASSESSMENT */}
            {parentRoute === 'assessment' && activeProfile && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold text-ink">Asesmen Awal — {activeProfile.nickname}</h1>
                    <p className="text-sm text-ink-muted">
                      Pemetaan titik awal belajar yang ringan, tanpa batas waktu, dan tidak bersifat diagnostik.
                    </p>
                  </div>
                  {!reassessing && (
                    <button
                      type="button"
                      onClick={() => {
                        setAssessSeed(createShuffleSeed('assess'));
                        setReassessing(true);
                        setAssessIdx(0);
                        setAssessResponses([]);
                        setAssessShowHint(false);
                      }}
                      className="rt-btn-primary px-4 py-2.5 min-h-[44px] text-sm self-start"
                    >
                      {activeProfile.initialAssessmentCompleted ? 'Ulangi Asesmen Awal' : 'Mulai Asesmen Awal'}
                    </button>
                  )}
                </div>

                {reassessing ? (
                  (() => {
                    const item = assessItems[assessIdx];
                    if (!item) return null;
                    const prompt = activeProfile.ageMode === 'teen' ? item.promptTeen : item.promptEarly;
                    return (
                      <section className="rt-card-flat p-5 sm:p-6 space-y-5 max-w-2xl">
                        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                          <span>
                            {DOMAIN_LABELS[item.domain]} · Level {item.level}
                          </span>
                          <span className="font-mono tabular-nums">
                            {assessIdx + 1} / {assessItems.length}
                          </span>
                        </div>
                        <ProgressIndicator value={assessIdx + 1} max={assessItems.length} showPercent={false} />
                        <h2 className="text-lg font-bold text-ink">{prompt}</h2>
                        {item.visual && <QuestionVisual spec={item.visual} />}
                        <div className="space-y-2.5">
                          {item.options.map((opt) => (
                            <AnswerOption
                              key={opt.id}
                              label={opt.label}
                              visual={opt.visual}
                              onClick={() => void handleAnswerReassess(opt.id)}
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => setAssessShowHint((s) => !s)}
                            className="text-xs font-semibold text-accent min-h-[44px]"
                          >
                            {assessShowHint ? 'Sembunyikan petunjuk' : 'Lihat petunjuk'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setReassessing(false)}
                            className="rt-btn-secondary px-4 py-2 min-h-[44px] text-xs"
                          >
                            Batalkan
                          </button>
                        </div>
                        {assessShowHint && (
                          <p className="text-sm text-ink-muted rt-subtle-panel p-3">{item.hint}</p>
                        )}
                      </section>
                    );
                  })()
                ) : activeProfile.initialAssessmentResult ? (
                  <div className="space-y-4">
                    <p className="text-xs text-ink-muted">
                      Terakhir diselesaikan: {formatDateId(activeProfile.initialAssessmentResult.completedAt)}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {activeProfile.initialAssessmentResult.domains.map((d) => {
                        const recUnit = getUnitById(d.recommendedUnitId);
                        return (
                          <div key={d.domain} className="rt-card-flat p-5 space-y-2.5">
                            <h2 className="text-base font-bold text-ink">{DOMAIN_LABELS[d.domain]}</h2>
                            <p className="text-sm font-mono tabular-nums text-ink">
                              {d.correct} / {d.total} tepat
                            </p>
                            <p className="text-xs text-ink-muted">
                              Saran mulai:{' '}
                              <strong className="text-ink">
                                {recUnit ? `${recUnit.level} · ${recUnit.title}` : d.recommendedUnitId}
                              </strong>
                            </p>
                            {d.masteredSkills.length > 0 && (
                              <p className="text-xs text-success">
                                Sudah nyaman: {d.masteredSkills.join(', ')}
                              </p>
                            )}
                            <p className="text-xs text-ink-muted">
                              Fokus pendampingan: {d.focusSkills.join(', ')}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    title="Asesmen awal belum dilakukan"
                    description="Jalankan asesmen singkat untuk menentukan titik awal membaca, menulis, dan berhitung yang sesuai."
                  />
                )}

                <p className="text-xs text-ink-muted rt-subtle-panel p-4">
                  Catatan: Asesmen ini bukan diagnosis medis, psikologis, maupun penentu kemampuan permanen anak. Pendamping tetap dapat membuka atau mengunci unit mana pun melalui menu Peta Kompetensi.
                </p>
              </div>
            )}

            {/* 4. COMPETENCY MAP */}
            {parentRoute === 'competency' && activeProfile && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-ink">Peta Kompetensi</h1>
                  <p className="text-sm text-ink-muted">
                    Seluruh {ALL_UNITS.length} unit kurikulum dari dasar hingga lanjutan. Pendamping dapat membuka akses unit tertentu secara manual.
                  </p>
                </div>

                {(['reading', 'writing', 'numeracy'] as DomainId[]).map((domain) => (
                  <section key={domain} className="rt-card-flat p-5 space-y-3">
                    <h2 className="text-base font-bold text-ink">{DOMAIN_LABELS[domain]}</h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left border-collapse">
                        <thead>
                          <tr className="border-b border-border text-xs text-ink-muted">
                            <th className="py-2 pr-3 font-medium">Level</th>
                            <th className="py-2 pr-3 font-medium">Kompetensi</th>
                            <th className="py-2 px-2 font-medium">Status</th>
                            <th className="py-2 px-2 font-medium">Sesi</th>
                            <th className="py-2 px-2 font-medium">Terbaik</th>
                            <th className="py-2 pl-2 font-medium text-right">Akses</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                          {UNITS_BY_DOMAIN[domain].map((unit) => {
                            const prog = progressMap.get(unit.id);
                            const unlocked = isUnitUnlocked(unit, progressMap, activeProfile);
                            const manualUnlock = activeProfile.unlockedUnitIds.includes(unit.id);
                            const hasPrereq = unit.prerequisites.length > 0;
                            return (
                              <tr key={unit.id}>
                                <td className="py-2.5 pr-3 font-mono font-semibold text-ink whitespace-nowrap">
                                  {unit.level}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <p className="font-medium text-ink">{unit.title}</p>
                                  <p className="text-xs text-ink-muted">{unit.objective}</p>
                                </td>
                                <td className="py-2.5 px-2 whitespace-nowrap">
                                  <StatusLabel status={prog?.status ?? 'not_started'} />
                                </td>
                                <td className="py-2.5 px-2 font-mono tabular-nums text-ink">
                                  {prog?.sessionsCompleted ?? 0}
                                </td>
                                <td className="py-2.5 px-2 font-mono tabular-nums text-ink">
                                  {prog && prog.sessionsCompleted > 0 ? `${prog.bestAccuracy}%` : '—'}
                                </td>
                                <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                                  {!hasPrereq ? (
                                    <span className="text-xs text-ink-muted">Dasar (terbuka)</span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => void toggleUnitUnlock(unit.id)}
                                      className="rt-btn-secondary px-3 py-1.5 min-h-[38px] text-xs inline-flex items-center gap-1"
                                    >
                                      {unlocked ? (
                                        <>
                                          <Unlock className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                                          <span>{manualUnlock ? 'Kunci Manual' : 'Terbuka'}</span>
                                        </>
                                      ) : (
                                        <>
                                          <Lock className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                                          <span>Buka Akses</span>
                                        </>
                                      )}
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))}
              </div>
            )}

            {/* 5. REPORT */}
            {parentRoute === 'report' && activeProfile && (
              <div className="space-y-6">
                <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="max-w-xl">
                    <h1 className="text-2xl font-bold text-ink">Laporan Perkembangan Belajar</h1>
                    <p className="text-sm text-ink-muted">
                      Rekap lokal {RETENTION_DAYS} hari sesuai Kurikulum Merdeka &amp; KKTP PPA Revisi 2024.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={excelBusy !== null}
                      onClick={handleDownloadLiveExcel}
                      className="rt-btn-primary px-4 py-2.5 min-h-[44px] text-sm inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Unduh Excel (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="rt-btn-secondary px-4 py-2.5 min-h-[44px] text-sm inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Cetak Laporan</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadReportTxt}
                      className="px-3 py-2.5 min-h-[44px] rounded-lg border border-border text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-subtle inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Unduh .TXT</span>
                    </button>
                  </div>
                </div>

                {reportFeedback && (
                  reportFeedback.type === 'err' ? (
                    <ErrorState message={reportFeedback.text} />
                  ) : (
                    <div role="status" className="rt-card-flat px-4 py-3 flex items-center gap-2 text-sm text-success no-print">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{reportFeedback.text}</span>
                    </div>
                  )
                )}

                <ReportArchivePanel
                  profileNickname={activeProfile.nickname}
                  archives={reportArchives}
                  profileCount={profiles.length}
                  busyAction={excelBusy}
                  onDownloadLive={handleDownloadLiveExcel}
                  onSaveSnapshot={() => void handleSaveSnapshot()}
                  onDownloadAll={() => void handleDownloadAllExcel()}
                  onDownloadArchive={handleDownloadSavedArchive}
                  onDeleteArchive={(id) => void handleDeleteSavedArchive(id)}
                />

                <article className="rt-card-flat p-6 sm:p-8 space-y-6">
                  <header className="border-b border-border pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-accent-text">Calistung · Laporan Belajar</p>
                      <h2 className="text-xl font-bold text-ink mt-1">{activeProfile.nickname}</h2>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Kelas {activeGrade} SD · {faseInfo.label} ({faseInfo.gradeRange}) · Dicetak{' '}
                        {formatDateId(nowIso)}
                      </p>
                    </div>
                    <p className="text-xs text-ink-muted">Identitas minimal (tanpa nama lengkap/NISN)</p>
                  </header>

                  <div className="space-y-2.5">
                    <h3 className="text-sm font-bold text-ink">
                      Fase &amp; Capaian per Bidang (CP BSKAP 032/2024 &amp; KKTP PPA Revisi 2024)
                    </h3>
                    <div className="overflow-x-auto border border-border rounded-lg">
                      <table className="w-full text-xs sm:text-sm text-left border-collapse">
                        <thead>
                          <tr className="bg-surface-subtle border-b border-border text-xs text-ink-muted">
                            <th className="py-2.5 px-3 font-semibold">Bidang &amp; Elemen CP</th>
                            <th className="py-2.5 px-2.5 font-semibold whitespace-nowrap">Unit</th>
                            <th className="py-2.5 px-2.5 font-semibold whitespace-nowrap">Akurasi &amp; KKTP</th>
                            <th className="py-2.5 px-3 font-semibold">Deskripsi Capaian</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                          {stats.byDomain.map((d) => {
                            const cp = DOMAIN_SUBJECT_CP[d.domain];
                            const kktp = d.avgAccuracy !== null ? evaluateKktp(d.avgAccuracy) : null;
                            const narrative = buildDomainAchievementNarrative({
                              domain: d.domain,
                              mastered: d.mastered,
                              inProgress: d.inProgress,
                              total: d.total,
                              avgAccuracy: d.avgAccuracy,
                            });
                            return (
                              <tr key={d.domain} className="align-top">
                                <td className="py-3 px-3 min-w-[180px]">
                                  <p className="font-semibold text-ink">{DOMAIN_LABELS[d.domain]}</p>
                                  <p className="text-xs text-ink-muted mt-0.5">
                                    {cp.mapel} — {cp.elemen}
                                  </p>
                                </td>
                                <td className="py-3 px-2.5 font-mono tabular-nums text-ink whitespace-nowrap">
                                  {d.mastered}/{d.total}
                                  {d.inProgress > 0 && (
                                    <span className="block text-[11px] font-sans text-ink-muted">
                                      {d.inProgress} dilatih
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-2.5 whitespace-nowrap">
                                  <span className="font-mono tabular-nums font-semibold text-ink">
                                    {d.avgAccuracy !== null ? `${d.avgAccuracy}%` : '—'}
                                  </span>
                                  <span className="block text-xs text-ink-muted">
                                    {kktp ? `${kktp.predikat} (${kktp.rubrik})` : 'Belum dinilai'}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-ink-muted leading-relaxed min-w-[240px]">
                                  {narrative}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="text-sm font-bold text-ink mb-2">Kompetensi Sudah Dikuasai</h3>
                      {ALL_UNITS.filter((u) => progressMap.get(u.id)?.status === 'mastered').length === 0 ? (
                        <p className="text-xs text-ink-muted">Belum ada unit yang mencapai status dikuasai.</p>
                      ) : (
                        <ul className="space-y-1.5 text-sm text-ink list-disc pl-5">
                          {ALL_UNITS.filter((u) => progressMap.get(u.id)?.status === 'mastered').map((u) => (
                            <li key={u.id}>
                              {u.level} — {u.title}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-ink mb-2">Kompetensi Sedang Dipelajari</h3>
                      {ALL_UNITS.filter((u) => {
                        const s = progressMap.get(u.id)?.status;
                        return s && s !== 'not_started' && s !== 'mastered';
                      }).length === 0 ? (
                        <p className="text-xs text-ink-muted">Belum ada unit yang sedang berlangsung.</p>
                      ) : (
                        <ul className="space-y-1.5 text-sm text-ink list-disc pl-5">
                          {ALL_UNITS.filter((u) => {
                            const s = progressMap.get(u.id)?.status;
                            return s && s !== 'not_started' && s !== 'mastered';
                          }).map((u) => {
                            const p = progressMap.get(u.id);
                            return (
                              <li key={u.id}>
                                {u.level} — {u.title} ({STATUS_LABELS[p?.status ?? 'in_progress']},{' '}
                                {p?.lastAccuracy ?? 0}%)
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>

                  {recommendation && (
                    <div className="rt-subtle-panel p-4">
                      <h3 className="text-sm font-bold text-ink">Rekomendasi Langkah Berikutnya</h3>
                      <p className="text-sm text-ink mt-1">
                        {recommendation.unit.level} — {recommendation.unit.title}
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5">{recommendation.reason}</p>
                    </div>
                  )}

                  {notes.length > 0 && (
                    <div>
                      <h3 className="text-sm font-bold text-ink mb-2">Catatan Pendamping</h3>
                      <ul className="space-y-2 text-sm text-ink">
                        {notes.map((n) => (
                          <li key={n.id} className="border-b border-border/70 pb-2 last:border-0">
                            <span className="text-xs font-semibold text-ink-muted">
                              {NOTE_CATEGORY_LABELS[n.category]} · {formatDateId(n.createdAt)}
                            </span>
                            <p className="mt-0.5">{n.text}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <footer className="border-t border-border pt-3 text-xs text-ink-muted leading-relaxed">
                    <strong>Catatan Non-Diagnostik:</strong> Laporan ini merangkum latihan mandiri pada Calistung sebagai panduan pendampingan belajar, bukan diagnosis medis atau psikologis. Acuan: {NATIONAL_STANDARD_REFS.kurikulum}; {NATIONAL_STANDARD_REFS.cp}; {NATIONAL_STANDARD_REFS.penilaian}; serta {NATIONAL_STANDARD_REFS.privasi}.
                  </footer>
                </article>
              </div>
            )}

            {/* 6. RECOMMENDATIONS */}
            {parentRoute === 'recommendations' && activeProfile && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-ink">Rekomendasi Belajar</h1>
                  <p className="text-sm text-ink-muted">
                    Disusun otomatis secara lokal dari asesmen awal, status penguasaan, dan jadwal pengulangan berjarak (1, 3, 7, 14 hari).
                  </p>
                </div>

                {recommendation && (
                  <section className="rt-card-flat p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-accent">{recommendation.reason}</p>
                      <h2 className="text-lg font-bold text-ink mt-1">
                        {recommendation.unit.level} · {recommendation.unit.title}
                      </h2>
                      <p className="text-sm text-ink-muted mt-1">{recommendation.unit.objective}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startLesson(recommendation.unit.id)}
                      className="rt-btn-primary px-5 py-2.5 min-h-[44px] text-sm shrink-0"
                    >
                      Mulai Latihan Ini
                    </button>
                  </section>
                )}

                <section className="rt-card-flat p-5 space-y-3">
                  <h2 className="text-base font-bold text-ink">Jadwal Pengulangan Berjarak ({dueReviews.length})</h2>
                  {dueReviews.length === 0 ? (
                    <p className="text-sm text-ink-muted">
                      Belum ada unit yang jatuh tempo untuk diulang hari ini.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {dueReviews.map(({ unit, progress: p, stageLabel }) => (
                        <li key={unit.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-ink">
                              {unit.level} · {unit.title}
                            </p>
                            <p className="text-xs text-ink-muted">
                              {stageLabel} · Akurasi terakhir {p.lastAccuracy}%
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => startLesson(unit.id)}
                            className="rt-btn-secondary px-3.5 py-2 min-h-[44px] text-xs font-semibold shrink-0"
                          >
                            Latih Ulang
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rt-card-flat p-5 space-y-2.5">
                  <h2 className="text-base font-bold text-ink">Panduan Pendampingan Praktis</h2>
                  <ul className="space-y-2 text-sm text-ink-muted list-disc pl-5">
                    <li>Jaga durasi sesi tetap singkat (5–10 menit) dan akhiri saat murid masih merasa nyaman.</li>
                    <li>
                      {activeProfile.ageMode === 'teen'
                        ? 'Untuk murid remaja, hargai privasi dan kaitkan latihan dengan kebutuhan nyata seperti membaca jadwal, pesan, atau menghitung kembalian.'
                        : 'Untuk usia dini, dampingi dengan membacakan instruksi dan mengajak menunjuk gambar atau benda nyata di sekitar rumah.'}
                    </li>
                    <li>Saat murid salah menjawab, biarkan sistem menampilkan petunjuk bertahap sebelum membantu secara langsung.</li>
                    <li>Puji usaha dan strategi ("Kamu sudah teliti membaca petunjuk"), bukan label kepintaran.</li>
                  </ul>
                </section>
              </div>
            )}

            {/* 8. SETTINGS */}
            {parentRoute === 'settings' && activeProfile && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-ink">Pengaturan Pendamping</h1>
                  <p className="text-sm text-ink-muted">
                    Atur ambang penguasaan, kenyamanan tampilan murid, pemasangan aplikasi, dan baca ringkasan privasi.
                  </p>
                </div>

                <section className="rt-card-flat p-5 space-y-5">
                  <div>
                    <h2 className="text-base font-bold text-ink">Aturan Penguasaan Materi (Mastery)</h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Bawaan <strong>80% akurasi × 1 sesi</strong>. Sesuaikan dengan ritme belajar murid.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="mastery-acc" className="block text-sm font-semibold text-ink mb-1">
                        Akurasi minimum ({activeProfile.masteryConfig.minAccuracyPercent}%)
                      </label>
                      <input
                        id="mastery-acc"
                        type="range"
                        min={50}
                        max={100}
                        step={5}
                        value={activeProfile.masteryConfig.minAccuracyPercent}
                        onChange={(e) =>
                          void updateMasteryConfig({ minAccuracyPercent: Number(e.target.value) })
                        }
                        className="w-full accent-[var(--rt-accent)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="mastery-sess" className="block text-sm font-semibold text-ink mb-1">
                        Jumlah sesi konsisten ({activeProfile.masteryConfig.minConsistentSessions} sesi)
                      </label>
                      <input
                        id="mastery-sess"
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={activeProfile.masteryConfig.minConsistentSessions}
                        onChange={(e) =>
                          void updateMasteryConfig({ minConsistentSessions: Number(e.target.value) })
                        }
                        className="w-full accent-[var(--rt-accent)]"
                      />
                    </div>
                  </div>

                  <SettingToggleRow
                    label="Buka semua unit tanpa prasyarat"
                    description="Mengizinkan murid atau pendamping memilih unit mana saja secara bebas."
                    checked={activeProfile.masteryConfig.unlockByEducatorOverride}
                    onToggle={() =>
                      void updateMasteryConfig({
                        unlockByEducatorOverride: !activeProfile.masteryConfig.unlockByEducatorOverride,
                      })
                    }
                  />
                </section>

                <section className="rt-card-flat p-5 divide-y divide-border/70">
                  <h2 className="text-base font-bold text-ink pb-3">Aksesibilitas — {activeProfile.nickname}</h2>
                  <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">Ukuran teks</p>
                      <p className="text-xs text-ink-muted">Memperbesar seluruh tulisan secara proporsional.</p>
                    </div>
                    <div className="flex gap-2">
                      {(
                        [
                          ['normal', 'Normal'],
                          ['large', 'Besar'],
                          ['xlarge', 'Sangat Besar'],
                        ] as [TextSize, string][]
                      ).map(([sz, label]) => (
                        <button
                          key={sz}
                          type="button"
                          aria-pressed={activeProfile.settings.textSize === sz}
                          onClick={() => void updateSettings({ textSize: sz })}
                          className={`px-3.5 py-2 min-h-[44px] rounded-lg border text-xs sm:text-sm font-medium ${
                            activeProfile.settings.textSize === sz
                              ? 'border-accent bg-accent-soft text-accent'
                              : 'border-border-strong bg-surface text-ink'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <SettingToggleRow
                    label="Kontras tinggi"
                    description="Menajamkan teks dan batas elemen."
                    checked={activeProfile.settings.contrast === 'high'}
                    onToggle={() =>
                      void updateSettings({
                        contrast: activeProfile.settings.contrast === 'high' ? 'normal' : 'high',
                      })
                    }
                  />
                  <SettingToggleRow
                    label="Bacakan instruksi otomatis"
                    description="Membacakan teks soal saat membuka langkah baru."
                    checked={activeProfile.settings.autoReadInstructions}
                    onToggle={() =>
                      void updateSettings({
                        autoReadInstructions: !activeProfile.settings.autoReadInstructions,
                      })
                    }
                  />
                  <SettingToggleRow
                    label="Suara alam & burung"
                    description="Angin pagi lembut dan kicau burung relaks selama belajar, mengecil otomatis saat instruksi dibacakan."
                    checked={activeProfile.settings.ambientEnabled !== false}
                    onToggle={() => {
                      const next = activeProfile.settings.ambientEnabled === false;
                      setAmbientPreferences({
                        soundEnabled: activeProfile.settings.soundEnabled,
                        ambientEnabled: next,
                      });
                      playUiSound(next ? 'toggle_on' : 'toggle_off');
                      void updateSettings({ ambientEnabled: next });
                    }}
                  />
                  <SettingToggleRow
                    label="Kurangi animasi"
                    description="Mematikan efek gerak transisi."
                    checked={activeProfile.settings.reducedMotion}
                    onToggle={() =>
                      void updateSettings({ reducedMotion: !activeProfile.settings.reducedMotion })
                    }
                  />
                  <SettingToggleRow
                    label="Mode tampilan sederhana"
                    description="Fokus pada informasi inti dengan jarak baris lega."
                    checked={activeProfile.settings.simpleMode}
                    onToggle={() =>
                      void updateSettings({ simpleMode: !activeProfile.settings.simpleMode })
                    }
                  />
                </section>

                <section className="rt-card-flat p-5 space-y-3">
                  <h2 className="text-base font-bold text-ink">Pasang sebagai Aplikasi (PWA)</h2>
                  <InstallPWAButton variant="card" />
                </section>

                <section className="rt-card-flat p-5 space-y-2.5 text-sm text-ink-muted">
                  <h2 className="text-base font-bold text-ink">Privasi &amp; Perlindungan Data Anak</h2>
                  <p>
                    Calistung dirancang dengan prinsip minimisasi data dan penyimpanan lokal (local-first) yang sejalan dengan semangat <strong>UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)</strong>, <strong>PP No. 17 Tahun 2025</strong> tentang Tata Kelola Penyelenggaraan Sistem Elektronik dalam Pelindungan Anak, serta <strong>Permenkomdigi No. 9 Tahun 2026</strong>.
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
                    <li>Tidak ada iklan, pelacakan lintas situs, profil perilaku komersial, atau sinkronisasi awan otomatis.</li>
                    <li>Profil, jawaban, catatan, dan progres murid disimpan hanya di IndexedDB browser perangkat ini.</li>
                    <li>Arsip laporan Excel (.xlsx) dan riwayat sesi rinci disimpan otomatis selama {RETENTION_DAYS} hari lalu dibersihkan; progres level dan bintang tetap tersimpan.</li>
                    <li>Fitur Studio Guru online (opsional) hanya berada di Area Pendamping dan tidak pernah mengirim data profil atau jawaban murid.</li>
                    <li>Suara karakter Indonesia alami (opsional saat online) hanya menerima teks materi kurikulum/umum dengan filter PII; sapaan pribadi dan jawaban anak tidak pernah dikirim. Saat offline, suara perangkat gratis digunakan otomatis.</li>
                    <li>Gerbang pendamping lokal (soal perkalian) hanya pembatas penggunaan harian, bukan perlindungan kriptografis.</li>
                  </ul>
                </section>
              </div>
            )}

            {/* 9. BACKUP & DELETE */}
            {parentRoute === 'backup' && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-ink">Cadangan &amp; Hapus Data</h1>
                  <p className="text-sm text-ink-muted">
                    Ekspor cadangan profil dalam format JSON untuk dipindahkan ke perangkat lain, atau hapus data lokal kapan saja.
                  </p>
                </div>

                {backupMsg && (
                  backupMsg.type === 'err' ? (
                    <ErrorState message={backupMsg.text} />
                  ) : (
                    <div role="status" className="rt-card-flat p-4 flex items-center gap-2.5 text-sm text-success">
                      <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>{backupMsg.text}</span>
                    </div>
                  )
                )}

                <section className="rt-card-flat p-5 space-y-4">
                  <h2 className="text-base font-bold text-ink">Ekspor &amp; Impor Cadangan (Per Profil)</h2>
                  <p className="text-xs sm:text-sm text-ink-muted">
                    Karena data disimpan hanya di browser perangkat ini, membersihkan cache/data situs atau mengganti perangkat dapat menghapus progres. Simpan cadangan secara berkala di tempat aman.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={!activeProfile}
                      onClick={() => void handleExportActive()}
                      className="rt-btn-primary px-4 py-2.5 min-h-[44px] text-sm inline-flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {activeProfile ? `Ekspor "${activeProfile.nickname}" (.JSON)` : 'Ekspor (.JSON)'}
                      </span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={(e) => void handleImportFile(e)}
                      className="sr-only"
                      id="backup-import-input"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rt-btn-secondary px-4 py-2.5 min-h-[44px] text-sm inline-flex items-center gap-2"
                    >
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      <span>Impor Cadangan (.JSON)</span>
                    </button>
                  </div>
                </section>

                <section className="rt-card-flat p-5 space-y-4 border-[#991B1B]/30">
                  <h2 className="text-base font-bold text-[#991B1B]">Penghapusan Data</h2>
                  <div className="flex flex-wrap gap-3">
                    {activeProfile && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProfileId(activeProfile.id)}
                        className="rt-btn-secondary px-4 py-2.5 min-h-[44px] text-sm text-[#991B1B] inline-flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Hapus Profil &ldquo;{activeProfile.nickname}&rdquo;</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmWipeOpen(true)}
                      className="px-4 py-2.5 min-h-[44px] rounded-lg bg-[#991B1B] text-white text-sm font-semibold hover:bg-[#7F1D1D] inline-flex items-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Hapus Semua Data Lokal</span>
                    </button>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
        </div>
      </main>

      <ConfirmationDialog
        open={confirmDeleteProfileId !== null}
        title="Hapus profil murid ini?"
        message="Seluruh progres, riwayat latihan, jawaban, dan catatan pendamping untuk profil ini akan dihapus permanen dari perangkat."
        confirmLabel="Ya, Hapus Profil"
        destructive
        onCancel={() => setConfirmDeleteProfileId(null)}
        onConfirm={() => {
          if (confirmDeleteProfileId) {
            void removeProfile(confirmDeleteProfileId);
          }
          setConfirmDeleteProfileId(null);
        }}
      />

      <ConfirmationDialog
        open={confirmWipeOpen}
        title="Hapus semua data lokal?"
        message="Semua profil murid, progres belajar, catatan pendamping, dan draf modul ajar di browser ini akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Ya, Hapus Semua"
        destructive
        onCancel={() => setConfirmWipeOpen(false)}
        onConfirm={() => {
          void wipeAllData();
          setConfirmWipeOpen(false);
        }}
      />

      <ConfirmationDialog
        open={confirmDeleteLb !== null}
        title={`Hapus ${confirmDeleteLb?.nickname ?? 'murid'} dari peringkat?`}
        message="Catatan peringkat murid ini akan dihapus dari papan peringkat. Profil dan riwayat belajarnya tetap aman tersimpan."
        confirmLabel="Hapus dari Peringkat"
        destructive
        onCancel={() => setConfirmDeleteLb(null)}
        onConfirm={() => {
          if (confirmDeleteLb) {
            void removeLeaderboardEntry(confirmDeleteLb.profileId);
            if (
              detailBundle.profile?.id === confirmDeleteLb.profileId ||
              detailBundle.remoteEntry?.profileId === confirmDeleteLb.profileId
            ) {
              setDetailModalOpen(false);
            }
          }
          setConfirmDeleteLb(null);
        }}
      />

      <ConfirmationDialog
        open={confirmResetLbOpen}
        title="Reset semua peringkat?"
        message="Seluruh entri pada papan peringkat akan dikosongkan. Data profil dan progres belajar murid tetap aman tersimpan."
        confirmLabel="Reset Peringkat"
        destructive
        onCancel={() => setConfirmResetLbOpen(false)}
        onConfirm={() => {
          setConfirmResetLbOpen(false);
          void clearAllLeaderboard();
        }}
      />

      <StudentScoreDetailModal
        open={detailModalOpen}
        loading={detailLoading}
        profile={detailBundle.profile}
        remoteEntry={detailBundle.remoteEntry}
        progress={detailBundle.progress}
        attempts={detailBundle.attempts}
        rank={detailRank}
        isActiveProfile={detailBundle.profile?.id === activeProfile?.id}
        onClose={() => setDetailModalOpen(false)}
        onActivateProfile={(pid) => {
          const found = profiles.find((p) => p.id === pid);
          if (found) setEditNick(found.nickname);
          void selectProfile(pid);
        }}
        onRequestDeleteLeaderboard={(profileId, nickname) =>
          setConfirmDeleteLb({ profileId, nickname })
        }
      />
    </div>
  );
};
