import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { generateParentGateChallenge } from '../services/privacy';
import { playUiSound } from '../services/audio';

export const ParentGateModal: React.FC<{
  open: boolean;
  onUnlock: () => void;
  onClose: () => void;
}> = ({ open, onUnlock, onClose }) => {
  const [challenge, setChallenge] = useState(() => generateParentGateChallenge());
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setChallenge(generateParentGateChallenge());
      setAnswer('');
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(answer.trim());
    if (!answer.trim() || !Number.isFinite(numeric)) {
      setError('Masukkan jawaban angka terlebih dahulu.');
      return;
    }
    if (numeric === challenge.answer) {
      playUiSound('gentle_ok');
      onUnlock();
    } else {
      playUiSound('locked');
      setError('Belum tepat. Silakan coba soal baru berikut.');
      setChallenge(generateParentGateChallenge());
      setAnswer('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-gate-title"
    >
      <div className="rt-card w-full max-w-md p-6 rt-fade-in">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-accent-soft text-accent inline-flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="parent-gate-title" className="text-lg font-bold text-ink">
                Area Orang Tua &amp; Guru
              </h2>
              <p className="text-xs text-ink-muted">Konfirmasi pendamping</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup gerbang pendamping"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rt-subtle-panel p-4 text-center">
            <p className="text-xs text-ink-muted mb-1">Jawab untuk melanjutkan</p>
            <p className="text-xl font-display font-bold text-ink tabular-nums" data-testid="parent-gate-prompt">
              {challenge.prompt}
            </p>
          </div>

          <div>
            <label htmlFor="parent-gate-input" className="block text-sm font-medium text-ink mb-1.5">
              Jawaban angka
            </label>
            <input
              id="parent-gate-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                setError('');
              }}
              placeholder="Contoh: 48"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-[var(--rt-radius-sm)] border border-border-strong bg-surface text-ink text-base tabular-nums"
              autoFocus
            />
            {error && (
              <p role="alert" className="text-xs text-warm mt-1.5 font-medium">
                {error}
              </p>
            )}
          </div>

          <p className="text-xs text-ink-muted">Khusus orang tua atau guru.</p>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
            <button type="button" onClick={onClose} className="rt-btn-secondary px-4 py-2.5 min-h-[44px] text-sm">
              Batal
            </button>
            <button type="submit" className="rt-btn-primary px-5 py-2.5 min-h-[44px] text-sm">
              Masuk Area Pendamping
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
