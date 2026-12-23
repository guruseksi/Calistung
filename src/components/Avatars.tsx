import React, { useEffect, useState } from 'react';
import type { Gender } from '../models/types';
import { ARTWORK } from './ArtworkImage';

export interface AvatarOption {
  id: Gender;
  label: string;
  bg: string;
  border: string;
  fg: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  {
    id: 'boy',
    label: 'Laki-laki',
    bg: '#EAE3FF',
    border: '#C4B5FD',
    fg: '#0F1B3D',
  },
  {
    id: 'girl',
    label: 'Perempuan',
    bg: '#EFE6FF',
    border: '#C4B5FD',
    fg: '#2E1F6B',
  },
];

export function getDefaultAvatarId(gender?: Gender): Gender {
  return gender === 'girl' ? 'girl' : 'boy';
}

const EditorialStudentFallbackSvg: React.FC<{ isGirl: boolean }> = ({ isGirl }) => (
  <svg viewBox="0 0 64 64" className="w-full h-full block" aria-hidden="true">
    <rect width="64" height="64" fill={isGirl ? '#EFE6FF' : '#EAE3FF'} />
    {isGirl ? (
      <>
        <path d="M16 32 C16 17, 48 17, 48 32 L49 46 C49 49, 15 49, 15 46 Z" fill="#1E1B4B" />
        <path d="M19 25 C25 18, 39 18, 45 25" fill="none" stroke="#7C3AED" strokeWidth="3.5" strokeLinecap="round" />
        <ellipse cx="32" cy="31" rx="11.5" ry="12.5" fill="#E8B89A" />
        <path d="M20.5 27 C24 22, 31 20, 43.5 26 C41 19, 23 19, 20.5 27 Z" fill="#1E1B4B" />
        <circle cx="27.8" cy="31" r="1.4" fill="#0F1B3D" />
        <circle cx="36.2" cy="31" r="1.4" fill="#0F1B3D" />
        <path d="M28.5 36.2 Q32 39 35.5 36.2" fill="none" stroke="#9A5B44" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M10 64 C11 50, 20 45, 32 45 C44 45, 53 50, 54 64 Z" fill="#2E1F6B" />
        <path d="M25 45.5 L32 52 L39 45.5 L35.5 43.8 L32 47 L28.5 43.8 Z" fill="#FFFFFF" />
      </>
    ) : (
      <>
        <path d="M18 30 C18 16, 46 16, 46 30 L44 26 L20 26 Z" fill="#0F1B3D" />
        <ellipse cx="32" cy="31.5" rx="11.5" ry="12.5" fill="#E2AF8F" />
        <path d="M19.5 27 C22 18, 42 17, 44.5 27 C39 22.5, 25 22.5, 19.5 27 Z" fill="#0F1B3D" />
        <circle cx="27.8" cy="31.5" r="1.4" fill="#0F1B3D" />
        <circle cx="36.2" cy="31.5" r="1.4" fill="#0F1B3D" />
        <path d="M28.5 36.8 Q32 39.5 35.5 36.8" fill="none" stroke="#8F543E" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M9 64 C10 50, 20 45, 32 45 C44 45, 54 50, 55 64 Z" fill="#0F1B3D" />
        <path d="M25 45.5 L32 52 L39 45.5 L35.5 43.8 L32 47 L28.5 43.8 Z" fill="#FFFFFF" />
      </>
    )}
  </svg>
);

export const LearnerAvatar: React.FC<{
  avatarId: string;
  gender?: Gender;
  size?: number;
  className?: string;
}> = ({ avatarId, gender, size = 44, className = '' }) => {
  const isGirl = gender === 'girl' || (!gender && avatarId === 'girl');
  const src = isGirl ? ARTWORK.avatarGirl : ARTWORK.avatarBoy;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 border-2 border-[#C4B5FD] bg-[#EAE3FF] shadow-[0_2px_8px_rgba(15,27,61,0.1)] select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {failed ? (
        <EditorialStudentFallbackSvg isGirl={isGirl} />
      ) : (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-[50%_46%] scale-[1.24] select-none pointer-events-none"
        />
      )}
    </span>
  );
};
