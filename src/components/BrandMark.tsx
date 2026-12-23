import React, { useId } from 'react';

export const BrandMark: React.FC<{
  size?: number;
  showWordmark?: boolean;
  tone?: 'default' | 'light';
  className?: string;
}> = ({ size = 38, showWordmark = true, tone = 'default', className = '' }) => {
  const gradId = useId();
  const isLight = tone === 'light';
  const accentStroke = isLight ? '#DDD0FF' : '#7C3AED';
  const dotFill = isLight ? '#DDD0FF' : '#8B5CF6';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_3px_8px_rgba(91,33,182,0.22)]"
      >
        <defs>
          <linearGradient id={gradId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="48%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#1E1B4B" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="18" fill={`url(#${gradId})`} />
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="16.5"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
        {/* Chunky white open-book speech bubble */}
        <path
          d="M14.5 22.5C14.5 19.2 17.2 16.8 20.5 16.8H25.2C28.3 16.8 30.7 18.2 32 20.4C33.3 18.2 35.7 16.8 38.8 16.8H43.5C46.8 16.8 49.5 19.2 49.5 22.5V39.2C49.5 42.3 47 44.8 43.9 44.8H37.8C35.8 44.8 34.1 45.7 32.9 47.1C32.4 47.7 31.6 47.7 31.1 47.1C29.9 45.7 28.2 44.8 26.2 44.8H25.1L19.6 49.4C18.6 50.2 17.1 49.5 17.1 48.2V44.1C15.5 43.1 14.5 41.3 14.5 39.2V22.5Z"
          fill="#FFFFFF"
        />
        {/* Deep indigo-navy heart */}
        <path
          d="M32 39.8C31.6 39.8 31.2 39.6 30.9 39.3L25.8 34.4C23.9 32.6 23.9 29.5 25.7 27.6C27.4 25.9 30.1 25.9 31.8 27.5L32 27.8L32.2 27.5C33.9 25.9 36.6 25.9 38.3 27.6C40.1 29.5 40.1 32.6 38.2 34.4L33.1 39.3C32.8 39.6 32.4 39.8 32 39.8Z"
          fill="#1E1B6D"
        />
        {/* Crisp white 4-point sparkle inside heart */}
        <path
          d="M32 29.2L33 32L35.8 33L33 34L32 36.8L31 34L28.2 33L31 32L32 29.2Z"
          fill="#FFFFFF"
        />
      </svg>

      {showWordmark && (
        <span className="relative inline-flex items-center px-1.5 py-0.5 leading-none">
          {/* Playful marker-bold accent dots & short curved strokes */}
          <svg
            aria-hidden="true"
            viewBox="0 0 150 42"
            fill="none"
            className="pointer-events-none absolute -inset-x-1 -inset-y-1 w-[calc(100%+8px)] h-[calc(100%+8px)]"
            preserveAspectRatio="none"
          >
            <path d="M5 12C7 7 11 5 16 4" stroke={accentStroke} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="3.5" cy="24" r="2.2" fill={dotFill} />
            <circle cx="48" cy="4" r="2.1" fill={dotFill} />
            <path d="M98 4C103 3 108 4 112 6.5" stroke={accentStroke} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M137 6C142 8 145 12 146 17" stroke={accentStroke} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="146" cy="28" r="2.1" fill={dotFill} />
            <path d="M62 38C68 40 76 40 83 38" stroke={accentStroke} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="28" cy="37" r="2" fill={dotFill} />
            <circle cx="122" cy="36.5" r="2" fill={dotFill} />
          </svg>
          <span
            className={`font-display font-extrabold tracking-[-0.03em] leading-none whitespace-nowrap ${
              size >= 44 ? 'text-[26px]' : size >= 34 ? 'text-[22px]' : 'text-[19px]'
            } ${
              isLight
                ? 'text-white'
                : 'bg-gradient-to-r from-[#7C3AED] via-[#5B21B6] to-[#0F1B3D] bg-clip-text text-transparent'
            }`}
          >
            Calistung
          </span>
        </span>
      )}
    </span>
  );
};
