import React, { useState } from 'react';
import type { DomainId } from '../models/types';

export const ARTWORK = {
  appIcon: '/src/assets/images/calistung_app_icon_1797473728298.jpg',
  roadmapReading: '/src/assets/images/roadmap_calistung_reading_1797473731329.jpg',
  roadmapWriting: '/src/assets/images/roadmap_calistung_writing_1797473731478.jpg',
  roadmapNumeracy: '/src/assets/images/roadmap_calistung_numeracy_1797473731025.jpg',
  trophyBadge: '/src/assets/images/calistung_trophy_badge_1797473732267.jpg',
  avatarBoy: '/src/assets/images/avatar_student_boy_1797508243216.jpg',
  avatarGirl: '/src/assets/images/avatar_student_girl_1797508243476.jpg',
} as const;

export const ROADMAP_BG: Record<DomainId, string> = {
  reading: ARTWORK.roadmapReading,
  writing: ARTWORK.roadmapWriting,
  numeracy: ARTWORK.roadmapNumeracy,
};

export const DOMAIN_ARTWORK: Record<DomainId, string> = ROADMAP_BG;

export const DOMAIN_FALLBACK_BG: Record<DomainId, string> = {
  reading: 'bg-gradient-to-b from-[#ECE6FF] via-[#E1D7FF] to-[#D4C6FF]',
  writing: 'bg-gradient-to-b from-[#EEE8FF] via-[#E3D9FF] to-[#D6C9FF]',
  numeracy: 'bg-gradient-to-b from-[#EAE3FF] via-[#DFD4FF] to-[#D0C2FF]',
};

export const ArtworkImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'sync' | 'async';
  fetchPriority?: 'high' | 'low' | 'auto';
}> = ({
  src,
  alt,
  className = '',
  fallbackClassName = 'bg-gradient-to-b from-[#ECE6FF] via-[#E1D7FF] to-[#D4C6FF]',
  loading = 'eager',
  decoding = 'async',
  fetchPriority,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={!alt}
        className={`${fallbackClassName} ${className}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const TrophyIllustration: React.FC<{
  className?: string;
  alt?: string;
}> = ({ className = 'w-40 h-40', alt = 'Piala pencapaian belajar Calistung' }) => (
  <div
    className={`relative inline-flex items-center justify-center shrink-0 bg-transparent select-none ${className}`}
    role="img"
    aria-label={alt}
  >
    {/* Soft ambient golden halo behind transparent trophy */}
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-2 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.34)_0%,rgba(167,139,250,0.16)_46%,transparent_72%)] rt-trophy-halo"
    />
    <svg
      viewBox="0 0 180 180"
      className="relative z-10 w-full h-full overflow-visible rt-trophy-pop bg-transparent drop-shadow-[0_12px_20px_rgba(180,83,9,0.28)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rtGoldCup" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="32%" stopColor="#FBBF24" />
          <stop offset="70%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id="rtGoldRim" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="48%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="rtGoldHandle" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="rtBaseDark" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="100%" stopColor="#0F1B3D" />
        </linearGradient>
        <linearGradient id="rtSheen" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id="rtCupClip">
          <path d="M52 38 H128 L120 82 C117 103 105 116 90 118 C75 116 63 103 60 82 Z" />
        </clipPath>
      </defs>

      <g className="rt-trophy-float">
        {/* Left & Right sculptural handles */}
        <path
          d="M54 48 C30 48 26 78 52 88 C57 90 61 88 61 83 C61 79 58 77 54 75 C40 70 40 58 55 58 Z"
          fill="url(#rtGoldHandle)"
          stroke="#92400E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M126 48 C150 48 154 78 128 88 C123 90 119 88 119 83 C119 79 122 77 126 75 C140 70 140 58 125 58 Z"
          fill="url(#rtGoldHandle)"
          stroke="#92400E"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Pedestal stem */}
        <path
          d="M80 115 H100 L105 135 H75 Z"
          fill="url(#rtGoldCup)"
          stroke="#92400E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="70" y="131" width="40" height="8" rx="4" fill="url(#rtGoldRim)" stroke="#92400E" strokeWidth="1.8" />

        {/* Deep navy plaque base for crisp luxury contrast */}
        <path
          d="M56 139 H124 L130 156 C130.8 158.4 129 161 126.5 161 H53.5 C51 161 49.2 158.4 50 156 Z"
          fill="url(#rtBaseDark)"
          stroke="#0F1B3D"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="68" y="145" width="44" height="10" rx="3" fill="url(#rtGoldRim)" />

        {/* Main trophy cup body */}
        <path
          d="M52 38 H128 L120 82 C117 103 105 116 90 118 C75 116 63 103 60 82 Z"
          fill="url(#rtGoldCup)"
          stroke="#92400E"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Inner specular sheen sweep */}
        <g clipPath="url(#rtCupClip)">
          <rect
            x="-40"
            y="26"
            width="42"
            height="102"
            transform="skewX(-22)"
            fill="url(#rtSheen)"
            className="rt-trophy-shine"
          />
          <path d="M63 42 C63 72 68 96 76 112" stroke="#FFFBEB" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
        </g>

        {/* Top lip rim */}
        <rect x="46" y="32" width="88" height="11" rx="5.5" fill="url(#rtGoldRim)" stroke="#92400E" strokeWidth="2" />

        {/* Center violet-gold emblem medallion & star */}
        <circle cx="90" cy="76" r="16" fill="#0F1B3D" stroke="#FEF08A" strokeWidth="2.5" />
        <path
          d="M90 65 L93.2 71.8 L100.6 72.7 L95.1 77.8 L96.6 85 L90 81.4 L83.4 85 L84.9 77.8 L79.4 72.7 L86.8 71.8 Z"
          fill="#FDE047"
        />
      </g>

      {/* Floating sparkles orbiting transparently around the trophy */}
      <g className="rt-trophy-sparkle-a">
        <path d="M26 32 L29 41 L38 44 L29 47 L26 56 L23 47 L14 44 L23 41 Z" fill="#FBBF24" />
      </g>
      <g className="rt-trophy-sparkle-b">
        <path d="M154 28 L156.5 35 L164 37.5 L156.5 40 L154 47 L151.5 40 L144 37.5 L151.5 35 Z" fill="#7C3AED" />
      </g>
      <g className="rt-trophy-sparkle-c">
        <path d="M148 96 L150 102 L156 104 L150 106 L148 112 L146 106 L140 104 L146 102 Z" fill="#F59E0B" />
      </g>
      <circle cx="34" cy="108" r="3.5" fill="#A78BFA" className="rt-trophy-sparkle-b" />
      <circle cx="136" cy="20" r="3" fill="#FDE047" className="rt-trophy-sparkle-a" />
    </svg>
  </div>
);
