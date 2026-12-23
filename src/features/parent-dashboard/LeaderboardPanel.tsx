import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Cloud, Medal, RefreshCw, RotateCcw, Star, Trash2, Trophy } from 'lucide-react';
import { DOMAIN_LABELS, GRADE_LABELS, type LeaderboardEntry } from '../../models/types';
import {
  rankLeaderboardEntries,
  type LeaderboardDomainFilter,
} from '../leaderboard/leaderboard';
import { evaluateKktp, type KktpTierId } from '../reporting/nationalStandards';
import { LearnerAvatar } from '../../components/Avatars';
import { EmptyState } from '../../components/CommonUI';

const KKTP_BADGE: Record<KktpTierId, string> = {
  sangat_baik: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
  baik: 'bg-[#EDE9FE] text-[#4C1D95] border-[#C4B5FD]',
  cukup: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  perlu_bimbingan: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
};

const FILTERS: Array<{ id: LeaderboardDomainFilter; label: string }> = [
  { id: 'all', label: 'Semua Bidang' },
  { id: 'reading', label: DOMAIN_LABELS.reading },
  { id: 'writing', label: DOMAIN_LABELS.writing },
  { id: 'numeracy', label: DOMAIN_LABELS.numeracy },
];

export interface LeaderboardPanelProps {
  entries: LeaderboardEntry[];
  activeProfileId?: string | null;
  syncStatus?: 'shared' | 'local' | 'offline';
  onRefresh?: () => Promise<void> | void;
  onSelectStudent: (profileId: string, rank: number, entry: LeaderboardEntry) => void;
  onRequestDeleteEntry: (profileId: string, nickname: string) => void;
  onRequestResetAll: () => void;
}

/**
 * Parent Area (Panel Pendamping) Leaderboard management view.
 * Every student's name is a prominent button that opens a neat score breakdown
 * and KKTP achievement indicators. Deleting/resetting is exclusively allowed here.
 */
export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  entries,
  activeProfileId,
  syncStatus = 'shared',
  onRefresh,
  onSelectStudent,
  onRequestDeleteEntry,
  onRequestResetAll,
}) => {
  const [filter, setFilter] = useState<LeaderboardDomainFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!onRefresh) return;
    void onRefresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void onRefresh();
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [onRefresh]);

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const ranked = useMemo(
    () => rankLeaderboardEntries(entries, filter),
    [entries, filter],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink inline-flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#D97706]" aria-hidden="true" />
            <span>Peringkat &amp; Nilai Murid</span>
          </h1>
          <p className="text-sm text-ink-muted mt-0.5 inline-flex flex-wrap items-center gap-1.5">
            <Cloud className="w-4 h-4 text-[#6D28D9] shrink-0" aria-hidden="true" />
            <span>
              {syncStatus === 'shared'
                ? 'Terhubung ke 1 papan peringkat bersama lintas perangkat. Ketuk nama murid untuk rincian nilai.'
                : syncStatus === 'local'
                  ? 'Mode lokal (binding KV belum aktif di Cloudflare). Ketuk nama murid untuk rincian nilai.'
                  : 'Mode offline. Perubahan lokal akan otomatis disinkronkan saat tersambung.'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 self-start shrink-0">
          {onRefresh && (
            <button
              type="button"
              onClick={() => void handleRefresh()}
              aria-label="Perbarui peringkat bersama"
              title="Perbarui peringkat bersama"
              className="rt-btn-secondary px-3 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Segarkan</span>
            </button>
          )}
          {entries.length > 0 && (
            <button
              type="button"
              data-testid="reset-leaderboard-btn"
              onClick={onRequestResetAll}
              className="rt-btn-secondary px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-[#991B1B] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset Peringkat</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2" role="tablist" aria-label="Filter bidang peringkat">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.id)}
              className={`px-3 sm:px-3.5 py-2 min-h-[40px] rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0F1B3D] text-white border-[#0F1B3D]'
                  : 'bg-surface text-ink-muted border-border hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {ranked.length === 0 ? (
        <EmptyState
          title="Belum ada data peringkat"
          description="Peringkat akan terisi otomatis dan realtime begitu murid menyelesaikan aktivitas belajar."
        />
      ) : (
        <ul className="space-y-2.5" aria-label="Daftar peringkat murid">
          {ranked.map((entry) => {
            const isActive = entry.profileId === activeProfileId;
            const kktp = entry.displayAvg !== null ? evaluateKktp(entry.displayAvg) : null;
            return (
              <li
                key={entry.id}
                className={`rt-card-flat p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between ${
                  isActive ? 'border-[#7C3AED] bg-[#FAF8FF]' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className={`w-9 h-9 rounded-xl font-display font-extrabold text-sm inline-flex items-center justify-center shrink-0 tabular-nums ${
                      entry.rank === 1
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : entry.rank === 2
                          ? 'bg-[#E2E8F0] text-[#334155]'
                          : entry.rank === 3
                            ? 'bg-[#FFEDD5] text-[#9A3412]'
                            : 'bg-canvas text-ink-muted'
                    }`}
                  >
                    {entry.rank === 1 ? (
                      <Medal className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                    ) : (
                      entry.rank
                    )}
                  </span>

                  <LearnerAvatar avatarId={entry.avatarId} gender={entry.gender} size={44} />

                  <div className="min-w-0 flex-1">
                    {/* Prominent clickable student name button */}
                    <button
                      type="button"
                      data-testid={`student-name-btn-${entry.profileId}`}
                      onClick={() => onSelectStudent(entry.profileId, entry.rank, entry)}
                      className="group inline-flex items-center gap-1.5 text-left max-w-full cursor-pointer focus-visible:outline-offset-2 rounded-lg"
                    >
                      <span className="font-display font-extrabold text-base text-[#0F1B3D] group-hover:text-[#5B21B6] group-hover:underline truncate">
                        {entry.nickname}
                      </span>
                      <ChevronRight
                        className="w-4 h-4 text-[#6D28D9] shrink-0 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted mt-0.5">
                      <span>{GRADE_LABELS[entry.gradeLevel]}</span>
                      <span className="tabular-nums">
                        {entry.displayMastered} level dikuasai
                      </span>
                      {isActive && (
                        <span className="font-bold text-[#5B21B6]">· Profil aktif</span>
                      )}
                      {kktp && (
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            KKTP_BADGE[kktp.id]
                          }`}
                        >
                          {kktp.predikat} ({entry.displayAvg}%)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0 shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="font-display font-extrabold text-base text-ink tabular-nums">
                      {entry.displayPoints} poin
                    </p>
                    <p className="text-xs text-ink-muted inline-flex items-center gap-1 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#FBBF24] text-[#D97706]" aria-hidden="true" />
                      <span>{entry.totalStars} bintang</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectStudent(entry.profileId, entry.rank, entry)}
                    className="rt-btn-secondary px-3 py-2 min-h-[40px] text-xs font-bold whitespace-nowrap"
                  >
                    Rincian Nilai
                  </button>

                  <button
                    type="button"
                    onClick={() => onRequestDeleteEntry(entry.profileId, entry.nickname)}
                    aria-label={`Hapus ${entry.nickname} dari peringkat`}
                    title={`Hapus ${entry.nickname} dari peringkat`}
                    data-testid={`delete-leaderboard-btn-${entry.profileId}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl border border-border hover:bg-[#FEE2E2] hover:border-[#FCA5A5] text-ink-muted hover:text-[#991B1B] inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
