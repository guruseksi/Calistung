import React from 'react';
import { Code2 } from 'lucide-react';

export interface DeveloperCreditProps {
  variant?: 'footer' | 'card';
  className?: string;
}

/**
 * Modern minimalist developer credit badge with subtle gradient shimmer
 * and glowing accent indicator. Respects reduced-motion & high-contrast modes.
 */
export const DeveloperCredit: React.FC<DeveloperCreditProps> = ({
  variant = 'footer',
  className = '',
}) => {
  if (variant === 'card') {
    return (
      <div
        className={`rt-dev-card group relative overflow-hidden rounded-2xl p-[1.5px] ${className}`}
        aria-label="Pengembang aplikasi: Andika Faris"
      >
        <div className="relative flex items-center justify-between gap-3 rounded-[14.5px] bg-white/95 px-4 py-3.5 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="relative w-11 h-11 rounded-xl bg-gradient-to-br from-[#0F1B3D] via-[#312E81] to-[#6D28D9] text-white inline-flex items-center justify-center font-display font-extrabold text-sm tracking-tight shadow-[0_6px_16px_rgba(91,33,182,0.28)] shrink-0"
            >
              AF
              <span className="rt-dev-dot absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#34D399] ring-2 ring-white" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5B21B6]">
                Pengembang
              </p>
              <p className="rt-dev-shimmer-text font-display font-extrabold text-lg leading-tight truncate">
                Andika Faris
              </p>
            </div>
          </div>

          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-xl bg-[#F3EEFF] border border-[#DDD0FF] text-[#5B21B6] inline-flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3"
          >
            <Code2 className="w-4 h-4" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <footer
      className={`no-print w-full flex items-center justify-center px-3 py-2 ${className}`}
      aria-label="Informasi pengembang"
    >
      <div className="rt-dev-pill inline-flex items-center gap-2 rounded-full border border-[#DDD0FF]/90 bg-white/80 backdrop-blur-md px-3.5 py-1.5 shadow-[0_4px_16px_rgba(15,27,61,0.06)]">
        <span
          aria-hidden="true"
          className="rt-dev-dot w-2 h-2 rounded-full bg-gradient-to-tr from-[#6D28D9] to-[#34D399] shrink-0"
        />
        <span className="text-[11px] sm:text-xs font-medium text-[#4B5575] whitespace-nowrap">
          Pengembang:
        </span>
        <span className="rt-dev-shimmer-text font-display font-extrabold text-[12px] sm:text-[13px] tracking-tight whitespace-nowrap">
          Andika Faris
        </span>
      </div>
    </footer>
  );
};
