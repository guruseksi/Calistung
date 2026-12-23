import React, { useId } from 'react';

/**
 * Bold, clear, memorable circular line-art Calistung logo.
 * Visually identical geometry to /icon.svg and the installed PWA icons,
 * cleanly fused with smooth dynamic orbiting lines around the wordmark.
 */
export const BrandMark: React.FC<{
  size?: number;
  showWordmark?: boolean;
  tone?: 'default' | 'light';
  className?: string;
}> = ({ size = 40, showWordmark = true, tone = 'default', className = '' }) => {
  const gradId = useId();
  const isLight = tone === 'light';
  const accentStroke = isLight ? '#DDD0FF' : '#5B21B6';
  const dotFill = isLight ? '#FACC15' : '#7C3AED';

  return (
    <span className={`inline-flex items-center gap-2 select-none shrink-0 ${className}`}>
      {/* Bold Circular Line-Art Emblem */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_4px_12px_rgba(91,33,182,0.28)]"
      >
        <defs>
          <linearGradient id={gradId} x1="7" y1="5" x2="57" y2="59" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="50%" stopColor="#5B21B6" />
            <stop offset="100%" stopColor="#0F1B3D" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="30.5" fill={`url(#${gradId})`} />
        <circle
          cx="32"
          cy="32"
          r="28.5"
          stroke="#FFFFFF"
          strokeOpacity="0.28"
          strokeWidth="1.25"
        />
        {/* Subtle rotating outer glint arc */}
        <circle
          cx="32"
          cy="32"
          r="28.5"
          pathLength={100}
          stroke="#FACC15"
          strokeOpacity="0.78"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray="12 38 8 42"
          className="rt-brand-emblem-ring"
        />
        {/* Bold, unmistakable open book silhouette */}
        <path
          d="M14.5 26C14.5 22.25 17.5 19.75 21.5 19.75H26.25C29.25 19.75 31.1 21.25 32 23.5C32.9 21.25 34.75 19.75 37.75 19.75H42.5C46.5 19.75 49.5 22.25 49.5 26V41.25C49.5 43.75 47.5 45.5 45 45.5H37.75C34.75 45.5 32.9 46.88 32 49C31.1 46.88 29.25 45.5 26.25 45.5H19C16.5 45.5 14.5 43.75 14.5 41.25V26Z"
          stroke="#FFFFFF"
          strokeWidth="4.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M32 23.75V48.5" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
        {/* Warm gold 4-point genius star crowning the book */}
        <path
          d="M32 8L34.25 13.5L39.75 15.75L34.25 18L32 23.5L29.75 18L24.25 15.75L29.75 13.5L32 8Z"
          fill="#FACC15"
          stroke="#0F1B3D"
          strokeOpacity="0.14"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
        {/* Clean high-contrast reading lines & golden writing slash */}
        <path d="M21 29.75H26.5" stroke="#DDD0FF" strokeWidth="3" strokeLinecap="round" />
        <path d="M21 36.75H25.25" stroke="#DDD0FF" strokeWidth="3" strokeLinecap="round" />
        <path d="M38 36.75L43.5 29.25" stroke="#FACC15" strokeWidth="3.25" strokeLinecap="round" />
      </svg>

      {showWordmark && (
        <span className="relative inline-flex items-center px-2.5 py-1 leading-none">
          {/* Clean, refined orbiting frame circling the Calistung wordmark */}
          <svg
            aria-hidden="true"
            viewBox="0 0 156 46"
            fill="none"
            className="pointer-events-none absolute -inset-x-1.5 -inset-y-1 w-[calc(100%+12px)] h-[calc(100%+8px)] overflow-visible"
            preserveAspectRatio="none"
          >
            <rect
              x="4"
              y="4"
              width="148"
              height="38"
              rx="19"
              stroke={accentStroke}
              strokeOpacity={isLight ? '0.18' : '0.13'}
              strokeWidth="1.15"
            />
            <rect
              x="4"
              y="4"
              width="148"
              height="38"
              rx="19"
              pathLength={100}
              stroke={accentStroke}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeDasharray="13 26 7 54"
              className="rt-brand-orbit-a"
            />
            <rect
              x="2.5"
              y="2.5"
              width="151"
              height="41"
              rx="20.5"
              pathLength={100}
              stroke={isLight ? '#FACC15' : '#A855F7'}
              strokeOpacity={isLight ? '0.88' : '0.72'}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="7 38 11 44"
              className="rt-brand-orbit-b"
            />
            <circle cx="5" cy="23" r="2.1" fill={dotFill} className="rt-brand-dot-a" />
            <circle cx="150" cy="24" r="2" fill={isLight ? '#FFFFFF' : '#0F1B3D'} className="rt-brand-dot-c" />
          </svg>
          <span
            className={`relative z-10 font-display font-extrabold tracking-[-0.025em] leading-none whitespace-nowrap ${
              size >= 44 ? 'text-[26px]' : size >= 38 ? 'text-[23px]' : 'text-[20px]'
            } ${
              isLight
                ? 'text-white'
                : 'bg-gradient-to-r from-[#5B21B6] via-[#312E81] to-[#0F1B3D] bg-clip-text text-transparent'
            }`}
          >
            Calistung
          </span>
        </span>
      )}
    </span>
  );
};
