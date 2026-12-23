import React from 'react';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { MagneticButton } from './MotionPrimitives';

export interface BackToMapButtonProps {
  onClick: () => void;
  variant?: 'header' | 'hero';
  label?: string;
  className?: string;
  disabled?: boolean;
}

const MiniMapPinIcon: React.FC<{ className?: string }> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    {/* Peta lipat 3 panel */}
    <path d="M2.5 6.8L8.2 4.6V17.4L2.5 19.6V6.8Z" fill="#EDE9FE" />
    <path d="M8.2 4.6L15.2 7.1V19.6L8.2 17.4V4.6Z" fill="#DDD6FE" />
    <path d="M15.2 7.1L21.5 4.8V17.6L15.2 19.6V7.1Z" fill="#F5F3FF" />
    {/* Garis lipatan halus */}
    <path d="M8.2 4.6V17.4M15.2 7.1V19.6" stroke="#7C3AED" strokeOpacity="0.35" strokeWidth="1" />
    {/* Rute jalan putus-putus */}
    <path
      d="M4.6 15.8C6.6 14.9 7.8 11.4 10.6 12C13 12.5 14 15.4 16.8 13.8"
      stroke="#5B21B6"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeDasharray="1.8 2.4"
    />
    {/* Pin emas tujuan */}
    <path
      d="M17.2 3.2C14.9 3.2 13.1 5 13.1 7.2C13.1 10.1 17.2 13.7 17.2 13.7C17.2 13.7 21.3 10.1 21.3 7.2C21.3 5 19.5 3.2 17.2 3.2Z"
      fill="#F5C451"
      stroke="#0F1B3D"
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    <circle cx="17.2" cy="7.2" r="1.55" fill="#0F1B3D" />
  </svg>
);

export const BackToMapButton: React.FC<BackToMapButtonProps> = ({
  onClick,
  variant = 'header',
  label,
  className = '',
  disabled = false,
}) => {
  if (variant === 'hero') {
    const text = label ?? 'Kembali ke Peta';
    return (
      <MagneticButton
        type="button"
        strength={6}
        shimmer
        disabled={disabled}
        onClick={onClick}
        aria-label={text}
        className={`group rt-map-back-hero rt-border-beam relative inline-flex items-center justify-center gap-2.5 sm:gap-3 h-[50px] px-4 sm:px-6 rounded-2xl bg-gradient-to-r from-[#0F1B3D] via-[#312E81] to-[#5B21B6] text-white border-[1.5px] border-[#C4B5FD]/60 shadow-[0_3px_0_#091026,0_10px_20px_rgba(49,46,129,0.24)] active:translate-y-[2px] active:shadow-[0_1px_0_#091026,0_3px_8px_rgba(49,46,129,0.2)] transition-[box-shadow,translate,border-color] duration-150 cursor-pointer select-none ${className}`}
      >
        <svg
          viewBox="0 0 260 52"
          fill="none"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
          aria-hidden="true"
        >
          <path
            d="M-8 38C42 10 88 52 138 22C186 -6 220 42 270 14"
            stroke="#DDD6FE"
            strokeWidth="2"
            strokeDasharray="4 6"
            strokeLinecap="round"
          />
          <circle cx="52" cy="24" r="3" fill="#F5C451" />
          <circle cx="204" cy="22" r="2.5" fill="#FDE68A" />
        </svg>

        <span className="relative z-10 w-8 h-8 rounded-xl bg-white/15 border border-white/25 inline-flex items-center justify-center transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105 shrink-0">
          <MiniMapPinIcon className="w-[19px] h-[19px]" />
        </span>
        <span className="relative z-10 font-display font-extrabold text-sm sm:text-[15px] tracking-[-0.01em] whitespace-nowrap">
          {text}
        </span>
        <ArrowRight
          className="relative z-10 w-4 h-4 text-[#FDE68A] transition-transform duration-150 group-hover:translate-x-1 shrink-0"
          strokeWidth={2.5}
          aria-hidden="true"
        />
      </MagneticButton>
    );
  }

  return (
    <MagneticButton
      type="button"
      strength={5}
      disabled={disabled}
      onClick={onClick}
      aria-label="Kembali ke peta belajar"
      title="Kembali ke peta belajar"
      className={`group rt-map-back-btn relative inline-flex items-center gap-1 sm:gap-2 h-[40px] sm:h-[42px] px-2 sm:pl-2 sm:pr-3.5 rounded-2xl bg-gradient-to-br from-[#0F1B3D] via-[#1E1B4B] to-[#4C1D95] text-white border border-[#C4B5FD]/55 hover:border-[#FDE68A]/70 shadow-[0_3px_0_#091026,0_8px_18px_rgba(15,27,61,0.18)] active:translate-y-[2px] active:shadow-[0_1px_0_#091026,0_3px_8px_rgba(15,27,61,0.2)] transition-[box-shadow,translate,border-color] duration-150 cursor-pointer shrink-0 select-none ${className}`}
    >
      <ChevronLeft
        className="w-4 h-4 text-[#DDD6FE] transition-transform duration-150 group-hover:-translate-x-0.5 shrink-0"
        strokeWidth={2.75}
        aria-hidden="true"
      />
      <span className="w-7 h-7 rounded-xl bg-white/15 border border-white/25 inline-flex items-center justify-center transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105 shrink-0">
        <MiniMapPinIcon className="w-[18px] h-[18px]" />
      </span>
      <span className="hidden sm:inline font-display font-extrabold text-[13px] tracking-[-0.01em] text-white whitespace-nowrap">
        {label ?? 'Peta'}
      </span>
    </MagneticButton>
  );
};
