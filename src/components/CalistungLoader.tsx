import React from 'react';

/**
 * Calistung loading view combining an animated SVG Path Draw brand emblem
 * with Directional Shimmer Skeleton placeholders matching the main layout.
 */
export const CalistungLoader: React.FC<{
  message?: string;
  compact?: boolean;
}> = ({ message = 'Menyiapkan ruang belajar...', compact = false }) => (
  <div
    role="status"
    aria-live="polite"
    data-testid="calistung-loader"
    className={`w-full flex flex-col items-center justify-center bg-[#F6F3FF] text-[#0F1B3D] ${
      compact ? 'py-12 px-5' : 'min-h-dvh px-5 py-10'
    }`}
  >
    <div className="w-full max-w-md flex flex-col items-center gap-6">
      {/* SVG Path Draw Emblem */}
      <div className="flex flex-col items-center gap-2.5">
        <svg
          width="72"
          height="72"
          viewBox="0 0 72 72"
          fill="none"
          aria-hidden="true"
          className="drop-shadow-[0_6px_16px_rgba(91,33,182,0.18)]"
        >
          <rect x="4" y="4" width="64" height="64" rx="20" fill="#FFFFFF" />
          <rect
            x="4"
            y="4"
            width="64"
            height="64"
            rx="20"
            stroke="#6D28D9"
            strokeWidth="3"
            className="rt-svg-draw"
            style={{ ['--rt-path-len' as string]: '232' }}
          />
          <path
            d="M18 25.5C18 22.5 20.5 20.5 23.5 20.5H28.5C31.8 20.5 34.4 22 36 24.4C37.6 22 40.2 20.5 43.5 20.5H48.5C51.5 20.5 54 22.5 54 25.5V43C54 46 51.6 48.2 48.6 48.2H42.2C40.1 48.2 38.2 49.2 36.8 50.8C36.4 51.3 35.6 51.3 35.2 50.8C33.8 49.2 31.9 48.2 29.8 48.2H28.5L22.8 52.8C21.8 53.6 20.4 52.9 20.4 51.6V47.4C18.9 46.5 18 44.9 18 43V25.5Z"
            stroke="#0F1B3D"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="rt-svg-draw rt-svg-draw-delay-1"
            style={{ ['--rt-path-len' as string]: '180' }}
          />
          <path
            d="M36 42.5L30.8 37.5C28.9 35.7 28.9 32.7 30.7 30.8C32.4 29.1 35 29.2 36 30.7C37 29.2 39.6 29.1 41.3 30.8C43.1 32.7 43.1 35.7 41.2 37.5L36 42.5Z"
            stroke="#7C3AED"
            strokeWidth="2.6"
            strokeLinejoin="round"
            className="rt-svg-draw rt-svg-draw-delay-2"
            style={{ ['--rt-path-len' as string]: '60' }}
          />
        </svg>
        <p className="font-display font-extrabold text-xl text-[#0F1B3D] tracking-tight">Calistung</p>
        <p className="text-xs font-medium text-[#4B5575]">{message}</p>
      </div>

      {/* Directional Shimmer Skeleton preview cards */}
      <div className="w-full space-y-3" aria-hidden="true">
        <div className="rt-skeleton-shimmer h-14 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rt-skeleton-shimmer h-20 rounded-2xl" />
          <div className="rt-skeleton-shimmer h-20 rounded-2xl" />
          <div className="rt-skeleton-shimmer h-20 rounded-2xl" />
        </div>
        <div className="rt-skeleton-shimmer h-11 w-3/4 mx-auto rounded-xl" />
      </div>
    </div>
  </div>
);
