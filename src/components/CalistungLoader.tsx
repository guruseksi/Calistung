import React from 'react';

/**
 * Calistung loading view combining the bold circular line-art brand emblem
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
      {/* Bold Circular SVG Path Draw Emblem matching BrandMark & PWA icons */}
      <div className="flex flex-col items-center gap-2.5">
        <svg
          width="80"
          height="80"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="drop-shadow-[0_6px_18px_rgba(91,33,182,0.26)]"
        >
          <defs>
            <linearGradient id="cl-loader-bg" x1="7" y1="5" x2="57" y2="59" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="50%" stopColor="#5B21B6" />
              <stop offset="100%" stopColor="#0F1B3D" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="30.5" fill="url(#cl-loader-bg)" />
          <circle
            cx="32"
            cy="32"
            r="28.5"
            stroke="#FFFFFF"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeLinecap="round"
            className="rt-svg-draw"
            style={{ ['--rt-path-len' as string]: '180' }}
          />
          <path
            d="M14.5 26C14.5 22.25 17.5 19.75 21.5 19.75H26.25C29.25 19.75 31.1 21.25 32 23.5C32.9 21.25 34.75 19.75 37.75 19.75H42.5C46.5 19.75 49.5 22.25 49.5 26V41.25C49.5 43.75 47.5 45.5 45 45.5H37.75C34.75 45.5 32.9 46.88 32 49C31.1 46.88 29.25 45.5 26.25 45.5H19C16.5 45.5 14.5 43.75 14.5 41.25V26Z"
            stroke="#FFFFFF"
            strokeWidth="4.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="rt-svg-draw rt-svg-draw-delay-1"
            style={{ ['--rt-path-len' as string]: '140' }}
          />
          <path
            d="M32 23.75V48.5"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="rt-svg-draw rt-svg-draw-delay-2"
            style={{ ['--rt-path-len' as string]: '28' }}
          />
          <path
            d="M32 8L34.25 13.5L39.75 15.75L34.25 18L32 23.5L29.75 18L24.25 15.75L29.75 13.5L32 8Z"
            fill="#FACC15"
          />
          <path d="M21 29.75H26.5" stroke="#DDD0FF" strokeWidth="3" strokeLinecap="round" />
          <path d="M21 36.75H25.25" stroke="#DDD0FF" strokeWidth="3" strokeLinecap="round" />
          <path d="M38 36.75L43.5 29.25" stroke="#FACC15" strokeWidth="3.25" strokeLinecap="round" />
        </svg>
        <p className="font-display font-extrabold text-xl text-[#0F1B3D] tracking-tight">Calistung</p>
        <p className="text-xs font-medium text-[#4B5575]">{message}</p>
      </div>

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
