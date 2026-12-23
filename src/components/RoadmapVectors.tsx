import React from 'react';
import {
  BookOpen,
  BookText,
  Calculator,
  Check,
  Clock,
  Divide,
  Ear,
  FileCheck2,
  FilePenLine,
  FileText,
  Hash,
  Lightbulb,
  ListOrdered,
  Mail,
  MessageSquareText,
  PenLine,
  Pencil,
  PieChart,
  Scale,
  Shapes,
  Sparkles,
  Type,
  Volume2,
  WholeWord,
} from 'lucide-react';
import type { DomainId, GradeLevel } from '../models/types';

/** Top-bar golden 5-point star icon with deep navy/white crispness. */
export const HudStarIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" className={`${className} shrink-0`} aria-hidden="true">
    <path
      d="M14 2.8 L17.3 9.5 L24.6 10.6 C25.4 10.7 25.7 11.7 25.1 12.2 L19.8 17.4 L21.1 24.6 C21.2 25.4 20.4 26 19.7 25.6 L14 22.6 L8.3 25.6 C7.6 26 6.8 25.4 6.9 24.6 L8.2 17.4 L2.9 12.2 C2.3 11.7 2.6 10.7 3.4 10.6 L10.7 9.5 Z"
      fill="#F5C451"
      stroke="#0F1B3D"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

/** Top-bar compass icon in white/violet/navy palette. */
export const HudCompassIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" className={`${className} shrink-0`} aria-hidden="true">
    <circle cx="14" cy="14" r="11" fill="#FFFFFF" stroke="#0F1B3D" strokeWidth="1.8" />
    <path d="M18.6 9.4 L15.9 15.9 L12.1 12.1 Z" fill="#6D28D9" />
    <path d="M9.4 18.6 L12.1 12.1 L15.9 15.9 Z" fill="#C4B5FD" />
    <circle cx="14" cy="14" r="1.4" fill="#0F1B3D" />
  </svg>
);

/** Top-bar mastery diamond badge in lilac/navy/white palette. */
export const HudDiamondIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" className={`${className} shrink-0`} aria-hidden="true">
    <rect
      x="6.5"
      y="6.5"
      width="15"
      height="15"
      rx="3.2"
      transform="rotate(45 14 14)"
      fill="#7C3AED"
      stroke="#0F1B3D"
      strokeWidth="1.8"
    />
    <path d="M14 7.5 V20.5 M7.5 14 H20.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
    <circle cx="14" cy="14" r="2.1" fill="#FFFFFF" />
  </svg>
);

/** Sleek paper-plane / star-shuttle rider in lilac, white & navy atop the roadmap progress bar. */
export const RidingVehicleSvg: React.FC<{ domain: DomainId; className?: string }> = ({
  domain,
  className = 'w-9 h-7',
}) => {
  if (domain === 'writing') {
    return (
      <svg viewBox="0 0 40 28" className={className} aria-hidden="true">
        <g transform="translate(20 14) rotate(-18)">
          <rect x="-12" y="-4.5" width="20" height="9" rx="2.5" fill="#0F1B3D" />
          <rect x="-15" y="-4.5" width="4.5" height="9" rx="1.5" fill="#C4B5FD" />
          <rect x="-11" y="-4.5" width="2.2" height="9" fill="#F5C451" />
          <polygon points="8,-4.5 15.5,0 8,4.5" fill="#FFFFFF" stroke="#0F1B3D" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="13.5" cy="0" r="1.3" fill="#6D28D9" />
        </g>
      </svg>
    );
  }

  if (domain === 'numeracy') {
    return (
      <svg viewBox="0 0 40 28" className={className} aria-hidden="true">
        <path
          d="M6 15 C11 8 22 6 33 10 L35 14 L33 18 C22 22 11 20 6 15 Z"
          fill="#0F1B3D"
        />
        <path d="M10 15 C14 11 22 10 30 12.2" stroke="#C4B5FD" strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="14" r="3" fill="#FFFFFF" />
        <circle cx="24" cy="14" r="1.4" fill="#7C3AED" />
        <path d="M8 10 L13 11 L10 15 Z" fill="#7C3AED" />
        <path d="M8 18 L13 17 L10 15 Z" fill="#7C3AED" />
        <path d="M2.5 14 L7 12.2 L7 15.8 Z" fill="#F5C451" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 40 28" className={className} aria-hidden="true">
      <path d="M4 13.5 L34 6.5 L21 21.5 L16 15.5 Z" fill="#FFFFFF" stroke="#0F1B3D" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M34 6.5 L16 15.5 L18 22.5 L21 18" fill="#C4B5FD" stroke="#0F1B3D" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
};

/** Golden star badge with crisp white outline and earned star count (1, 2, or 3). */
export const StarBadgeSvg: React.FC<{ count: 1 | 2 | 3; className?: string }> = ({
  count,
  className = 'w-8 h-8',
}) => {
  const hasPos = /\b(absolute|fixed|sticky)\b/.test(className);
  return (
    <span className={`${hasPos ? '' : 'relative '}inline-flex items-center justify-center ${className}`} aria-hidden="true">
    <svg viewBox="0 0 32 32" className="w-full h-full drop-shadow-[0_2px_4px_rgba(15,27,61,0.22)]">
      <path
        d="M16 2.6 L20 10.6 L28.8 11.9 C29.8 12 30.2 13.2 29.4 13.9 L23.1 20.1 L24.6 28.8 C24.8 29.8 23.8 30.5 22.9 30 L16 26.4 L9.1 30 C8.2 30.5 7.2 29.8 7.4 28.8 L8.9 20.1 L2.6 13.9 C1.8 13.2 2.2 12 3.2 11.9 L12 10.6 Z"
        fill="#F5C451"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
      <span className="absolute inset-0 flex items-center justify-center pt-[2px] text-[12px] font-display font-extrabold text-[#0F1B3D] leading-none tabular-nums">
        {count}
      </span>
    </span>
  );
};

/** Crisp lilac-navy padlock for locked roadmap levels. */
export const PadlockSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <path
      d="M12.5 16 V11.5 C12.5 8.5 14.9 6 18 6 C21.1 6 23.5 8.5 23.5 11.5 V16"
      fill="none"
      stroke="#646D8A"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <rect x="8.5" y="15.5" width="19" height="15" rx="4" fill="#D5CCF0" />
    <path d="M8.5 25.2 H27.5 V26.5 C27.5 28.7 25.7 30.5 23.5 30.5 H12.5 C10.3 30.5 8.5 28.7 8.5 26.5 Z" fill="#B9ACE0" />
    <circle cx="18" cy="21.5" r="2" fill="#0F1B3D" />
    <rect x="17" y="22.3" width="2" height="3.6" rx="1" fill="#0F1B3D" />
  </svg>
);

/** Crisp circular grade badge for Kelas 1–6 SD in lilac/navy/white. */
export const GradeMedallion: React.FC<{ grade: GradeLevel; selected: boolean; size?: 'md' | 'sm' }> = ({
  grade,
  selected,
  size = 'md',
}) => {
  const wrapClass = size === 'sm' ? 'w-10 h-10 text-base' : 'w-12 h-12 text-lg';
  return (
    <span
      aria-hidden="true"
      className={`${wrapClass} rounded-2xl inline-flex items-center justify-center shrink-0 font-display font-extrabold tabular-nums transition-colors ${
        selected ? 'bg-[#0F1B3D] text-white' : 'bg-[#EFEAFF] text-[#0F1B3D]'
      }`}
    >
      {grade}
    </span>
  );
};

/** Circular medallion for Membaca, Menulis, Berhitung in lilac, white & navy. */
export const DomainMedallion: React.FC<{ domain: DomainId; selected?: boolean; size?: 'md' | 'sm' | 'lg' }> = ({
  domain,
  selected = true,
  size = 'md',
}) => {
  const wrapClass = size === 'lg' ? 'w-14 h-14' : size === 'sm' ? 'w-10 h-10' : 'w-12 h-12';
  const stroke = selected ? '#0F1B3D' : '#4B5575';
  const accent = selected ? '#7C3AED' : '#8B8EA8';
  const soft = selected ? '#DDD0FF' : '#E2E0EE';

  return (
    <span
      aria-hidden="true"
      className={`${wrapClass} rounded-2xl inline-flex items-center justify-center shrink-0 transition-colors ${
        selected ? 'bg-[#EDE9FE] border border-[#C4B5FD]' : 'bg-[#F3F1FA] border border-[#E4DCFF]'
      }`}
    >
      {domain === 'reading' && (
        <svg viewBox="0 0 36 36" className="w-7 h-7">
          <path d="M5 10 C5 8.6 6.1 7.6 7.5 7.8 L17.2 9.4 V27.5 L7 25.8 C5.8 25.6 5 24.6 5 23.4 Z" fill="#FFFFFF" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M31 10 C31 8.6 29.9 7.6 28.5 7.8 L18.8 9.4 V27.5 L29 25.8 C30.2 25.6 31 24.6 31 23.4 Z" fill="#FFFFFF" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M8.8 13 L14 13.9 M8.8 17.5 L14 18.4 M8.8 21.8 L13 22.5" stroke={soft} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22 13.9 L27.2 13 M22 18.4 L27.2 17.5" stroke={soft} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22 9 V15.2 L24 13.6 L26 15.2 V8.4 Z" fill={accent} />
        </svg>
      )}
      {domain === 'writing' && (
        <svg viewBox="0 0 36 36" className="w-7 h-7">
          <rect x="7" y="6" width="18" height="23" rx="3" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          <path d="M11 12.5 H21 M11 17 H20 M11 21.5 H16.5" stroke={soft} strokeWidth="2.2" strokeLinecap="round" />
          <g transform="translate(23 20) rotate(-42)">
            <rect x="-3" y="-9.5" width="6" height="14" rx="1.2" fill={accent} stroke={stroke} strokeWidth="1.8" />
            <polygon points="-3,4.5 3,4.5 0,10" fill="#FFFFFF" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="0" cy="8.5" r="1" fill={stroke} />
          </g>
        </svg>
      )}
      {domain === 'numeracy' && (
        <svg viewBox="0 0 36 36" className="w-7 h-7">
          <rect x="8.5" y="5.5" width="19" height="25" rx="3.8" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          <rect x="11.8" y="9" width="12.4" height="6" rx="1.6" fill={accent} />
          <circle cx="13.5" cy="19.2" r="1.7" fill={stroke} />
          <circle cx="18" cy="19.2" r="1.7" fill={stroke} />
          <circle cx="22.5" cy="19.2" r="1.7" fill="#A78BFA" />
          <circle cx="13.5" cy="24" r="1.7" fill={stroke} />
          <circle cx="18" cy="24" r="1.7" fill={stroke} />
          <rect x="20.8" y="22.3" width="3.4" height="3.4" rx="1" fill="#A78BFA" />
        </svg>
      )}
    </span>
  );
};

/** Clean radio selection card in lilac/white/navy. */
export const SelectionCard: React.FC<{
  selected: boolean;
  title: string;
  subtitle: string;
  meta?: string;
  medallion: React.ReactNode;
  onClick: () => void;
  className?: string;
  compact?: boolean;
}> = ({ selected, title, subtitle, meta, medallion, onClick, className = '', compact = false }) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    onClick={onClick}
    className={`rt-choice-card w-full text-left flex items-center gap-3.5 ${
      compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
    } ${selected ? 'rt-choice-card-active' : ''} ${className}`}
  >
    {medallion}
    <span className="flex-1 min-w-0">
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-display font-extrabold text-[15px] text-ink leading-snug block truncate">
          {title}
        </span>
        {meta && (
          <span className="text-[11px] font-mono font-semibold text-ink-muted tabular-nums shrink-0">
            {meta}
          </span>
        )}
      </span>
      <span className="text-xs text-ink-muted leading-snug block mt-0.5 line-clamp-2">
        {subtitle}
      </span>
    </span>
    <span
      aria-hidden="true"
      className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
        selected
          ? 'bg-[#0F1B3D] text-white'
          : 'border-[1.75px] border-[#C4B5FD] bg-transparent'
      }`}
    >
      {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
    </span>
  </button>
);

/** Crisp icon rendered inside unlocked/completed roadmap nodes across all 29 units. */
export const LessonNodeIcon: React.FC<{ unitId: string; className?: string }> = ({
  unitId,
  className = 'w-6 h-6 text-white',
}) => {
  const props = { className, strokeWidth: 2.2, 'aria-hidden': true as const };
  switch (unitId) {
    case 'read-a0':
      return <Ear {...props} />;
    case 'read-a1':
      return <Type {...props} />;
    case 'read-a2':
      return <Volume2 {...props} />;
    case 'read-a3':
      return <WholeWord {...props} />;
    case 'read-a4':
      return <MessageSquareText {...props} />;
    case 'read-a5':
      return <BookOpen {...props} />;
    case 'read-a6':
      return <BookText {...props} />;
    case 'read-a7':
      return <FileText {...props} />;
    case 'read-a8':
      return <FileCheck2 {...props} />;
    case 'read-a9':
      return <Lightbulb {...props} />;
    case 'read-a10':
      return <Sparkles {...props} />;
    case 'write-b0':
      return <Pencil {...props} />;
    case 'write-b1':
      return <Type {...props} />;
    case 'write-b2':
      return <WholeWord {...props} />;
    case 'write-b3':
      return <PenLine {...props} />;
    case 'write-b4':
      return <MessageSquareText {...props} />;
    case 'write-b5':
      return <FilePenLine {...props} />;
    case 'write-b6':
      return <FileCheck2 {...props} />;
    case 'write-b7':
      return <ListOrdered {...props} />;
    case 'write-b8':
      return <Mail {...props} />;
    case 'num-c0':
      return <Shapes {...props} />;
    case 'num-c1':
      return <Hash {...props} />;
    case 'num-c2':
      return <Calculator {...props} />;
    case 'num-c3':
      return <ListOrdered {...props} />;
    case 'num-c4':
      return <Divide {...props} />;
    case 'num-c5':
      return <PieChart {...props} />;
    case 'num-c6':
      return <Clock {...props} />;
    case 'num-c7':
      return <Shapes {...props} />;
    case 'num-c8':
      return <Scale {...props} />;
    default:
      if (unitId.startsWith('read-')) return <BookOpen {...props} />;
      if (unitId.startsWith('write-')) return <PenLine {...props} />;
      return <Calculator {...props} />;
  }
};
