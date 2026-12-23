import React from 'react';
import { ArrowRight, BookOpen, Calculator, Check, Lock, PenLine, Play, Trophy } from 'lucide-react';
import {
  DOMAIN_LABELS,
  type AgeMode,
  type DomainId,
  type LearningUnit,
  type MasteryStatus,
  type UnitProgress,
} from '../models/types';
import { ProgressIndicator, StatusLabel } from './CommonUI';

export function domainIcon(domain: DomainId, className = 'w-5 h-5') {
  if (domain === 'reading') return <BookOpen className={className} aria-hidden="true" />;
  if (domain === 'writing') return <PenLine className={className} aria-hidden="true" />;
  return <Calculator className={className} aria-hidden="true" />;
}

export function domainToneClasses(domain: DomainId) {
  if (domain === 'reading') {
    return {
      text: 'text-[#5B21B6]',
      soft: 'bg-[#EDE9FE]',
      solid: 'bg-[#6D28D9] text-white',
      border: 'border-[#C4B5FD]',
    };
  }
  if (domain === 'writing') {
    return {
      text: 'text-[#0F1B3D]',
      soft: 'bg-[#E8E2FF]',
      solid: 'bg-[#0F1B3D] text-white',
      border: 'border-[#A78BFA]',
    };
  }
  return {
    text: 'text-[#312E81]',
    soft: 'bg-[#E6E4FF]',
    solid: 'bg-[#312E81] text-white',
    border: 'border-[#C4B5FD]',
  };
}

export const LearningCard: React.FC<{
  title: string;
  subtitle?: string;
  kicker?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, kicker, action, children, className = '' }) => (
  <section className={`rt-card p-5 sm:p-6 ${className}`}>
    {kicker && <p className="text-xs font-semibold text-accent-text mb-1">{kicker}</p>}
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
      <div>
        <h2 className="text-lg font-extrabold text-ink">{title}</h2>
        {subtitle && <p className="text-sm text-ink-muted mt-0.5 max-w-2xl">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    {children && <div className="mt-4">{children}</div>}
  </section>
);

export const SkillProgressCard: React.FC<{
  domain: DomainId;
  mastered: number;
  started: number;
  total: number;
  onOpen: () => void;
}> = ({ domain, mastered, total, onOpen }) => {
  const tone = domainToneClasses(domain);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="rt-card p-4 sm:p-5 text-left w-full flex flex-col gap-3 hover:border-[#A78BFA] transition-colors group cursor-pointer"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`w-9 h-9 rounded-xl ${tone.soft} ${tone.text} inline-flex items-center justify-center shrink-0`}>
            {domainIcon(domain, 'w-5 h-5')}
          </span>
          <h3 className="text-base font-extrabold text-ink truncate">{DOMAIN_LABELS[domain]}</h3>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-ink-muted tabular-nums shrink-0">
          <span>{mastered}/{total}</span>
          <ArrowRight className="w-4 h-4 text-ink-muted group-hover:translate-x-0.5 group-hover:text-[#6D28D9] transition-all" aria-hidden="true" />
        </span>
      </div>
      <ProgressIndicator value={mastered} max={total} tone="accent" showPercent={false} size="sm" />
    </button>
  );
};

export const LessonCard: React.FC<{
  unit: LearningUnit;
  ageMode: AgeMode;
  progress?: UnitProgress;
  unlocked: boolean;
  onStart: () => void;
  actionLabel?: string;
}> = ({ unit, ageMode, progress, unlocked, onStart, actionLabel }) => {
  const title = ageMode === 'teen' && unit.titleTeen ? unit.titleTeen : unit.title;
  const status: MasteryStatus = progress?.status ?? 'not_started';

  return (
    <article
      className={`rt-card p-4 flex items-center justify-between gap-3.5 ${
        !unlocked ? 'opacity-65 bg-[#F6F3FF] shadow-none' : ''
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <span
          className={`w-11 h-11 rounded-full inline-flex items-center justify-center font-display font-extrabold text-xs shrink-0 ${
            status === 'mastered'
              ? 'bg-[#047857] text-white'
              : unlocked
                ? 'bg-[#0F1B3D] text-white'
                : 'bg-[#EAE2FF] text-[#646D8A]'
          }`}
          aria-hidden="true"
        >
          {status === 'mastered' ? <Check className="w-5 h-5 stroke-[2.6]" /> : unlocked ? unit.level : <Lock className="w-4 h-4" />}
        </span>

        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-ink leading-snug line-clamp-2">{title}</h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted mt-0.5">
            <span className="font-mono font-medium tabular-nums">{unit.estimatedMinutes} mnt</span>
            <span aria-hidden="true">·</span>
            {unlocked ? <StatusLabel status={status} /> : <span>Terkunci</span>}
          </div>
        </div>
      </div>

      {unlocked ? (
        <button
          type="button"
          onClick={onStart}
          className={`${
            status === 'mastered' ? 'rt-btn-secondary' : 'rt-btn-primary'
          } px-4 py-2 min-h-[42px] text-xs sm:text-sm shrink-0 whitespace-nowrap inline-flex items-center gap-1.5`}
        >
          <span>{actionLabel ?? (status === 'mastered' ? 'Ulangi' : 'Mulai')}</span>
          <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
        </button>
      ) : (
        <span className="text-xs font-semibold text-ink-muted shrink-0 pr-1">Terkunci</span>
      )}
    </article>
  );
};

export const ParentDashboardCard: React.FC<{
  label: string;
  value: string | number;
  helper?: string;
}> = ({ label, value, helper }) => (
  <div className="rt-card-flat p-4 sm:p-5">
    <p className="text-xs font-medium text-ink-muted">{label}</p>
    <p className="text-2xl sm:text-3xl font-bold font-display text-ink mt-1 tabular-nums">{value}</p>
    {helper && <p className="text-xs text-ink-muted mt-1">{helper}</p>}
  </div>
);

export const AchievementCard: React.FC<{
  title: string;
  description: string;
  earned: boolean;
}> = ({ title, description, earned }) => (
  <div className={`rt-card-flat p-3.5 flex items-center gap-3 ${earned ? 'bg-[#EFEAFF] border-[#C4B5FD]' : 'bg-[#F6F3FF] opacity-75'}`}>
    <span
      className={`w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 ${
        earned ? 'bg-[#0F1B3D] text-[#F5C451]' : 'bg-white text-ink-muted'
      }`}
      aria-hidden="true"
    >
      {earned ? <Trophy className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
    </span>
    <div className="min-w-0">
      <h4 className="text-sm font-display font-bold text-ink truncate">{title}</h4>
      <p className="text-xs text-ink-muted truncate">{description}</p>
    </div>
  </div>
);
