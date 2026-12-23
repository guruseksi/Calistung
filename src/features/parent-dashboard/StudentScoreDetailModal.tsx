import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, Star, Trash2, Trophy, X } from 'lucide-react';
import {
  DOMAIN_LABELS,
  GRADE_LABELS,
  STATUS_LABELS,
  type ActivityAttempt,
  type DomainId,
  type LeaderboardEntry,
  type LearnerProfile,
  type UnitProgress,
} from '../../models/types';
import { ALL_UNITS } from '../../content/index';
import { buildStudentAchievementReport, type StudentAchievementReport } from '../leaderboard/leaderboard';
import { evaluateKktp, getFaseForGrade, type KktpTierId } from '../reporting/nationalStandards';
import { LearnerAvatar } from '../../components/Avatars';
import { ProgressIndicator, StatusLabel } from '../../components/CommonUI';

const KKTP_STYLES: Record<KktpTierId, string> = {
  sangat_baik: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
  baik: 'bg-[#EDE9FE] text-[#4C1D95] border-[#C4B5FD]',
  cukup: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  perlu_bimbingan: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
};

export interface StudentScoreDetailModalProps {
  open: boolean;
  loading?: boolean;
  profile: LearnerProfile | null;
  remoteEntry?: LeaderboardEntry | null;
  progress: UnitProgress[];
  attempts: ActivityAttempt[];
  rank?: number | null;
  isActiveProfile?: boolean;
  onClose: () => void;
  onActivateProfile?: (profileId: string) => void;
  onRequestDeleteLeaderboard?: (profileId: string, nickname: string) => void;
}

/**
 * Neat, scannable per-student score breakdown and concise KKTP achievement
 * indicators displayed inside the Parent Area when clicking a student's name.
 */
export const StudentScoreDetailModal: React.FC<StudentScoreDetailModalProps> = ({
  open,
  loading = false,
  profile,
  remoteEntry = null,
  progress,
  attempts,
  rank,
  isActiveProfile = false,
  onClose,
  onActivateProfile,
  onRequestDeleteLeaderboard,
}) => {
  const [unitFilter, setUnitFilter] = useState<'all' | DomainId>('all');

  const isRemoteOnly = !profile && Boolean(remoteEntry);

  const report = useMemo<StudentAchievementReport | null>(() => {
    if (profile) {
      return buildStudentAchievementReport(profile, progress, attempts, ALL_UNITS);
    }
    if (!remoteEntry) return null;
    const fase = getFaseForGrade(remoteEntry.gradeLevel);
    const domainTotals: Record<DomainId, number> = {
      reading: ALL_UNITS.filter((u) => u.domain === 'reading').length,
      writing: ALL_UNITS.filter((u) => u.domain === 'writing').length,
      numeracy: ALL_UNITS.filter((u) => u.domain === 'numeracy').length,
    };
    const buildDomain = (domain: DomainId, mastered: number, avg: number | null) => {
      const total = domainTotals[domain];
      const kktp = avg !== null ? evaluateKktp(avg) : null;
      return {
        domain,
        mastered,
        inProgress: 0,
        notStarted: Math.max(0, total - mastered),
        total,
        avgAccuracy: avg,
        progressPercent: total > 0 ? Math.round((mastered / total) * 100) : 0,
        kktp,
        summaryText:
          mastered === 0 && avg === null
            ? 'Belum ada sesi tercatat pada bidang ini.'
            : `${mastered} dari ${total} level dikuasai${avg !== null ? ` · rata-rata ${avg}%` : ''}.`,
      };
    };
    const avgAccuracy =
      remoteEntry.sessionsCompleted > 0 || remoteEntry.masteredCount > 0
        ? remoteEntry.avgAccuracy
        : null;
    return {
      profile: {
        id: remoteEntry.profileId,
        nickname: remoteEntry.nickname,
        ageMode: remoteEntry.gradeLevel <= 3 ? 'early' : 'teen',
        gradeLevel: remoteEntry.gradeLevel,
        gender: remoteEntry.gender,
        avatarId: remoteEntry.avatarId,
        selectedDomains: ['reading', 'writing', 'numeracy'],
        settings: {} as LearnerProfile['settings'],
        masteryConfig: {} as LearnerProfile['masteryConfig'],
        initialAssessmentCompleted: false,
        unlockedUnitIds: [],
        companionConsentAccepted: true,
        createdAt: remoteEntry.updatedAt,
        updatedAt: remoteEntry.updatedAt,
        totalMinutesActive: remoteEntry.totalMinutesActive,
      },
      fase,
      points: remoteEntry.points,
      level: remoteEntry.level,
      totalStars: remoteEntry.totalStars,
      masteredCount: remoteEntry.masteredCount,
      totalUnits: remoteEntry.totalUnits || ALL_UNITS.length,
      overallProgressPercent:
        (remoteEntry.totalUnits || ALL_UNITS.length) > 0
          ? Math.round((remoteEntry.masteredCount / (remoteEntry.totalUnits || ALL_UNITS.length)) * 100)
          : 0,
      sessionsCompleted: remoteEntry.sessionsCompleted,
      totalMinutesActive: remoteEntry.totalMinutesActive,
      avgAccuracy,
      overallKktp: avgAccuracy !== null ? evaluateKktp(avgAccuracy) : null,
      domains: [
        buildDomain('reading', remoteEntry.readingMastered, remoteEntry.readingAvg),
        buildDomain('writing', remoteEntry.writingMastered, remoteEntry.writingAvg),
        buildDomain('numeracy', remoteEntry.numeracyMastered, remoteEntry.numeracyAvg),
      ],
      unitRows: [],
    };
  }, [profile, remoteEntry, progress, attempts]);

  const subject = profile ?? report?.profile ?? null;

  const visibleUnits = useMemo(() => {
    if (!report) return [];
    if (unitFilter === 'all') return report.unitRows;
    return report.unitRows.filter((u) => u.domain === unitFilter);
  }, [report, unitFilter]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F1B3D]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={subject ? `Rincian nilai ${subject.nickname}` : 'Rincian nilai murid'}
      data-testid="student-detail-modal"
    >
      <button
        type="button"
        aria-label="Tutup latar rincian nilai"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <div className="relative z-10 w-full sm:max-w-[760px] max-h-[90dvh] bg-surface rounded-t-3xl sm:rounded-3xl border border-border shadow-2xl flex flex-col overflow-hidden rt-fade-in">
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-r from-[#0F1B3D] via-[#312E81] to-[#5B21B6] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {subject && (
              <LearnerAvatar avatarId={subject.avatarId} gender={subject.gender} size={48} />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-lg sm:text-xl leading-tight truncate !text-white">
                  {subject?.nickname ?? 'Memuat data...'}
                </h2>
                {rank != null && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FDE047] text-[#0F1B3D] text-xs font-extrabold tabular-nums">
                    <Trophy className="w-3 h-3" aria-hidden="true" />
                    <span>Peringkat #{rank}</span>
                  </span>
                )}
              </div>
              {subject && report && (
                <p className="text-xs sm:text-sm text-[#E4DCFF] mt-0.5">
                  {GRADE_LABELS[subject.gradeLevel ?? 1]} · {report.fase.label} ({report.fase.gradeRange})
                  {isRemoteOnly ? ' · Tersinkron dari perangkat lain' : ''}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rincian nilai"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {loading || !report || !subject ? (
            <div className="py-12 text-center text-sm text-ink-muted">
              Memuat rincian nilai dan ketercapaian belajar...
            </div>
          ) : (
            <>
              {/* Overall KPI strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-border bg-canvas p-3.5">
                  <p className="text-xs text-ink-muted font-medium">Rata-rata Nilai</p>
                  <p className="text-2xl font-display font-extrabold text-ink tabular-nums mt-0.5">
                    {report.avgAccuracy !== null ? `${report.avgAccuracy}%` : '—'}
                  </p>
                  {report.overallKktp ? (
                    <span
                      className={`mt-1 inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                        KKTP_STYLES[report.overallKktp.id]
                      }`}
                    >
                      {report.overallKktp.predikat}
                    </span>
                  ) : (
                    <span className="mt-1 inline-block text-[11px] text-ink-muted">
                      Belum ada sesi
                    </span>
                  )}
                </div>

                <div className="rounded-2xl border border-border bg-canvas p-3.5">
                  <p className="text-xs text-ink-muted font-medium">Level Dikuasai</p>
                  <p className="text-2xl font-display font-extrabold text-ink tabular-nums mt-0.5">
                    {report.masteredCount}/{report.totalUnits}
                  </p>
                  <p className="text-[11px] text-ink-muted mt-1 tabular-nums">
                    {report.overallProgressPercent}% tuntas
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-canvas p-3.5">
                  <p className="text-xs text-ink-muted font-medium">Poin &amp; Bintang</p>
                  <p className="text-2xl font-display font-extrabold text-[#5B21B6] tabular-nums mt-0.5">
                    {report.points}
                  </p>
                  <p className="text-[11px] text-ink-muted mt-1 inline-flex items-center gap-1 tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-[#FBBF24] text-[#D97706]" aria-hidden="true" />
                    <span>{report.totalStars} bintang · Lv {report.level}</span>
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-canvas p-3.5">
                  <p className="text-xs text-ink-muted font-medium">Aktivitas</p>
                  <p className="text-2xl font-display font-extrabold text-ink tabular-nums mt-0.5">
                    {report.sessionsCompleted}
                  </p>
                  <p className="text-[11px] text-ink-muted mt-1 inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>sesi · {report.totalMinutesActive} mnt</span>
                  </p>
                </div>
              </div>

              {/* Indikator Ketercapaian Belajar per Bidang */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-extrabold text-base text-ink inline-flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#6D28D9]" aria-hidden="true" />
                    <span>Indikator Ketercapaian Belajar</span>
                  </h3>
                  <span className="text-[11px] text-ink-muted">Standar KKTP</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {report.domains.map((d) => (
                    <div
                      key={d.domain}
                      className="rounded-2xl border border-border bg-surface p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-extrabold text-sm text-ink">
                          {DOMAIN_LABELS[d.domain]}
                        </span>
                        {d.kktp ? (
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold whitespace-nowrap ${
                              KKTP_STYLES[d.kktp.id]
                            }`}
                          >
                            {d.kktp.predikat}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-ink-muted">Belum</span>
                        )}
                      </div>

                      <ProgressIndicator
                        value={d.mastered}
                        max={d.total}
                        tone={d.domain}
                        size="sm"
                        showPercent={false}
                      />

                      <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
                        <span>{d.mastered}/{d.total} dikuasai</span>
                        <span className="font-bold text-ink">
                          {d.avgAccuracy !== null ? `Nilai ${d.avgAccuracy}%` : '—'}
                        </span>
                      </div>

                      <p className="text-xs text-ink-muted leading-snug">{d.summaryText}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Rincian Nilai per Unit */}
              {isRemoteOnly ? (
                <div className="rounded-2xl border border-border bg-canvas px-4 py-3 text-xs text-ink-muted">
                  Rincian nilai per level hanya tersimpan lokal di perangkat tempat murid ini bermain. Ringkasan poin, bintang, level dikuasai, dan nilai rata-rata per bidang di atas disinkronkan langsung secara bersama.
                </div>
              ) : (
              <section className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display font-extrabold text-base text-ink">
                    Rincian Nilai per Level
                  </h3>
                  <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter rincian bidang">
                    {(['all', 'reading', 'writing', 'numeracy'] as const).map((f) => {
                      const active = unitFilter === f;
                      return (
                        <button
                          key={f}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setUnitFilter(f)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0F1B3D] text-white border-[#0F1B3D]'
                              : 'bg-surface text-ink-muted border-border hover:text-ink'
                          }`}
                        >
                          {f === 'all' ? 'Semua' : DOMAIN_LABELS[f]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-border overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left border-collapse">
                      <thead>
                        <tr className="bg-canvas border-b border-border text-xs text-ink-muted">
                          <th className="py-2.5 px-3 font-semibold">Level &amp; Materi</th>
                          <th className="py-2.5 px-2 font-semibold">Status</th>
                          <th className="py-2.5 px-2 font-semibold text-right">Terbaik</th>
                          <th className="py-2.5 px-2 font-semibold text-right">Terakhir</th>
                          <th className="py-2.5 px-3 font-semibold">Ketercapaian</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {visibleUnits.map((u) => (
                          <tr key={u.unitId} className="hover:bg-canvas/60">
                            <td className="py-2.5 px-3">
                              <p className="font-semibold text-ink leading-snug">
                                <span className="text-xs font-mono text-[#5B21B6] mr-1.5">
                                  Lv {u.levelNumber}
                                </span>
                                {u.title}
                              </p>
                              <p className="text-[11px] text-ink-muted">
                                {DOMAIN_LABELS[u.domain]}
                                {u.sessionsCompleted > 0 ? ` · ${u.sessionsCompleted} sesi` : ''}
                              </p>
                            </td>
                            <td className="py-2.5 px-2 whitespace-nowrap">
                              <StatusLabel status={u.status} />
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-semibold text-ink tabular-nums whitespace-nowrap">
                              {u.sessionsCompleted > 0 ? `${u.bestAccuracy}%` : '—'}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-ink-muted tabular-nums whitespace-nowrap">
                              {u.sessionsCompleted > 0 ? `${u.lastAccuracy}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {u.kktp ? (
                                <span
                                  className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                                    KKTP_STYLES[u.kktp.id]
                                  }`}
                                >
                                  {u.kktp.predikat}
                                </span>
                              ) : (
                                <span className="text-xs text-ink-muted">{STATUS_LABELS[u.status]}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
              )}
            </>
          )}
        </div>

        {/* Action footer */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 bg-canvas border-t border-border flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {subject && !isRemoteOnly && !isActiveProfile && onActivateProfile && (
              <button
                type="button"
                onClick={() => {
                  onActivateProfile(subject.id);
                  onClose();
                }}
                className="rt-btn-primary px-4 py-2 min-h-[42px] text-xs sm:text-sm inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Jadikan Profil Aktif</span>
              </button>
            )}
            {subject && onRequestDeleteLeaderboard && (
              <button
                type="button"
                onClick={() => onRequestDeleteLeaderboard(subject.id, subject.nickname)}
                className="rt-btn-secondary px-3.5 py-2 min-h-[42px] text-xs sm:text-sm text-[#991B1B] inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Hapus Peringkat</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rt-btn-secondary px-4 py-2 min-h-[42px] text-xs sm:text-sm"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
