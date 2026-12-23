import React from 'react';
import type { ObjectArtKey, VisualSpec } from '../models/types';

export const ObjectGlyph: React.FC<{
  objectKey: ObjectArtKey;
  size?: number;
  crossedOut?: boolean;
}> = ({ objectKey, size = 48, crossedOut = false }) => {
  return (
    <span className={`relative inline-flex items-center justify-center ${crossedOut ? 'opacity-45' : ''}`}>
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        {objectKey === 'mangga' && (
          <>
            <ellipse cx="32" cy="36" rx="16" ry="20" fill="#F59E0B" />
            <ellipse cx="26" cy="31" rx="5" ry="9" fill="#FDE68A" />
            <path d="M32 16c1-6 6-8 10-7" fill="none" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
            <path d="M32 16c-8-2-12-7-10-12 6 0 10 5 10 12Z" fill="#15803D" />
          </>
        )}
        {objectKey === 'apel' && (
          <>
            <circle cx="26" cy="37" r="15" fill="#DC2626" />
            <circle cx="38" cy="37" r="15" fill="#DC2626" />
            <ellipse cx="22" cy="32" rx="4" ry="7" fill="#FCA5A5" />
            <path d="M32 22V12" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M33 17c7-5 12-5 14 0-5 4-10 4-14 0Z" fill="#16A34A" />
          </>
        )}
        {objectKey === 'pisang' && (
          <path d="M16 42c10 10 28 8 34-12 1-4-3-8-6-5-3 10-13 14-24 10-4-1-7 4-4 7Z" fill="#FACC15" stroke="#CA8A04" strokeWidth="2.5" />
        )}
        {objectKey === 'bola' && (
          <>
            <circle cx="32" cy="32" r="21" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3" />
            <polygon points="32,20 42,27 38,39 26,39 22,27" fill="#0F766E" />
            <path d="M32 11v9M42 27l9-4M38 39l6 10M26 39l-6 10M22 27l-9-4" stroke="#1E293B" strokeWidth="2.2" />
          </>
        )}
        {objectKey === 'buku' && (
          <>
            <rect x="12" y="14" width="40" height="36" rx="5" fill="#0F766E" />
            <rect x="18" y="18" width="29" height="28" rx="2" fill="#FAF8F5" />
            <line x1="23" y1="26" x2="41" y2="26" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="23" y1="33" x2="38" y2="33" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="23" y1="40" x2="34" y2="40" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}
        {objectKey === 'bintang' && (
          <polygon points="32,8 39,23 55,25 43,36 46,52 32,44 18,52 21,36 9,25 25,23" fill="#EAB308" stroke="#A16207" strokeWidth="2.2" />
        )}
        {objectKey === 'daun' && (
          <>
            <path d="M14 50C14 26 28 12 52 12c0 24-14 38-38 38Z" fill="#16A34A" />
            <path d="M14 50L44 20" stroke="#DCFCE7" strokeWidth="3" strokeLinecap="round" />
          </>
        )}
        {objectKey === 'ikan' && (
          <>
            <ellipse cx="30" cy="32" rx="18" ry="11" fill="#0284C7" />
            <polygon points="46,32 56,22 56,42" fill="#0369A1" />
            <circle cx="20" cy="30" r="2.6" fill="#FFFFFF" />
            <path d="M28 24c3 5 3 11 0 16" fill="none" stroke="#BAE6FD" strokeWidth="2.2" />
          </>
        )}
        {objectKey === 'pensil' && (
          <>
            <polygon points="14,50 20,38 44,14 50,20 26,44" fill="#F59E0B" stroke="#92400E" strokeWidth="2" />
            <polygon points="14,50 20,38 26,44" fill="#FDE68A" />
            <polygon points="14,50 17,44 20,47" fill="#1E293B" />
            <rect x="44" y="11" width="9" height="9" rx="2" transform="rotate(45 48.5 15.5)" fill="#F87171" />
          </>
        )}
        {objectKey === 'kelereng' && (
          <>
            <circle cx="32" cy="32" r="20" fill="#0D9488" />
            <path d="M18 24c6 8 20 12 28 6" fill="none" stroke="#99F6E4" strokeWidth="4" strokeLinecap="round" />
            <circle cx="24" cy="22" r="5" fill="#FFFFFF" fillOpacity="0.6" />
          </>
        )}
        {objectKey === 'batik' && (
          <>
            <rect x="10" y="10" width="44" height="44" rx="6" fill="#78350F" />
            <circle cx="22" cy="22" r="7" fill="#FDE68A" />
            <circle cx="42" cy="22" r="7" fill="#FDE68A" />
            <circle cx="22" cy="42" r="7" fill="#FDE68A" />
            <circle cx="42" cy="42" r="7" fill="#FDE68A" />
            <circle cx="32" cy="32" r="5" fill="#F59E0B" />
          </>
        )}
        {objectKey === 'angklung' && (
          <>
            <rect x="12" y="14" width="40" height="5" rx="2" fill="#B45309" />
            <rect x="12" y="46" width="40" height="5" rx="2" fill="#B45309" />
            <rect x="20" y="16" width="8" height="32" rx="3" fill="#FDE68A" stroke="#92400E" strokeWidth="2" />
            <rect x="34" y="22" width="8" height="26" rx="3" fill="#FCD34D" stroke="#92400E" strokeWidth="2" />
          </>
        )}
        {objectKey === 'rumah' && (
          <>
            <polygon points="8,30 32,12 56,30" fill="#B45309" />
            <rect x="14" y="30" width="36" height="24" fill="#FAF8F5" stroke="#1E293B" strokeWidth="2.5" />
            <rect x="27" y="39" width="10" height="15" fill="#0F766E" />
          </>
        )}
        {(objectKey === 'perahu' || objectKey === 'sepeda' || objectKey === 'bus' || objectKey === 'gelas' || objectKey === 'koin' || objectKey === 'matahari' || objectKey === 'hujan' || objectKey === 'jam' || objectKey === 'uang' || objectKey === 'kotak') && (
          <>
            <rect x="10" y="14" width="44" height="36" rx="8" fill="#E6F4F1" stroke="#0F766E" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="10" fill="#0F766E" />
          </>
        )}
      </svg>
      {crossedOut && (
        <svg viewBox="0 0 64 64" width={size} height={size} className="absolute inset-0" aria-hidden="true">
          <line x1="12" y1="12" x2="52" y2="52" stroke="#B91C1C" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}
    </span>
  );
};

export const QuestionVisual: React.FC<{ spec: VisualSpec; compact?: boolean }> = ({ spec, compact = false }) => {
  if (spec.kind === 'object_single' && spec.objectKey) {
    return (
      <div className="inline-flex flex-col items-center gap-1.5">
        <ObjectGlyph objectKey={spec.objectKey} size={compact ? 42 : 68} />
        {spec.label && <span className="text-sm font-medium text-ink">{spec.label}</span>}
      </div>
    );
  }

  if (spec.kind === 'object_count' && spec.objectKey && typeof spec.count === 'number') {
    const items = Array.from({ length: spec.count });
    return (
      <div
        className="flex flex-wrap items-center justify-center gap-2 sm:gap-3"
        role="img"
        aria-label={`${spec.count} ${spec.label ?? spec.objectKey}`}
      >
        {items.map((_, idx) => (
          <ObjectGlyph key={idx} objectKey={spec.objectKey!} size={compact ? 26 : 48} />
        ))}
      </div>
    );
  }

  if (spec.kind === 'object_compare' && spec.objectKey) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl mx-auto">
        <div className="rt-subtle-panel p-4 flex flex-col items-center gap-3">
          <span className="text-sm font-semibold text-ink">{spec.label ?? 'Kiri'}</span>
          <div className="flex flex-wrap justify-center gap-2">
            {Array.from({ length: spec.count ?? 0 }).map((_, i) => (
              <ObjectGlyph key={i} objectKey={spec.objectKey!} size={38} />
            ))}
          </div>
        </div>
        <div className="rt-subtle-panel p-4 flex flex-col items-center gap-3">
          <span className="text-sm font-semibold text-ink">{spec.labelRight ?? 'Kanan'}</span>
          <div className="flex flex-wrap justify-center gap-2">
            {Array.from({ length: spec.countRight ?? 0 }).map((_, i) => (
              <ObjectGlyph key={i} objectKey={spec.objectKey!} size={38} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (spec.kind === 'rupiah' && spec.amounts) {
    const colorMap: Record<number, { bg: string; border: string; ink: string }> = {
      1000: { bg: '#FEF9C3', border: '#CA8A04', ink: '#713F12' },
      2000: { bg: '#F1F5F9', border: '#64748B', ink: '#1E293B' },
      5000: { bg: '#FFEDD5', border: '#C2410C', ink: '#7C2D12' },
      10000: { bg: '#F3E8FF', border: '#7E22CE', ink: '#581C87' },
      20000: { bg: '#DCFCE7', border: '#15803D', ink: '#14532D' },
    };
    return (
      <div className="flex flex-wrap items-center justify-center gap-3">
        {spec.amounts.map((amt, i) => {
          const style = colorMap[amt] ?? colorMap[2000];
          return (
            <div
              key={i}
              className="px-4 py-3 rounded-lg border-2 font-mono tabular-nums font-semibold text-base min-w-[116px] text-center"
              style={{ backgroundColor: style.bg, borderColor: style.border, color: style.ink }}
              aria-label={`Uang Rp${amt.toLocaleString('id-ID')}`}
            >
              Rp{amt.toLocaleString('id-ID')}
            </div>
          );
        })}
      </div>
    );
  }

  if (spec.kind === 'clock') {
    const h = (spec.hour ?? 9) % 12;
    const m = spec.minute ?? 0;
    const minuteAngle = m * 6;
    const hourAngle = h * 30 + m * 0.5;
    return (
      <div className="inline-flex flex-col items-center">
        <svg viewBox="0 0 160 160" width="144" height="144" role="img" aria-label={`Jam menunjukkan pukul ${spec.hour}.${String(m).padStart(2, '0')}`}>
          <circle cx="80" cy="80" r="72" fill="#FFFFFF" stroke="#1E293B" strokeWidth="4" />
          {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((num, idx) => {
            const rad = ((idx * 30 - 90) * Math.PI) / 180;
            const x = 80 + Math.cos(rad) * 54;
            const y = 80 + Math.sin(rad) * 54;
            return (
              <text key={num} x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="600" fill="#1E293B">
                {num}
              </text>
            );
          })}
          <line
            x1="80"
            y1="80"
            x2={80 + Math.sin((hourAngle * Math.PI) / 180) * 34}
            y2={80 - Math.cos((hourAngle * Math.PI) / 180) * 34}
            stroke="#0F172A"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="80"
            y1="80"
            x2={80 + Math.sin((minuteAngle * Math.PI) / 180) * 48}
            y2={80 - Math.cos((minuteAngle * Math.PI) / 180) * 48}
            stroke="#0F766E"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="80" cy="80" r="4.5" fill="#0F766E" />
        </svg>
      </div>
    );
  }

  if (spec.kind === 'fraction') {
    const num = spec.numerator ?? 1;
    const den = Math.max(2, spec.denominator ?? 4);
    const slices = Array.from({ length: den }).map((_, i) => {
      const startAngle = (i * 360) / den - 90;
      const endAngle = ((i + 1) * 360) / den - 90;
      const r = 56;
      const x1 = 64 + r * Math.cos((startAngle * Math.PI) / 180);
      const y1 = 64 + r * Math.sin((startAngle * Math.PI) / 180);
      const x2 = 64 + r * Math.cos((endAngle * Math.PI) / 180);
      const y2 = 64 + r * Math.sin((endAngle * Math.PI) / 180);
      const largeArc = 360 / den > 180 ? 1 : 0;
      const d = `M 64 64 L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      return <path key={i} d={d} fill={i < num ? '#0F766E' : '#E2E8F0'} stroke="#FFFFFF" strokeWidth="3" />;
    });
    return (
      <svg viewBox="0 0 128 128" width="128" height="128" role="img" aria-label={`Lingkaran terbagi ${den}, ${num} bagian diwarnai`}>
        {slices}
      </svg>
    );
  }

  if (spec.kind === 'place_value') {
    const tens = spec.tens ?? 0;
    const ones = spec.ones ?? 0;
    return (
      <div className="flex flex-wrap items-end justify-center gap-6 p-4 rt-subtle-panel">
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-end gap-2">
            {Array.from({ length: tens }).map((_, i) => (
              <div key={i} className="w-5 h-24 rounded-sm bg-accent border border-accent-hover flex flex-col justify-between p-0.5" aria-hidden="true">
                {Array.from({ length: 10 }).map((__, j) => (
                  <span key={j} className="block h-1.5 w-full bg-white/30" />
                ))}
              </div>
            ))}
          </div>
          <span className="text-xs font-medium text-ink-muted tabular-nums">{tens} puluhan</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-end gap-1.5 flex-wrap max-w-[120px] justify-center">
            {Array.from({ length: ones }).map((_, i) => (
              <div key={i} className="w-5 h-5 rounded-sm bg-reading border border-ink/20" aria-hidden="true" />
            ))}
          </div>
          <span className="text-xs font-medium text-ink-muted tabular-nums">{ones} satuan</span>
        </div>
      </div>
    );
  }

  if (spec.kind === 'schedule' && spec.rows) {
    return (
      <div className="w-full max-w-md mx-auto rt-card-flat overflow-hidden text-left">
        {spec.label && (
          <div className="px-4 py-2.5 bg-surface-subtle border-b border-border font-semibold text-sm text-ink">
            {spec.label}
          </div>
        )}
        <div className="divide-y divide-border">
          {spec.rows.map((row, idx) => (
            <div key={idx} className="flex items-center justify-between px-4 py-3 text-sm">
              <span className="font-medium text-ink">{row.label}</span>
              <span className="font-mono tabular-nums font-semibold text-accent">{row.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (spec.kind === 'bar_chart' && spec.bars) {
    const maxVal = Math.max(...spec.bars.map((b) => b.value), 1);
    return (
      <div className="w-full max-w-md mx-auto rt-subtle-panel p-4">
        {spec.label && <div className="text-sm font-semibold text-ink mb-4 text-center">{spec.label}</div>}
        <div className="flex items-end justify-around gap-4 h-36 pt-6">
          {spec.bars.map((bar) => {
            const pct = Math.round((bar.value / maxVal) * 100);
            return (
              <div key={bar.label} className="flex flex-col items-center justify-end h-full flex-1 gap-1.5">
                <span className="text-xs font-mono tabular-nums font-semibold text-ink">{bar.value}</span>
                <div className="w-full max-w-[48px] bg-accent rounded-t-md" style={{ height: `${Math.max(14, pct)}%` }} />
                <span className="text-xs text-ink-muted font-medium">{bar.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
};
