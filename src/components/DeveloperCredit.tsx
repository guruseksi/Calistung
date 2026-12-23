import React from 'react';
import { Code2 } from 'lucide-react';

export interface DeveloperCreditProps {
  variant?: 'footer' | 'card';
  className?: string;
}

interface GlyphVector {
  ch: string;
  ix: string;
  iy: string;
  ir: string;
  ox: string;
  oy: string;
  or: string;
}

const AUTHOR_NAME = 'Andika Faris';

// Deterministic multi-directional entrance/exit vectors so letters fly in & out
// smoothly from all sides (top, bottom, left, right, diagonals) without randomness flicker.
const DIRECTION_PRESETS: Array<{ ix: string; iy: string; ir: string; ox: string; oy: string; or: string }> = [
  { ix: '-26px', iy: '-18px', ir: '-22deg', ox: '24px', oy: '-16px', or: '18deg' },
  { ix: '0px', iy: '-28px', ir: '14deg', ox: '-16px', oy: '24px', or: '-20deg' },
  { ix: '26px', iy: '-16px', ir: '20deg', ox: '-22px', oy: '-18px', or: '-16deg' },
  { ix: '-28px', iy: '8px', ir: '-18deg', ox: '20px', oy: '20px', or: '22deg' },
  { ix: '18px', iy: '26px', ir: '16deg', ox: '26px', oy: '-12px', or: '-18deg' },
  { ix: '-14px', iy: '26px', ir: '-15deg', ox: '-24px', oy: '18px', or: '16deg' },
  { ix: '28px', iy: '4px', ir: '22deg', ox: '-18px', oy: '-24px', or: '-22deg' },
  { ix: '-20px', iy: '-24px', ir: '-12deg', ox: '26px', oy: '12px', or: '14deg' },
  { ix: '10px', iy: '-26px', ir: '18deg', ox: '-26px', oy: '10px', or: '-14deg' },
  { ix: '-24px', iy: '18px', ir: '-20deg', ox: '14px', oy: '-26px', or: '20deg' },
  { ix: '24px', iy: '20px', ir: '15deg', ox: '-14px', oy: '26px', or: '-18deg' },
  { ix: '22px', iy: '-22px', ir: '-16deg', ox: '22px', oy: '22px', or: '24deg' },
];

const LABEL_GLYPHS: GlyphVector[] = Array.from('dibuat oleh').map((ch, idx) => {
  const d = DIRECTION_PRESETS[(idx * 3 + 2) % DIRECTION_PRESETS.length];
  return { ch, ...d };
});

const NAME_GLYPHS: GlyphVector[] = Array.from(AUTHOR_NAME).map((ch, idx) => {
  const d = DIRECTION_PRESETS[(idx * 5 + 1) % DIRECTION_PRESETS.length];
  return { ch, ...d };
});

const AnimatedGlyphRun: React.FC<{
  glyphs: GlyphVector[];
  baseIndex: number;
  className: string;
}> = ({ glyphs, baseIndex, className }) => (
  <span className="inline-flex items-baseline" aria-hidden="true">
    {glyphs.map((g, i) => {
      if (g.ch === ' ') {
        return <span key={`${baseIndex}-sp-${i}`} className="inline-block w-[0.28em]" />;
      }
      const style = {
        ['--rt-ix' as string]: g.ix,
        ['--rt-iy' as string]: g.iy,
        ['--rt-ir' as string]: g.ir,
        ['--rt-ox' as string]: g.ox,
        ['--rt-oy' as string]: g.oy,
        ['--rt-or' as string]: g.or,
        animationDelay: `${((baseIndex + i) * 0.038).toFixed(3)}s`,
      } as React.CSSProperties;
      return (
        <span key={`${baseIndex}-${i}`} className={`rt-credit-glyph ${className}`} style={style}>
          {g.ch}
        </span>
      );
    })}
  </span>
);

/**
 * Modern minimalist "dibuat oleh Andika Faris" credit.
 * Footer variant is transparent (no white card/background) with smooth
 * multi-directional per-letter fly-in and graceful fly-out choreography.
 */
export const DeveloperCredit: React.FC<DeveloperCreditProps> = ({
  variant = 'footer',
  className = '',
}) => {
  if (variant === 'card') {
    return (
      <div
        className={`rt-dev-card group relative overflow-hidden rounded-2xl p-[1.5px] ${className}`}
        aria-label={`dibuat oleh ${AUTHOR_NAME}`}
      >
        <div className="relative flex items-center justify-between gap-3 rounded-[14.5px] bg-white/95 px-4 py-3.5 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="relative w-11 h-11 rounded-full bg-gradient-to-br from-[#0F1B3D] via-[#4C1D95] to-[#7C3AED] text-white inline-flex items-center justify-center font-display font-extrabold text-sm tracking-tight shadow-[0_6px_16px_rgba(91,33,182,0.28)] shrink-0"
            >
              AF
              <span className="rt-dev-dot absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#34D399] ring-2 ring-white" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5B21B6]">
                dibuat oleh
              </p>
              <p className="font-display font-extrabold text-lg leading-tight truncate">
                <AnimatedGlyphRun
                  glyphs={NAME_GLYPHS}
                  baseIndex={0}
                  className="text-[#0F1B3D]"
                />
                <span className="sr-only">{AUTHOR_NAME}</span>
              </p>
            </div>
          </div>

          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-full bg-[#F3EEFF] border border-[#DDD0FF] text-[#5B21B6] inline-flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-6"
          >
            <Code2 className="w-4 h-4" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <footer
      className={`no-print w-full flex items-center justify-center px-3 py-2 ${className}`}
      aria-label={`dibuat oleh ${AUTHOR_NAME}`}
    >
      <div className="inline-flex items-baseline gap-1.5 select-none">
        <span className="sr-only">{`dibuat oleh ${AUTHOR_NAME}`}</span>
        <AnimatedGlyphRun
          glyphs={LABEL_GLYPHS}
          baseIndex={0}
          className="text-[11px] sm:text-xs font-medium tracking-[0.02em] text-[#4B5575]"
        />
        <AnimatedGlyphRun
          glyphs={NAME_GLYPHS}
          baseIndex={LABEL_GLYPHS.length + 1}
          className="font-display font-extrabold text-[13px] sm:text-[14px] tracking-tight text-[#4C1D95]"
        />
      </div>
    </footer>
  );
};
