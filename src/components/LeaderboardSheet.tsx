import React, { useMemo, useState } from 'react';
import { Award, Medal, Star, Trophy, X } from 'lucide-react';
import { DOMAIN_LABELS, GRADE_LABELS } from '../models/types';
import { useApp } from '../app/AppContext';
import {
  rankLeaderboardEntries,
  type LeaderboardDomainFilter,
} from '../features/leaderboard/leaderboard';
import { LearnerAvatar } from './Avatars';
import { playUiSound } from '../services/audio';

const FILTER_OPTIONS: Array<{ id: LeaderboardDomainFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'reading', label: DOMAIN_LABELS.reading },
  { id: 'writing', label: DOMAIN_LABELS.writing },
  { id: 'numeracy', label: DOMAIN_LABELS.numeracy },
];

export interface LeaderboardSheetProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Learner-facing permanent realtime leaderboard modal.
 * Strictly read-only: delete/reset controls exist ONLY in Parent Area (Panel Pendamping).
 */
export const LeaderboardSheet: React.FC<LeaderboardSheetProps> = ({ open, onClose }) => {
  const { leaderboard, activeProfile } = useApp();
  const [filter, setFilter] = useState<LeaderboardDomainFilter>('all');

  const ranked = useMemo(
    () => rankLeaderboardEntries(leaderboard, filter),
    [leaderboard, filter],
  );

  if (!open) return null;

  const top3 = ranked.slice(0, 3);
  const podiumOrder =
    top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F1B3D]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Papan Peringkat Calistung"
    >
      <button
        type="button"
        aria-label="Tutup latar papan peringkat"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <div className="relative z-10 w-full sm:max-w-[560px] max-h-[88dvh] bg-white rounded-t-3xl sm:rounded-3xl border border-[#DDD0FF] shadow-[0_24px_60px_rgba(15,27,61,0.34)] flex flex-col overflow-hidden rt-fade-in">
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-br from-[#0F1B3D] via-[#312E81] to-[#6D28D9] px-5 pt-5 pb-4 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 inline-flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6 text-[#FDE047]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-tight !text-white">
                  Papan Peringkat
                </h2>
                <p className="text-xs sm:text-sm text-[#E4DCFF]">
                  Tersimpan otomatis &amp; diperbarui langsung
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playUiSound('tap');
                onClose();
              }}
              aria-label="Tutup papan peringkat"
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Domain Filter Tabs */}
          <div
            className="mt-4 grid grid-cols-4 gap-1.5 bg-white/10 p-1 rounded-2xl"
            role="tablist"
            aria-label="Filter bidang peringkat"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playUiSound('select');
                    setFilter(opt.id);
                  }}
                  className={`min-h-[38px] rounded-xl text-xs sm:text-[13px] font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F1B3D] shadow-sm'
                      : 'text-[#E4DCFF] hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {ranked.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Trophy className="w-12 h-12 mx-auto text-[#C4B5FD]" aria-hidden="true" />
              <p className="font-display font-extrabold text-base text-[#0F1B3D]">
                Belum ada peringkat tersimpan
              </p>
              <p className="text-sm text-[#4B5575]">
                Selesaikan satu level latihan untuk mulai masuk papan peringkat!
              </p>
            </div>
          ) : (
            <>
              {/* Podium Top 3 */}
              {top3.length > 0 && (
                <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end pt-2">
                  {podiumOrder.map((entry) => {
                    const isFirst = entry.rank === 1;
                    const isSecond = entry.rank === 2;
                    const isMe = entry.profileId === activeProfile?.id;
                    return (
                      <div
                        key={entry.id}
                        className={`rounded-2xl border p-2.5 sm:p-3 flex flex-col items-center text-center transition-transform ${
                          isFirst
                            ? 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-[#FBBF24] shadow-[0_10px_24px_rgba(217,119,6,0.18)] -translate-y-1'
                            : isSecond
                              ? 'bg-[#F8FAFC] border-[#CBD5E1]'
                              : 'bg-[#FFF7ED] border-[#FDBA74]'
                        } ${isMe ? 'ring-2 ring-[#6D28D9] ring-offset-1' : ''}`}
                      >
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold mb-1.5 ${
                            isFirst
                              ? 'bg-[#F59E0B] text-white'
                              : isSecond
                                ? 'bg-[#64748B] text-white'
                                : 'bg-[#EA580C] text-white'
                          }`}
                        >
                          {entry.rank}
                        </span>
                        <LearnerAvatar avatarId={entry.avatarId} gender={entry.gender} size={isFirst ? 50 : 42} />
                        <p className="mt-1.5 font-display font-extrabold text-sm text-[#0F1B3D] truncate w-full">
                          {entry.nickname}
                        </p>
                        <p className="text-[11px] font-medium text-[#4B5575]">
                          {GRADE_LABELS[entry.gradeLevel]}
                        </p>
                        <p className="mt-1 font-display font-extrabold text-sm text-[#5B21B6] tabular-nums">
                          {entry.displayPoints} poin
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Full Ranked List */}
              <ul className="space-y-2" aria-label="Daftar lengkap peringkat">
                {ranked.map((entry) => {
                  const isMe = entry.profileId === activeProfile?.id;
                  return (
                    <li
                      key={entry.id}
                      className={`rounded-2xl border px-3.5 py-3 flex items-center gap-3 transition-colors ${
                        isMe
                          ? 'bg-[#F3EEFF] border-[#7C3AED] shadow-[0_6px_16px_rgba(109,40,217,0.12)]'
                          : 'bg-white border-[#E4DCFF]'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl font-display font-extrabold text-sm inline-flex items-center justify-center shrink-0 tabular-nums ${
                          entry.rank === 1
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : entry.rank === 2
                              ? 'bg-[#E2E8F0] text-[#334155]'
                              : entry.rank === 3
                                ? 'bg-[#FFEDD5] text-[#9A3412]'
                                : 'bg-[#F3EEFF] text-[#4B5575]'
                        }`}
                      >
                        {entry.rank === 1 ? (
                          <Medal className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                        ) : (
                          entry.rank
                        )}
                      </span>

                      <LearnerAvatar avatarId={entry.avatarId} gender={entry.gender} size={40} />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="font-display font-extrabold text-[15px] text-[#0F1B3D] truncate">
                            {entry.nickname}
                          </p>
                          {isMe && (
                            <span className="text-[11px] font-bold text-[#5B21B6] shrink-0">
                              (Kamu)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#4B5575] tabular-nums">
                          Kelas {entry.gradeLevel} SD · {entry.displayMastered} level ·{' '}
                          {entry.displayAvg !== null ? `Nilai ${entry.displayAvg}%` : 'Mulai belajar'}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-display font-extrabold text-[15px] text-[#0F1B3D] tabular-nums">
                          {entry.displayPoints}
                        </p>
                        <p className="text-[11px] font-semibold text-[#5B21B6] inline-flex items-center gap-1 justify-end tabular-nums">
                          <Star className="w-3 h-3 fill-[#FBBF24] text-[#D97706]" aria-hidden="true" />
                          <span>{entry.totalStars}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        <div className="shrink-0 px-5 py-3 bg-[#F6F3FF] border-t border-[#E4DCFF] flex items-center justify-between gap-2 text-xs text-[#4B5575]">
          <span className="inline-flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#6D28D9]" aria-hidden="true" />
            <span>Peringkat hanya dapat dihapus di Panel Pendamping</span>
          </span>
        </div>
      </div>
    </div>
  );
};
