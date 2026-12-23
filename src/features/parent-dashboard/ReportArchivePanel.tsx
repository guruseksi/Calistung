import React from 'react';
import { Archive, Download, FileSpreadsheet, Trash2, Users } from 'lucide-react';
import type { LearningReportArchive } from '../../models/types';
import {
  computeDaysUntilExpiry,
  formatFileSize,
  RETENTION_DAYS,
} from '../reporting/learningArchive';

export interface ReportArchivePanelProps {
  profileNickname: string;
  archives: LearningReportArchive[];
  profileCount: number;
  compact?: boolean;
  busyAction?: 'download' | 'snapshot' | 'all' | null;
  onDownloadLive: () => void;
  onSaveSnapshot: () => void;
  onDownloadAll: () => void;
  onDownloadArchive: (archive: LearningReportArchive) => void;
  onDeleteArchive: (archiveId: string) => void;
}

function formatDateId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const ReportArchivePanel: React.FC<ReportArchivePanelProps> = ({
  profileNickname,
  archives,
  profileCount,
  compact = false,
  busyAction = null,
  onDownloadLive,
  onSaveSnapshot,
  onDownloadAll,
  onDownloadArchive,
  onDeleteArchive,
}) => {
  const nowIso = new Date().toISOString();
  const visibleArchives = compact ? archives.slice(0, 5) : archives;
  const hiddenCount = archives.length - visibleArchives.length;
  const isBusy = busyAction !== null;

  return (
    <section
      aria-label={`Arsip data belajar ${profileNickname}`}
      className="rt-card-flat p-5 space-y-4 no-print"
    >
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#5B21B6] shrink-0" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink">Arsip Data Belajar (.xlsx)</h2>
          </div>
          <p className="text-xs text-ink-muted mt-1">
            Tersimpan otomatis {RETENTION_DAYS} hari · Microsoft Excel, Google Sheets &amp; WPS
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={onDownloadLive}
            className="rt-btn-primary px-3.5 py-2 min-h-[42px] text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {busyAction === 'download'
                ? 'Menyiapkan...'
                : `Unduh Rekap ${RETENTION_DAYS} Hari (.xlsx)`}
            </span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onSaveSnapshot}
            className="rt-btn-secondary px-3.5 py-2 min-h-[42px] text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
          >
            <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{busyAction === 'snapshot' ? 'Menyimpan...' : 'Simpan Snapshot'}</span>
          </button>

          {profileCount > 1 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onDownloadAll}
              className="rt-btn-secondary px-3.5 py-2 min-h-[42px] text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{busyAction === 'all' ? 'Menyiapkan...' : 'Semua Murid (.xlsx)'}</span>
            </button>
          )}
        </div>
      </div>

      {visibleArchives.length === 0 ? (
        <p className="text-sm text-ink-muted py-4 border-t border-border/70">
          Belum ada arsip tersimpan. Arsip dibuat otomatis setelah sesi selesai atau tekan Simpan
          Snapshot.
        </p>
      ) : (
        <>
          {/* Mobile stacked rows */}
          <ul className="sm:hidden divide-y divide-border/80 border-t border-border/80">
            {visibleArchives.map((archive) => {
              const daysLeft = computeDaysUntilExpiry(archive.expiresAt, nowIso);
              const pct = Math.max(4, Math.min(100, Math.round((daysLeft / RETENTION_DAYS) * 100)));
              const expiringSoon = daysLeft <= 5;
              return (
                <li key={archive.id} className="py-3.5 space-y-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink break-all leading-snug">
                      {archive.fileName}
                    </p>
                    <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                      Diperbarui {formatDateTimeId(archive.updatedAt)} · Fase {archive.fase} ·{' '}
                      {archive.sessionsCount} sesi ·{' '}
                      {archive.avgAccuracy !== null ? `${archive.avgAccuracy}%` : '—'} (
                      {archive.kktpLabel}) · {formatFileSize(archive.sizeBytes)}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className={expiringSoon ? 'font-semibold text-[#B45309]' : 'text-ink-muted'}>
                        Sisa {daysLeft} hari
                      </span>
                      <span className="text-ink-muted">s.d. {formatDateId(archive.expiresAt)}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#ECE7F8] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          expiringSoon ? 'bg-[#B45309]' : 'bg-[#5B21B6]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDownloadArchive(archive)}
                      aria-label={`Unduh arsip ${archive.fileName}`}
                      className="rt-btn-secondary flex-1 px-3 py-2 min-h-[40px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Unduh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteArchive(archive.id)}
                      aria-label={`Hapus arsip ${archive.fileName}`}
                      className="rt-btn-secondary px-3 py-2 min-h-[40px] text-xs text-[#991B1B] inline-flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop structured table */}
          <div className="hidden sm:block overflow-x-auto border border-border rounded-lg">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-border text-xs text-ink-muted">
                  <th className="py-2.5 px-3 font-semibold">Berkas</th>
                  <th className="py-2.5 px-2.5 font-semibold whitespace-nowrap">Sesi</th>
                  <th className="py-2.5 px-2.5 font-semibold whitespace-nowrap">Akurasi &amp; KKTP</th>
                  <th className="py-2.5 px-2.5 font-semibold whitespace-nowrap">Masa Simpan</th>
                  <th className="py-2.5 px-2.5 font-semibold whitespace-nowrap">Ukuran</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {visibleArchives.map((archive) => {
                  const daysLeft = computeDaysUntilExpiry(archive.expiresAt, nowIso);
                  const pct = Math.max(
                    4,
                    Math.min(100, Math.round((daysLeft / RETENTION_DAYS) * 100)),
                  );
                  const expiringSoon = daysLeft <= 5;
                  return (
                    <tr key={archive.id} className="hover:bg-surface-subtle/50">
                      <td className="py-3 px-3 min-w-[220px]">
                        <p className="font-medium text-ink leading-snug break-words">
                          {archive.fileName}
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                          {formatDateTimeId(archive.updatedAt)} · Fase {archive.fase} ·{' '}
                          {archive.masteredCount}/{archive.totalUnits} unit
                        </p>
                      </td>
                      <td className="py-3 px-2.5 font-mono tabular-nums text-ink whitespace-nowrap">
                        {archive.sessionsCount}
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <span className="font-mono tabular-nums font-semibold text-ink">
                          {archive.avgAccuracy !== null ? `${archive.avgAccuracy}%` : '—'}
                        </span>
                        <span className="block text-xs text-ink-muted">{archive.kktpLabel}</span>
                      </td>
                      <td className="py-3 px-2.5 min-w-[140px]">
                        <p
                          className={`text-xs tabular-nums ${
                            expiringSoon ? 'font-semibold text-[#B45309]' : 'text-ink'
                          }`}
                        >
                          Sisa {daysLeft} hari
                        </p>
                        <div className="h-1.5 w-full rounded-full bg-[#ECE7F8] overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${
                              expiringSoon ? 'bg-[#B45309]' : 'bg-[#5B21B6]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums">
                          s.d. {formatDateId(archive.expiresAt)}
                        </p>
                      </td>
                      <td className="py-3 px-2.5 text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap">
                        {formatFileSize(archive.sizeBytes)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onDownloadArchive(archive)}
                            aria-label={`Unduh arsip ${archive.fileName}`}
                            className="rt-btn-secondary px-2.5 py-1.5 min-h-[36px] text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Unduh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteArchive(archive.id)}
                            aria-label={`Hapus arsip ${archive.fileName}`}
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-border-strong text-ink-muted hover:text-[#991B1B] hover:border-[#991B1B]/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {hiddenCount > 0 && (
            <p className="text-xs text-ink-muted">
              Menampilkan {visibleArchives.length} dari {archives.length} arsip terbaru. Lihat
              selengkapnya di menu Laporan Belajar.
            </p>
          )}
        </>
      )}

      {!compact && (
        <p className="text-xs text-ink-muted pt-1 border-t border-border/60">
          Arsip dan riwayat rinci lebih dari {RETENTION_DAYS} hari dibersihkan otomatis. Progres
          level &amp; bintang tetap tersimpan.
        </p>
      )}
    </section>
  );
};
