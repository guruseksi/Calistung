import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Delete, Eraser, Keyboard, PenTool, RotateCcw, Undo2 } from 'lucide-react';
import type { AgeMode, QuestionItem } from '../models/types';
import { getVisibleOptions } from '../features/adaptive-learning/engine';
import { AnswerOption } from './ActivityPrimitives';
import { ObjectGlyph, QuestionVisual } from './Illustrations';
import { MatchPairBoard } from './MatchPairBoard';
import { drawGuidedLetterStrokes, getLetterStrokes } from '../content/alphabetStrokes';
import { playUiSound } from '../services/audio';

interface ActivityProps {
  question: QuestionItem;
  ageMode: AgeMode;
  speechRate: number;
  soundEnabled: boolean;
  reducedOptions: boolean;
  locked: boolean;
  lastWrongOption?: string | null;
  shuffleSeed?: string;
  onSubmitAnswer: (answer: string, meta?: { selfChecked?: boolean; isWrongAttempt?: boolean }) => void;
  onClearNudge?: () => void;
}

export const InteractiveActivityRenderer: React.FC<ActivityProps> = (props) => {
  const { question } = props;

  switch (question.type) {
    case 'match_pair':
    case 'number_matching':
    case 'drag_drop':
      return <PairAndDragActivity {...props} />;
    case 'arrange_letters':
    case 'build_word':
      return <LetterBuilderActivity {...props} />;
    case 'trace_letter':
      return <TraceAndWriteActivity {...props} />;
    case 'number_line':
      return <NumberLineActivity {...props} />;
    case 'sort_group':
      return <SortGroupActivity {...props} />;
    default:
      return <ChoiceBasedActivity {...props} />;
  }
};

const ChoiceBasedActivity: React.FC<ActivityProps> = ({
  question,
  ageMode,
  reducedOptions,
  locked,
  lastWrongOption,
  shuffleSeed,
  onSubmitAnswer,
}) => {
  const [selected, setSelected] = useState<string | null>(null);
  const visibleOptions = useMemo(
    () => getVisibleOptions(question, reducedOptions, shuffleSeed ? `${question.id}::${shuffleSeed}` : undefined),
    [question, reducedOptions, shuffleSeed],
  );
  const isEarly = ageMode === 'early';
  const passage = ageMode === 'teen' && question.passageTeen ? question.passageTeen : question.passage;

  useEffect(() => {
    setSelected(null);
  }, [question.id, shuffleSeed]);

  return (
    <div className="space-y-5">
      {passage && (
        <div className="rt-subtle-panel p-4 sm:p-5 text-[18px] sm:text-xl leading-relaxed font-medium text-ink max-w-prose">
          {passage}
        </div>
      )}

      {question.type === 'listen_choose' && (
        <div className="rt-subtle-panel px-5 py-4">
          <p className="text-[18px] sm:text-xl font-bold text-ink text-center leading-snug">
            {question.transcript ?? question.audioText}
          </p>
        </div>
      )}

      {question.visual && (
        <div className="py-2 flex justify-center">
          <QuestionVisual spec={question.visual} />
        </div>
      )}

      {question.type === 'add_subtract' && question.mathConcrete && (
        <div className="rt-subtle-panel p-5 space-y-4">
          <p className="text-center font-mono text-[28px] sm:text-3xl font-bold text-ink tabular-nums">
            {question.mathConcrete.a} {question.mathConcrete.operator} {question.mathConcrete.b} = ?
          </p>
          {question.mathConcrete.operator === '+' ? (
            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="flex flex-wrap gap-2 justify-center p-3 bg-surface rounded-lg border border-border">
                {Array.from({ length: question.mathConcrete.a }).map((_, i) => (
                  <ObjectGlyph key={`a-${i}`} objectKey={question.mathConcrete!.objectKey} size={40} />
                ))}
              </div>
              <span className="text-2xl font-bold text-accent" aria-hidden="true">+</span>
              <div className="flex flex-wrap gap-2 justify-center p-3 bg-surface rounded-lg border border-border">
                {Array.from({ length: question.mathConcrete.b }).map((_, i) => (
                  <ObjectGlyph key={`b-${i}`} objectKey={question.mathConcrete!.objectKey} size={40} />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 justify-center p-3 bg-surface rounded-lg border border-border">
              {Array.from({ length: question.mathConcrete.a }).map((_, i) => (
                <ObjectGlyph
                  key={`s-${i}`}
                  objectKey={question.mathConcrete!.objectKey}
                  size={40}
                  crossedOut={i >= question.mathConcrete!.a - question.mathConcrete!.b}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {question.type === 'complete_sentence' && question.sentenceParts && (
        <div className="rt-subtle-panel p-5 text-center text-[20px] sm:text-2xl font-semibold leading-relaxed text-ink">
          <span>{question.sentenceParts.before}</span>{' '}
          <span className="inline-block min-w-[76px] px-3 py-0.5 mx-1 border-b-2 border-accent font-extrabold text-accent">
            {selected ? visibleOptions.find((o) => o.id === selected)?.label ?? '___' : '_____'}
          </span>{' '}
          <span>{question.sentenceParts.after}</span>
        </div>
      )}

      {reducedOptions && (question.options?.length ?? 0) > visibleOptions.length && (
        <p className="text-xs text-accent font-medium">
          Pilihan disederhanakan agar lebih mudah diamati.
        </p>
      )}

      <div className={`grid gap-3 ${visibleOptions.every((o) => o.visual) ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1'}`}>
        {visibleOptions.map((opt) => {
          const isWrong = lastWrongOption === opt.id && !locked;
          const isCorrectSelected = locked && (selected === opt.id || opt.id === question.correctAnswer);
          return (
            <AnswerOption
              key={opt.id}
              label={opt.label}
              visual={opt.visual}
              large={isEarly}
              selected={selected === opt.id}
              state={isCorrectSelected ? 'correct' : isWrong ? 'encourage_retry' : 'idle'}
              disabled={locked}
              onClick={() => {
                setSelected(opt.id);
                onSubmitAnswer(opt.id);
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

const PairAndDragActivity: React.FC<ActivityProps> = ({
  question,
  soundEnabled,
  locked,
  shuffleSeed,
  onSubmitAnswer,
  onClearNudge,
}) => (
  <MatchPairBoard
    questionId={shuffleSeed ? `${question.id}::${shuffleSeed}` : question.id}
    pairs={question.pairs ?? []}
    soundEnabled={soundEnabled}
    locked={locked}
    onSubmitAnswer={onSubmitAnswer}
    onClearNudge={onClearNudge}
  />
);

const LetterBuilderActivity: React.FC<ActivityProps> = ({
  question,
  soundEnabled,
  locked,
  shuffleSeed,
  onSubmitAnswer,
  onClearNudge,
}) => {
  const letters = question.letters ?? [];
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);

  useEffect(() => {
    setPickedIndices([]);
  }, [question.id, shuffleSeed]);

  const builtWord = pickedIndices.map((idx) => letters[idx]).join('');

  return (
    <div className="space-y-5">
      {question.visual && (
        <div className="flex justify-center">
          <QuestionVisual spec={question.visual} />
        </div>
      )}

      <div
        className="rt-subtle-panel p-5 min-h-[84px] flex flex-wrap items-center justify-center gap-2.5"
        aria-label="Hasil susunan huruf"
      >
        {letters.map((_, slotIdx) => {
          const pickedIdx = pickedIndices[slotIdx];
          const char = pickedIdx !== undefined ? letters[pickedIdx] : '';
          return (
            <span
              key={slotIdx}
              className={`w-12 h-14 sm:w-14 sm:h-16 rounded-lg border-2 flex items-center justify-center font-display text-[28px] sm:text-3xl font-extrabold ${
                char ? 'bg-surface border-accent text-ink' : 'border-dashed border-border-strong text-ink-muted/40'
              }`}
            >
              {char}
            </span>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5" role="group" aria-label="Keping huruf">
        {letters.map((ch, idx) => {
          const used = pickedIndices.includes(idx);
          return (
            <button
              key={`${ch}-${idx}`}
              type="button"
              disabled={used || locked}
              onClick={() => {
                if (soundEnabled) playUiSound('tap');
                setPickedIndices((prev) => [...prev, idx]);
                onClearNudge?.();
              }}
              aria-label={`Pilih huruf ${ch}`}
              className={`min-w-[54px] min-h-[56px] px-4 rounded-xl border-2 font-display text-[24px] sm:text-[26px] font-extrabold transition-colors ${
                used
                  ? 'bg-surface-subtle border-border text-ink-muted/35'
                  : 'bg-surface border-border-strong text-ink hover:border-accent hover:bg-accent-soft'
              }`}
            >
              {ch}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-2.5 pt-1">
        <button
          type="button"
          disabled={pickedIndices.length === 0 || locked}
          aria-label="Hapus satu huruf"
          title="Hapus satu"
          onClick={() => {
            if (soundEnabled) playUiSound('erase');
            setPickedIndices((prev) => prev.slice(0, -1));
            onClearNudge?.();
          }}
          className="rt-btn-secondary w-[44px] h-[44px] min-w-[44px] min-h-[44px] p-0 rounded-full inline-flex items-center justify-center"
        >
          <Delete className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={pickedIndices.length === 0 || locked}
          aria-label="Susun ulang huruf"
          title="Susun ulang"
          onClick={() => {
            if (soundEnabled) playUiSound('erase');
            setPickedIndices([]);
            onClearNudge?.();
          }}
          className="rt-btn-secondary w-[44px] h-[44px] min-w-[44px] min-h-[44px] p-0 rounded-full inline-flex items-center justify-center"
        >
          <RotateCcw className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={pickedIndices.length !== letters.length || locked}
          onClick={() => onSubmitAnswer(builtWord)}
          className="rt-btn-primary px-6 py-2.5 min-h-[44px] text-sm"
        >
          Periksa Kata
        </button>
      </div>
    </div>
  );
};

const INK_SWATCHES = [
  { id: 'navy', label: 'Tinta biru navy', color: '#0F1B3D' },
  { id: 'violet', label: 'Tinta ungu', color: '#5B21B6' },
  { id: 'emerald', label: 'Tinta hijau', color: '#047857' },
] as const;

interface NormalizedStroke {
  color: string;
  points: Array<{ x: number; y: number }>;
}

function drawStartDot(ctx: CanvasRenderingContext2D, x: number, y: number, arrowDx = 0, arrowDy = 0): void {
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(124, 58, 237, 0.2)';
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6D28D9';
  ctx.beginPath();
  ctx.arc(x, y, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  if (arrowDx !== 0 || arrowDy !== 0) {
    const angle = Math.atan2(arrowDy, arrowDx);
    const tipX = x + Math.cos(angle) * 26;
    const tipY = y + Math.sin(angle) * 26;
    ctx.translate(tipX, tipY);
    ctx.rotate(angle);
    ctx.fillStyle = '#6D28D9';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-4, -4.5);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function renderSmoothStroke(
  ctx: CanvasRenderingContext2D,
  stroke: NormalizedStroke,
  w: number,
  h: number,
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;
  const lineW = Math.max(5.5, Math.min(11, Math.min(w, h) * 0.025));

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x * w, pts[0].y * h, lineW / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x * w, pts[0].y * h);
  for (let i = 1; i < pts.length - 1; i++) {
    const currX = pts[i].x * w;
    const currY = pts[i].y * h;
    const nextX = pts[i + 1].x * w;
    const nextY = pts[i + 1].y * h;
    ctx.quadraticCurveTo(currX, currY, (currX + nextX) / 2, (currY + nextY) / 2);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x * w, last.y * h);
  ctx.stroke();
  ctx.restore();
}

const TraceAndWriteActivity: React.FC<ActivityProps> = ({
  question,
  soundEnabled,
  locked,
  onSubmitAnswer,
}) => {
  const target = question.traceTarget;
  const [mode, setMode] = useState<'canvas' | 'keyboard'>('canvas');
  const [inkColor, setInkColor] = useState<string>(INK_SWATCHES[0].color);
  const [typed, setTyped] = useState('');
  const [strokeCount, setStrokeCount] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<NormalizedStroke[]>([]);
  const activeStrokeRef = useRef<NormalizedStroke | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 4-line Indonesian elementary notebook grid (buku garis halus SD)
    const padX = Math.max(18, Math.round(w * 0.035));
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Soft subtle left margin rule
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.5)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padX, 0);
    ctx.lineTo(padX, h);
    ctx.stroke();

    // Ascender & descender
    ctx.strokeStyle = '#E4DCFF';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padX, h * 0.18);
    ctx.lineTo(w - padX, h * 0.18);
    ctx.moveTo(padX, h * 0.88);
    ctx.lineTo(w - padX, h * 0.88);
    ctx.stroke();

    // Dashed midline (x-height)
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(padX, h * 0.44);
    ctx.lineTo(w - padX, h * 0.44);
    ctx.stroke();

    // Strong baseline
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(109, 40, 217, 0.48)';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(padX, h * 0.72);
    ctx.lineTo(w - padX, h * 0.72);
    ctx.stroke();
    ctx.restore();

    // Tracing guide (aspect-ratio preserving)
    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = Math.max(4.5, Math.min(7, Math.min(w, h) * 0.017));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (target?.kind === 'line_h') {
      const x1 = w * 0.12;
      const x2 = w * 0.88;
      const cy = h * 0.57;
      ctx.beginPath();
      ctx.moveTo(x1, cy);
      ctx.lineTo(x2, cy);
      ctx.stroke();
      drawStartDot(ctx, x1, cy, 1, 0);
    } else if (target?.kind === 'line_v') {
      const cx = w * 0.5;
      const y1 = h * 0.2;
      const y2 = h * 0.82;
      ctx.beginPath();
      ctx.moveTo(cx, y1);
      ctx.lineTo(cx, y2);
      ctx.stroke();
      drawStartDot(ctx, cx, y1, 0, 1);
    } else if (target?.kind === 'curve') {
      const x1 = w * 0.15;
      const x2 = w * 0.85;
      const yBase = h * 0.72;
      const yPeak = h * 0.12;
      ctx.beginPath();
      ctx.moveTo(x1, yBase);
      ctx.quadraticCurveTo(w * 0.5, yPeak, x2, yBase);
      ctx.stroke();
      drawStartDot(ctx, x1, yBase, w * 0.35, yPeak - yBase);
    } else if (target?.kind === 'shape_circle') {
      const cx = w * 0.5;
      const cy = h * 0.53;
      const r = Math.min(w - padX * 4, h * 0.62) / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      drawStartDot(ctx, cx, cy - r, 1, 0.22);
    } else if (target?.symbol) {
      const symbol = target.symbol.trim();
      const guided = target.kind === 'letter' && symbol.length === 1 ? getLetterStrokes(symbol) : null;
      if (guided) {
        // Gambar ulang latar putih agar garis bantu & jalur huruf selalu sejajar presisi
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        drawGuidedLetterStrokes(ctx, guided, w, h, {
          drawLines: true,
          showGhost: true,
          showNumbers: true,
        });
      } else {
        ctx.setLineDash([]);
        const maxWidth = (w - padX * 2.6);
        const maxFont = symbol.length === 1 ? Math.min(h * 0.6, 224) : symbol.length <= 4 ? Math.min(h * 0.46, 168) : Math.min(h * 0.3, 108);
        let fontSize = maxFont;
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        const measured = ctx.measureText(symbol).width;
        if (measured > maxWidth && measured > 0) {
          fontSize = Math.max(22, Math.floor(fontSize * (maxWidth / measured)));
          ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        const baselineY = symbol.length <= 4 ? h * 0.72 : h * 0.58 + fontSize * 0.22;
        ctx.fillStyle = 'rgba(15, 27, 61, 0.13)';
        ctx.fillText(symbol, w / 2, baselineY);
        if (symbol.length <= 4) {
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = 'rgba(109, 40, 217, 0.24)';
          ctx.strokeText(symbol, w / 2, baselineY);
        }
      }
    }
    ctx.restore();

    // Replay all completed strokes + active stroke
    for (const s of strokesRef.current) {
      renderSmoothStroke(ctx, s, w, h);
    }
    if (activeStrokeRef.current) {
      renderSmoothStroke(ctx, activeStrokeRef.current, w, h);
    }
  }, [target?.kind, target?.symbol]);

  const syncCanvasSize = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const rect = container.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    sizeRef.current = { w: rect.width, h: rect.height };
    redraw();
  }, [redraw]);

  useEffect(() => {
    setTyped('');
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    if (mode === 'canvas') {
      requestAnimationFrame(syncCanvasSize);
    }
  }, [question.id, mode, syncCanvasSize]);

  useEffect(() => {
    if (mode !== 'canvas') return;
    const container = containerRef.current;
    if (!container) return;
    syncCanvasSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncCanvasSize());
    ro.observe(container);
    return () => ro.disconnect();
  }, [mode, syncCanvasSize]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (locked) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events may not carry an active pointerId
    }
    const pt = getNormalizedPoint(e);
    activeStrokeRef.current = { color: inkColor, points: [pt] };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active || locked) return;
    const pt = getNormalizedPoint(e);
    const prev = active.points[active.points.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.0025) {
      active.points.push(pt);
      redraw();
    }
  };

  const finishStroke = () => {
    const active = activeStrokeRef.current;
    if (!active) return;
    strokesRef.current = [...strokesRef.current, active];
    activeStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    if (soundEnabled) playUiSound('stroke');
    redraw();
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0 || locked) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    if (soundEnabled) playUiSound('erase');
    redraw();
  };

  const handleClear = () => {
    if (strokesRef.current.length === 0 && !activeStrokeRef.current) return;
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    if (soundEnabled) playUiSound('erase');
    redraw();
  };

  const useMultiline = Boolean(target?.allowFreeWrite || (target?.symbol?.length ?? 0) > 14);

  const modeSwitcher = (
    <div
      className="inline-flex p-1 bg-white rounded-full border border-[#D8CEFA]"
      role="tablist"
      aria-label="Cara menulis"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'canvas'}
        aria-label="Mode tulis"
        title="Mode tulis"
        onClick={() => {
          if (mode !== 'canvas' && soundEnabled) playUiSound('tap');
          setMode('canvas');
        }}
        className={`w-[38px] h-[38px] min-w-[38px] min-h-[38px] rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
          mode === 'canvas' ? 'bg-[#0F1B3D] text-white' : 'text-[#4B5575] hover:text-[#0F1B3D]'
        }`}
      >
        <PenTool className="w-4 h-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'keyboard'}
        aria-label="Mode ketik"
        title="Mode ketik"
        onClick={() => {
          if (mode !== 'keyboard' && soundEnabled) playUiSound('tap');
          setMode('keyboard');
        }}
        className={`w-[38px] h-[38px] min-w-[38px] min-h-[38px] rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
          mode === 'keyboard' ? 'bg-[#0F1B3D] text-white' : 'text-[#4B5575] hover:text-[#0F1B3D]'
        }`}
      >
        <Keyboard className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className="space-y-2.5">
      {target?.strokeHint && (
        <p className="text-xs sm:text-sm font-medium text-[#4B5575]">{target.strokeHint}</p>
      )}

      {mode === 'canvas' ? (
        <div className="space-y-3">
          <div
            ref={containerRef}
            className="w-full min-h-[320px] h-[50dvh] max-h-[470px] sm:h-[420px] lg:h-[445px] rounded-2xl border-2 border-[#C4B5FD] bg-white shadow-[0_8px_26px_rgba(15,27,61,0.06)] overflow-hidden relative"
          >
            <canvas
              ref={canvasRef}
              data-testid="tracing-canvas"
              aria-label={target?.guideLabel ?? 'Papan tulis latihan'}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className="w-full h-full touch-none cursor-crosshair block"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {modeSwitcher}
            <div className="inline-flex items-center gap-1 px-1.5" role="group" aria-label="Warna tinta">
              {INK_SWATCHES.map((swatch) => {
                const active = inkColor === swatch.color;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    aria-label={swatch.label}
                    title={swatch.label}
                    aria-pressed={active}
                    onClick={() => {
                      setInkColor(swatch.color);
                      if (soundEnabled) playUiSound('tap');
                    }}
                    className={`min-w-[36px] min-h-[36px] rounded-full inline-flex items-center justify-center transition-transform cursor-pointer ${
                      active ? 'ring-2 ring-offset-2 ring-[#6D28D9] scale-105' : 'hover:scale-105 opacity-85'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full border border-white/60 block shadow-xs"
                      style={{ backgroundColor: swatch.color }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleUndo}
              disabled={strokeCount === 0 || locked}
              aria-label="Urungkan goresan"
              title="Urungkan"
              className="rt-btn-secondary w-[44px] h-[44px] min-w-[44px] min-h-[44px] p-0 rounded-full inline-flex items-center justify-center"
            >
              <Undo2 className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={strokeCount === 0 || locked}
              aria-label="Hapus tulisan"
              title="Hapus semua"
              className="rt-btn-secondary w-[44px] h-[44px] min-w-[44px] min-h-[44px] p-0 rounded-full inline-flex items-center justify-center"
            >
              <Eraser className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={strokeCount === 0 || locked}
              onClick={() => onSubmitAnswer('__TRACED_SELF_CHECK__', { selfChecked: true })}
              className="rt-btn-primary px-6 py-2.5 min-h-[46px] text-sm inline-flex items-center gap-1.5 ml-auto"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{locked ? 'Tersimpan' : 'Selesai'}</span>
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!typed.trim()) return;
            if (target?.allowFreeWrite && typed.trim().length >= 4) {
              onSubmitAnswer('__TRACED_SELF_CHECK__', { selfChecked: true });
            } else {
              onSubmitAnswer(typed);
            }
          }}
          className="space-y-3"
        >
          <label htmlFor="writing-keyboard-input" className="block text-sm font-bold text-[#0F1B3D]">
            {target?.symbol ? (
              <>
                Contoh: <span className="text-[#5B21B6]">{target.symbol}</span>
              </>
            ) : (
              target?.guideLabel ?? 'Ketik tulisanmu'
            )}
          </label>
          {useMultiline ? (
            <textarea
              id="writing-keyboard-input"
              rows={4}
              value={typed}
              disabled={locked}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Ketik di sini..."
              className="w-full min-h-[168px] px-5 py-4 text-xl sm:text-2xl font-display font-bold leading-relaxed rounded-2xl border-2 border-[#C4B5FD] bg-white text-[#0F1B3D] focus:border-[#6D28D9] resize-y"
            />
          ) : (
            <input
              id="writing-keyboard-input"
              type="text"
              value={typed}
              disabled={locked}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={target?.symbol ?? 'Ketik di sini'}
              className="w-full min-h-[128px] px-5 py-4 text-2xl sm:text-3xl font-display font-bold text-center tracking-wide rounded-2xl border-2 border-[#C4B5FD] bg-white text-[#0F1B3D] focus:border-[#6D28D9]"
            />
          )}
          <div className="flex items-center justify-between gap-2">
            {modeSwitcher}
            <button
              type="submit"
              disabled={!typed.trim() || locked}
              className="rt-btn-primary px-6 py-2.5 min-h-[46px] text-sm"
            >
              {target?.allowFreeWrite ? 'Simpan' : 'Periksa'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

const NumberLineActivity: React.FC<ActivityProps> = ({ question, locked, onSubmitAnswer }) => {
  const spec = question.numberLine!;
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    setPicked(null);
  }, [question.id]);

  const numbers: number[] = [];
  for (let n = spec.min; n <= spec.max; n++) {
    numbers.push(n);
  }

  return (
    <div className="space-y-5">
      <div className="text-center">
        <p className="text-[26px] sm:text-3xl font-display font-extrabold text-ink tabular-nums">{spec.operationLabel}</p>
        {spec.jumpLabel && <p className="text-sm text-accent font-semibold mt-0.5">{spec.jumpLabel}</p>}
      </div>

      <div className="rt-subtle-panel p-4 overflow-x-auto">
        <div className="flex items-center justify-between gap-1.5 min-w-[340px]" role="group" aria-label="Garis bilangan">
          {numbers.map((n) => {
            const isStart = n === spec.start;
            const isPicked = picked === n;
            const isTargetLocked = locked && n === spec.target;
            return (
              <button
                key={n}
                type="button"
                disabled={locked}
                onClick={() => {
                  setPicked(n);
                  onSubmitAnswer(String(n));
                }}
                aria-label={`Angka ${n}${isStart ? ' (titik awal)' : ''}`}
                className={`flex-1 min-w-[42px] min-h-[54px] rounded-xl border font-mono tabular-nums text-[18px] font-extrabold flex flex-col items-center justify-center transition-colors ${
                  isTargetLocked
                    ? 'bg-success-soft border-success text-success'
                    : isPicked
                      ? 'bg-warm-soft border-warm text-warm'
                      : isStart
                        ? 'bg-accent-soft border-accent text-accent'
                        : 'bg-surface border-border-strong text-ink hover:border-accent'
                }`}
              >
                <span>{n}</span>
                {isStart && <span className="text-[11px] font-sans font-semibold leading-none">awal</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const SortGroupActivity: React.FC<ActivityProps> = ({
  question,
  soundEnabled,
  locked,
  shuffleSeed,
  onSubmitAnswer,
  onClearNudge,
}) => {
  const groups = question.sortGroups ?? [];
  const items = question.sortItems ?? [];
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [nudge, setNudge] = useState('');

  useEffect(() => {
    setSelectedItemId(null);
    setPlaced({});
    setNudge('');
  }, [question.id, shuffleSeed]);

  const unplaced = items.filter((i) => !placed[i.id]);

  const placeInto = (itemId: string, groupId: string) => {
    const item = items.find((i) => i.id === itemId);
    if (!item || locked) return;
    if (item.groupId === groupId) {
      const next = { ...placed, [itemId]: groupId };
      setPlaced(next);
      setSelectedItemId(null);
      setNudge('');
      onClearNudge?.();
      if (soundEnabled && Object.keys(next).length < items.length) playUiSound('select');
      if (Object.keys(next).length === items.length) {
        onSubmitAnswer('__ALL_MATCHED__');
      }
    } else {
      setNudge(`"${item.label}" belum cocok di kelompok itu.`);
      onSubmitAnswer('__SORT_MISMATCH__', { isWrongAttempt: true });
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-ink-muted">Ketuk atau seret ke kelompok yang tepat</p>
        <div className="flex flex-wrap gap-2.5 min-h-[56px] p-3 rt-subtle-panel">
          {unplaced.length === 0 ? (
            <span className="text-sm text-success font-medium self-center">Semua sudah masuk.</span>
          ) : (
            unplaced.map((item) => {
              const active = selectedItemId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  draggable={!locked}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', item.id);
                    setSelectedItemId(item.id);
                    setNudge('');
                    onClearNudge?.();
                  }}
                  onClick={() => {
                    if (soundEnabled) playUiSound('tap');
                    setSelectedItemId(active ? null : item.id);
                    setNudge('');
                    onClearNudge?.();
                  }}
                  aria-pressed={active}
                  className={`min-h-[50px] px-4 py-2.5 rounded-xl border font-bold text-[16px] sm:text-[17px] inline-flex items-center gap-2 transition-colors ${
                    active
                      ? 'bg-accent-soft border-accent ring-2 ring-accent text-ink'
                      : 'bg-surface border-border-strong text-ink hover:bg-surface-subtle'
                  }`}
                >
                  {item.visual && <QuestionVisual spec={item.visual} compact />}
                  <span>{item.label}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {groups.map((g) => {
          const groupItems = items.filter((i) => placed[i.id] === g.id);
          return (
            <button
              key={g.id}
              type="button"
              disabled={locked}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.getData('text/plain') || selectedItemId;
                if (dropped) placeInto(dropped, g.id);
              }}
              onClick={() => {
                if (selectedItemId) placeInto(selectedItemId, g.id);
                else setNudge('Pilih dulu satu item di atas.');
              }}
              className={`min-h-[124px] p-4 rounded-xl border-2 text-left flex flex-col gap-3 transition-colors ${
                selectedItemId
                  ? 'border-dashed border-accent bg-accent-soft/40 hover:bg-accent-soft/70'
                  : 'border-border bg-surface'
              }`}
            >
              <span className="text-[16px] sm:text-[17px] font-extrabold text-ink">{g.label}</span>
              <div className="flex flex-wrap gap-2">
                {groupItems.map((gi) => (
                  <span key={gi.id} className="inline-flex items-center gap-1.5 text-sm text-success font-medium">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{gi.label}</span>
                  </span>
                ))}
                {groupItems.length === 0 && (
                  <span className="text-xs text-ink-muted">Letakkan di sini</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {nudge && <p className="text-sm text-warm font-medium">{nudge}</p>}
    </div>
  );
};
