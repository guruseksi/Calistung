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
}> = ({ className = 'w-36 h-36', alt = 'Piala pencapaian belajar Calistung' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`${className} inline-flex items-center justify-center rounded-full bg-[#EDE9FE] border-2 border-[#C4B5FD] text-[#5B21B6] font-display font-extrabold text-3xl`}
      >
        ★
      </span>
    );
  }

  return (
    <div className={`${className} overflow-hidden inline-flex items-center justify-center shrink-0`}>
      <img
        src={ARTWORK.trophyBadge}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain scale-[1.12] rt-mascot-blend select-none"
      />
    </div>
  );
};
