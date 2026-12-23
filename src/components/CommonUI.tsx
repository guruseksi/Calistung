import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  Inbox,
  RotateCw,
  Share,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { STATUS_LABELS, type AgeMode, type MasteryStatus, type VoicePersona } from '../models/types';
import { isSpeechSupported, speakIndonesian, stopSpeaking } from '../services/audio';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const StatusLabel: React.FC<{ status: MasteryStatus }> = ({ status }) => {
  const icon =
    status === 'mastered' ? (
      <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
    ) : status === 'emerging' ? (
      <Sparkles className="w-4 h-4 text-accent-text shrink-0" aria-hidden="true" />
    ) : status === 'needs_practice' ? (
      <RotateCw className="w-4 h-4 text-warm shrink-0" aria-hidden="true" />
    ) : status === 'in_progress' ? (
      <Clock className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
    ) : (
      <Circle className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
    );

  const color =
    status === 'mastered'
      ? 'text-success'
      : status === 'emerging'
        ? 'text-accent-text'
        : status === 'needs_practice'
          ? 'text-warm'
          : status === 'in_progress'
            ? 'text-[#2563EB]'
            : 'text-ink-muted';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${color}`}>
      {icon}
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
};

export const AudioButton: React.FC<{
  text: string;
  label?: string;
  rate?: number;
  persona?: VoicePersona;
  ageMode?: AgeMode;
  disabled?: boolean;
  compact?: boolean;
  iconOnly?: boolean;
  className?: string;
}> = ({
  text,
  label = 'Dengar',
  rate,
  persona,
  ageMode,
  disabled = false,
  compact = false,
  iconOnly = false,
  className = '',
}) => {
  const [speaking, setSpeaking] = useState(false);
  const supported = isSpeechSupported();

  const handleClick = () => {
    if (disabled || !supported) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    speakIndonesian(text, {
      rate,
      persona,
      ageMode,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  if (!supported) {
    if (iconOnly) return null;
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
        <VolumeX className="w-4 h-4" aria-hidden="true" />
        <span>Suara tidak didukung</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-label={speaking ? 'Hentikan suara' : `${label}: ${text.slice(0, 60)}`}
      title={speaking ? 'Hentikan suara' : label}
      aria-pressed={speaking}
      className={`rt-btn-secondary inline-flex items-center justify-center ${
        iconOnly
          ? 'w-[42px] h-[42px] min-w-[42px] min-h-[42px] p-0'
          : compact
            ? 'gap-2 min-h-[42px] min-w-[42px] px-3 py-2 text-xs sm:text-sm'
            : 'gap-2 min-h-[42px] px-4 py-2 text-sm'
      } ${speaking ? 'border-[#6D28D9] bg-[#EFEAFF] text-ink' : ''} ${className}`}
    >
      {speaking ? (
        <Square className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
      ) : (
        <Volume2 className="w-[18px] h-[18px] shrink-0 text-[#6D28D9]" aria-hidden="true" />
      )}
      {!iconOnly && <span className="whitespace-nowrap">{speaking ? 'Stop' : label}</span>}
    </button>
  );
};

export const ProgressIndicator: React.FC<{
  value: number;
  max: number;
  label?: string;
  showPercent?: boolean;
  tone?: 'accent' | 'reading' | 'writing' | 'numeracy' | 'success' | 'gold';
  size?: 'sm' | 'md' | 'lg';
}> = ({ value, max, label, showPercent = true, tone = 'accent', size = 'md' }) => {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  const barColor =
    tone === 'gold'
      ? 'bg-[#F5C451]'
      : tone === 'success'
        ? 'bg-[#047857]'
        : 'bg-gradient-to-r from-[#6D28D9] to-[#0F1B3D]';

  const trackHeight = size === 'lg' ? 'h-3.5' : size === 'sm' ? 'h-2' : 'h-2.5';

  return (
    <div className="w-full">
      {(label || showPercent) && (
        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted mb-1.5">
          {label ? <span className="font-semibold text-ink">{label}</span> : <span />}
          {showPercent && <span className="font-mono font-semibold tabular-nums">{pct}%</span>}
        </div>
      )}
      <div
        className={`w-full ${trackHeight} bg-[#E4DCFF] rounded-full overflow-hidden`}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Perkembangan'}
      >
        <div
          className={`h-full ${barColor} rounded-full transition-transform duration-300 origin-left`}
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print w-full bg-[#EFEAFF] border-b border-[#C4B5FD] px-4 py-2 text-xs sm:text-sm text-ink flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#5B21B6]" aria-hidden="true" />
      <span>Mode offline aktif — materi inti dan penyimpanan lokal tetap berjalan.</span>
    </div>
  );
};

export const InstallPWAButton: React.FC<{
  variant?: 'compact' | 'card' | 'icon';
  className?: string;
}> = ({ variant = 'compact', className = '' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="rt-subtle-panel p-4 flex items-center gap-3 text-sm text-success">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Calistung sudah terpasang sebagai aplikasi di perangkat ini.</span>
        </div>
      );
    }
    return null;
  }

  const guideModal = showGuide
    ? createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B3D]/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
      <div className="rt-card w-full max-w-md p-6 rt-fade-in">
        <div className="flex items-start justify-between gap-4">
          <h3 id="install-guide-title" className="text-lg font-bold text-ink">
            {isIOS
              ? 'Pasang di iPhone atau iPad'
              : isAndroid
                ? 'Pasang di Android'
                : 'Pasang Aplikasi Calistung'}
          </h3>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label="Tutup panduan instalasi"
            className="min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-xl hover:bg-surface-subtle cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {isIOS ? (
          <ol className="mt-3 space-y-2.5 text-sm text-ink-muted list-decimal pl-5 leading-relaxed">
            <li>Buka Calistung menggunakan browser <strong>Safari</strong>.</li>
            <li>Ketuk tombol <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Bagikan (Share)</strong> di bilah browser.</li>
            <li>Gulir lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
            <li>Ketuk <strong>Tambah</strong>. Aplikasi akan selalu ikut update otomatis saat dibuka online.</li>
          </ol>
        ) : isAndroid ? (
          <ol className="mt-3 space-y-2.5 text-sm text-ink-muted list-decimal pl-5 leading-relaxed">
            <li>Buka Calistung di browser <strong>Chrome</strong> atau <strong>Edge</strong>.</li>
            <li>Ketuk menu titik tiga di pojok kanan atas browser.</li>
            <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
            <li>Setiap pembaruan dari Git &amp; Cloudflare akan diterapkan otomatis.</li>
          </ol>
        ) : (
          <ol className="mt-3 space-y-2.5 text-sm text-ink-muted list-decimal pl-5 leading-relaxed">
            <li>Buka Calistung menggunakan <strong>Chrome</strong> atau <strong>Edge</strong> melalui alamat HTTPS.</li>
            <li>Klik ikon <strong>Pasang / Instal Aplikasi</strong> di sisi kanan bilah alamat browser.</li>
            <li>Setelah terpasang, aplikasi berjalan offline dan otomatis diperbarui saat ada rilis baru.</li>
          </ol>
        )}
        <button
          type="button"
          onClick={() => setShowGuide(false)}
          className="rt-btn-primary mt-5 w-full min-h-[46px] text-sm"
        >
          Mengerti
        </button>
      </div>
    </div>,
        document.body,
      )
    : null;

  if (variant === 'icon') {
    const handleIconClick = () => {
      if (isInstallable) {
        void install();
      } else {
        setShowGuide(true);
      }
    };
    return (
      <>
        <button
          type="button"
          data-testid="install-pwa-icon-btn"
          onClick={handleIconClick}
          aria-label="Unduh dan pasang aplikasi Calistung"
          title="Unduh aplikasi"
          className={`inline-flex items-center justify-center w-[40px] h-[40px] min-w-[40px] min-h-[40px] rounded-xl bg-white/95 border border-[#C4B5FD] text-[#5B21B6] hover:bg-[#EFEAFF] hover:border-[#7C3AED] shadow-[0_2px_8px_rgba(15,27,61,0.06)] transition-colors cursor-pointer shrink-0 ${className}`}
        >
          <Download className="w-[18px] h-[18px]" strokeWidth={2.25} aria-hidden="true" />
        </button>
        {guideModal}
      </>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'card'
            ? 'rt-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] text-sm w-full sm:w-auto'
            : 'rt-btn-secondary w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[42px] text-sm whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Pasang Aplikasi</span>
      </button>
    );
  }

  if (isIOS || (variant === 'card' && isAndroid)) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'card'
              ? 'rt-btn-secondary inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] text-sm'
              : 'rt-btn-secondary w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[42px] text-sm whitespace-nowrap shrink-0'
          }
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isIOS ? 'Cara Pasang (iOS)' : 'Cara Pasang (Android)'}</span>
        </button>
        {guideModal}
      </>
    );
  }

  if (variant === 'card') {
    return (
      <p className="text-sm text-ink-muted">
        Tombol instalasi otomatis akan muncul ketika browser dan alamat HTTPS mendukung pemasangan PWA (misalnya Chrome, Edge, atau Safari iOS).
      </p>
    );
  }

  return null;
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
  embedded?: boolean;
}> = ({ title, description, action, embedded = false }) => (
  <div className={`${embedded ? 'rt-subtle-panel p-5' : 'rt-card-flat p-7'} text-center flex flex-col items-center gap-2`}>
    <div className="w-10 h-10 rounded-full bg-surface flex items-center justify-center text-ink-muted">
      <Inbox className="w-5 h-5" aria-hidden="true" />
    </div>
    <h3 className="text-sm font-bold text-ink">{title}</h3>
    <p className="text-xs sm:text-sm text-ink-muted max-w-md">{description}</p>
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Terjadi kendala', message, onRetry }) => (
  <div role="alert" className="rt-card-flat p-6 border-[#F59E0B] flex flex-col sm:flex-row sm:items-center gap-4">
    <AlertCircle className="w-6 h-6 text-[#B45309] shrink-0" aria-hidden="true" />
    <div className="flex-1">
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="text-sm text-ink-muted mt-1">{message}</p>
    </div>
    {onRetry && (
      <button type="button" onClick={onRetry} className="rt-btn-secondary px-4 py-2 min-h-[44px] text-sm shrink-0">
        Coba Lagi
      </button>
    )}
  </div>
);

export const ConfirmationDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
      <div className="rt-card w-full max-w-md p-6 rt-fade-in">
        <h3 id="confirm-dialog-title" className="text-lg font-bold text-ink">
          {title}
        </h3>
        <p className="text-sm text-ink-muted mt-2 leading-relaxed">{message}</p>
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button type="button" onClick={onCancel} className="rt-btn-secondary px-4 py-2.5 min-h-[44px] text-sm">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2.5 min-h-[44px] text-sm font-semibold rounded-[0.7rem] transition-colors cursor-pointer ${
              destructive
                ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                : 'rt-btn-primary'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
