import React from 'react';
import { Check, CheckCircle2, HelpCircle, Lightbulb } from 'lucide-react';
import type { VisualSpec } from '../models/types';
import { QuestionVisual } from './Illustrations';

export const ActivityCanvas: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`rt-card p-5 sm:p-8 rt-fade-in ${className}`}>{children}</div>
);

export const AnswerOption: React.FC<{
  label: string;
  selected?: boolean;
  state?: 'idle' | 'correct' | 'encourage_retry';
  disabled?: boolean;
  visual?: VisualSpec;
  onClick: () => void;
  large?: boolean;
}> = ({ label, selected = false, state = 'idle', disabled = false, visual, onClick, large = false }) => {
  const isHighlighted = state === 'correct' || selected;
  const toneClass =
    state === 'correct'
      ? 'border-[#047857] bg-[#ECFDF5] text-ink shadow-[0_2px_10px_rgba(4,120,87,0.14)]'
      : state === 'encourage_retry'
        ? 'border-[#D97706] bg-[#FFFBEB] text-ink'
        : selected
          ? 'border-[#6D28D9] bg-[#EFEAFF] text-ink shadow-[0_2px_10px_rgba(109,40,217,0.14)]'
          : 'border-[#E4DCFF] bg-white text-ink hover:border-[#A78BFA] hover:bg-[#FAF8FF]';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`rt-option-tile w-full text-left flex items-center gap-3.5 cursor-pointer ${
        large ? 'min-h-[64px] px-5 py-4 text-[18px] sm:text-[20px]' : 'min-h-[58px] px-4 py-3.5 text-[17px] sm:text-[18px]'
      } font-bold ${toneClass} disabled:cursor-default`}
    >
      {visual && (
        <span className="shrink-0">
          <QuestionVisual spec={visual} compact />
        </span>
      )}
      <span className="flex-1 break-words leading-snug">{label}</span>
      {state === 'encourage_retry' ? (
        <span
          aria-hidden="true"
          className="w-6 h-6 rounded-full bg-[#FEF3C7] text-[#B45309] inline-flex items-center justify-center shrink-0"
        >
          <HelpCircle className="w-4 h-4" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
            state === 'correct'
              ? 'bg-[#047857] text-white'
              : selected
                ? 'bg-[#0F1B3D] text-white'
                : 'border-[1.75px] border-[#C4B5FD] bg-transparent'
          }`}
        >
          {isHighlighted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </span>
      )}
    </button>
  );
};

export const FeedbackPanel: React.FC<{
  tone: 'correct' | 'encourage' | 'hint';
  title: string;
  message: string;
  detail?: string;
  showMascot?: boolean;
}> = ({ tone, title, message, detail }) => {
  const boxClass =
    tone === 'correct'
      ? 'bg-[#ECFDF5] border border-[#A7F3D0] text-ink'
      : tone === 'hint'
        ? 'bg-[#EFEAFF] border border-[#C4B5FD] text-ink'
        : 'bg-[#FFFBEB] border border-[#FDE68A] text-ink';

  const Icon = tone === 'correct' ? CheckCircle2 : tone === 'hint' ? Lightbulb : HelpCircle;
  const iconBg =
    tone === 'correct'
      ? 'bg-[#047857] text-white'
      : tone === 'hint'
        ? 'bg-[#0F1B3D] text-white'
        : 'bg-[#D97706] text-white';

  return (
    <div
      role={tone === 'correct' ? 'status' : 'region'}
      aria-live="polite"
      className={`rounded-2xl p-4 flex items-start gap-3.5 rt-fade-in ${boxClass}`}
    >
      <span className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 ${iconBg}`}>
        <Icon className="w-5 h-5" aria-hidden="true" />
      </span>
      <div className="space-y-1 min-w-0">
        <p className="font-display font-extrabold text-[17px] sm:text-lg text-ink leading-tight">{title}</p>
        <p className="text-[15px] sm:text-base text-ink leading-snug">{message}</p>
        {detail && <p className="text-ink-muted text-[14px] sm:text-[15px] pt-0.5 leading-snug">{detail}</p>}
      </div>
    </div>
  );
};
