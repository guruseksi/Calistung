import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { PairItem } from '../models/types';
import {
  buildConnectorBezier,
  getDerangedRightOrder,
  getMatchAccent,
  getSparkOffsets,
} from '../features/adaptive-learning/matching';
import { QuestionVisual } from './Illustrations';
import { playUiSound } from '../services/audio';

type Side = 'left' | 'right';

interface Point {
  x: number;
  y: number;
}

interface PinCoords {
  left: Record<string, Point>;
  right: Record<string, Point>;
}

interface DragState {
  side: Side;
  id: string;
  pointer: Point;
  hoverId: string | null;
}

interface MatchPairBoardProps {
  questionId: string;
  pairs: readonly PairItem[];
  soundEnabled: boolean;
  locked: boolean;
  onSubmitAnswer: (answer: string, meta?: { selfChecked?: boolean; isWrongAttempt?: boolean }) => void;
  onClearNudge?: () => void;
}

const SPARK_OFFSETS = getSparkOffsets(6, 18);

const ACCENT_CARD_CLASSES = [
  'bg-[#F3EEFF] border-[#7C3AED] text-[#3B0764] shadow-[0_6px_18px_rgba(124,58,237,0.12)]',
  'bg-[#ECFDF5] border-[#059669] text-[#064E3B] shadow-[0_6px_18px_rgba(5,150,105,0.12)]',
  'bg-[#EEF2FF] border-[#4F46E5] text-[#1E1B4B] shadow-[0_6px_18px_rgba(79,70,229,0.12)]',
  'bg-[#FFFBEB] border-[#D97706] text-[#78350F] shadow-[0_6px_18px_rgba(217,119,6,0.12)]',
  'bg-[#FDF2F8] border-[#DB2777] text-[#831843] shadow-[0_6px_18px_rgba(219,39,119,0.12)]',
] as const;

const ACCENT_PIN_CLASSES = [
  'bg-[#6D28D9] border-[#6D28D9] text-white',
  'bg-[#047857] border-[#047857] text-white',
  'bg-[#3730A3] border-[#3730A3] text-white',
  'bg-[#B45309] border-[#B45309] text-white',
  'bg-[#BE185D] border-[#BE185D] text-white',
] as const;

function getAccentCardClass(orderIdx: number): string {
  return ACCENT_CARD_CLASSES[orderIdx % ACCENT_CARD_CLASSES.length];
}

function getAccentPinClass(orderIdx: number): string {
  return ACCENT_PIN_CLASSES[orderIdx % ACCENT_PIN_CLASSES.length];
}

export const MatchPairBoard: React.FC<MatchPairBoardProps> = ({
  questionId,
  pairs,
  soundEnabled,
  locked,
  onSubmitAnswer,
  onClearNudge,
}) => {
  const shuffledRight = useMemo(
    () => getDerangedRightOrder(pairs, questionId),
    [pairs, questionId],
  );

  const [selected, setSelected] = useState<{ side: Side; id: string } | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<{ leftId: string; rightId: string } | null>(null);
  const [justMatchedId, setJustMatchedId] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [coords, setCoords] = useState<PinCoords>({ left: {}, right: {} });

  const boardRef = useRef<HTMLDivElement | null>(null);
  const leftPinRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const rightPinRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const suppressClickRef = useRef(false);
  const matchedIdsRef = useRef<string[]>([]);
  const wrongTimerRef = useRef<number | null>(null);
  const sparkTimerRef = useRef<number | null>(null);

  matchedIdsRef.current = matchedIds;

  useEffect(() => {
    setSelected(null);
    setMatchedIds([]);
    setWrongPair(null);
    setJustMatchedId(null);
    setDrag(null);
    if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    if (sparkTimerRef.current !== null) window.clearTimeout(sparkTimerRef.current);
  }, [questionId]);

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      if (sparkTimerRef.current !== null) window.clearTimeout(sparkTimerRef.current);
    };
  }, []);

  const measurePins = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const nextLeft: Record<string, Point> = {};
    const nextRight: Record<string, Point> = {};

    leftPinRefs.current.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      nextLeft[id] = {
        x: r.left - rect.left + r.width / 2,
        y: r.top - rect.top + r.height / 2,
      };
    });
    rightPinRefs.current.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      nextRight[id] = {
        x: r.left - rect.left + r.width / 2,
        y: r.top - rect.top + r.height / 2,
      };
    });

    setCoords({ left: nextLeft, right: nextRight });
  }, []);

  useLayoutEffect(() => {
    measurePins();
    const raf = window.requestAnimationFrame(measurePins);
    return () => window.cancelAnimationFrame(raf);
  }, [questionId, pairs.length, measurePins]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const handleResize = () => measurePins();
    window.addEventListener('resize', handleResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(handleResize);
      ro.observe(board);
    }
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(measurePins);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      ro?.disconnect();
    };
  }, [measurePins]);

  const attemptPair = useCallback(
    (leftId: string, rightId: string) => {
      if (locked) return;
      const current = matchedIdsRef.current;
      if (current.includes(leftId) || current.includes(rightId)) return;

      if (leftId === rightId) {
        const next = [...current, leftId];
        setMatchedIds(next);
        setSelected(null);
        setWrongPair(null);
        onClearNudge?.();
        setJustMatchedId(leftId);
        if (sparkTimerRef.current !== null) window.clearTimeout(sparkTimerRef.current);
        sparkTimerRef.current = window.setTimeout(() => setJustMatchedId(null), 640);
        if (soundEnabled && next.length < pairs.length) {
          playUiSound('pair_match');
        }
        window.requestAnimationFrame(measurePins);
        if (next.length === pairs.length) {
          onSubmitAnswer('__ALL_MATCHED__');
        }
      } else {
        setWrongPair({ leftId, rightId });
        setSelected(null);
        if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = window.setTimeout(() => setWrongPair(null), 460);
        onSubmitAnswer('__PAIR_MISMATCH__', { isWrongAttempt: true });
      }
    },
    [locked, measurePins, onClearNudge, onSubmitAnswer, pairs.length, soundEnabled],
  );

  const handleCardClick = (side: Side, id: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (locked || matchedIds.includes(id)) return;

    if (!selected) {
      if (soundEnabled) playUiSound('tap');
      setSelected({ side, id });
      setWrongPair(null);
      onClearNudge?.();
      return;
    }

    if (selected.side === side) {
      if (soundEnabled) playUiSound('tap');
      setSelected(selected.id === id ? null : { side, id });
      onClearNudge?.();
      return;
    }

    const leftId = side === 'left' ? id : selected.id;
    const rightId = side === 'right' ? id : selected.id;
    attemptPair(leftId, rightId);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>, side: Side, id: string) => {
    if (locked || matchedIds.includes(id)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const targetEl = e.target as HTMLElement | null;
    const startedOnPin = Boolean(targetEl?.closest('[data-match-pin="true"]'));
    // On touch devices, only initiate cable drag from the anchor pin so vertical scrolling stays smooth on cards
    if (e.pointerType === 'touch' && !startedOnPin) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    let moved = false;
    let activeHoverId: string | null = null;
    const oppositeSide: Side = side === 'left' ? 'right' : 'left';

    const updateDrag = (clientX: number, clientY: number) => {
      const board = boardRef.current;
      if (!board) return;
      const rect = board.getBoundingClientRect();
      const pointer = { x: clientX - rect.left, y: clientY - rect.top };

      let foundId: string | null = null;
      if (typeof document.elementsFromPoint === 'function') {
        const stack = document.elementsFromPoint(clientX, clientY);
        for (const el of stack) {
          const btn = (el as HTMLElement).closest?.('[data-match-side]') as HTMLElement | null;
          if (!btn) continue;
          const bSide = btn.getAttribute('data-match-side');
          const bId = btn.getAttribute('data-match-id');
          const bMatched = btn.getAttribute('data-matched') === 'true';
          if (bSide === oppositeSide && bId && !bMatched) {
            foundId = bId;
            break;
          }
        }
      }
      activeHoverId = foundId;
      setDrag({ side, id, pointer, hoverId: foundId });
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!moved && dist > 8) {
        moved = true;
        suppressClickRef.current = true;
        setSelected({ side, id });
        setWrongPair(null);
        onClearNudge?.();
        measurePins();
        if (soundEnabled) playUiSound('tap');
      }
      if (moved) {
        updateDrag(ev.clientX, ev.clientY);
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      if (moved) {
        const targetId = activeHoverId;
        setDrag(null);
        if (targetId) {
          const leftId = side === 'left' ? id : targetId;
          const rightId = side === 'right' ? id : targetId;
          attemptPair(leftId, rightId);
        }
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 40);
      }
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      setDrag(null);
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 40);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  const renderPreviewPath = () => {
    if (!drag) return null;
    const origin = drag.side === 'left' ? coords.left[drag.id] : coords.right[drag.id];
    if (!origin) return null;
    const snapped =
      drag.hoverId
        ? drag.side === 'left'
          ? coords.right[drag.hoverId]
          : coords.left[drag.hoverId]
        : null;
    const end = snapped ?? drag.pointer;
    const d = buildConnectorBezier(origin.x, origin.y, end.x, end.y);
    return (
      <g>
        <path
          d={d}
          fill="none"
          stroke="#A78BFA"
          strokeWidth={10}
          strokeOpacity={0.26}
          strokeLinecap="round"
        />
        <path
          d={d}
          fill="none"
          stroke={snapped ? '#5B21B6' : '#7C3AED'}
          strokeWidth={3.2}
          strokeDasharray="7 6"
          strokeLinecap="round"
          className="rt-match-cable-preview"
        />
        <circle
          cx={end.x}
          cy={end.y}
          r={snapped ? 6.5 : 5}
          fill={snapped ? '#5B21B6' : '#7C3AED'}
          stroke="#FFFFFF"
          strokeWidth={2}
        />
      </g>
    );
  };

  const renderCard = (item: PairItem, side: Side) => {
    const matchOrder = matchedIds.indexOf(item.id);
    const matched = matchOrder !== -1;
    const active = selected?.side === side && selected.id === item.id;
    const isDropHover = drag !== null && drag.side !== side && drag.hoverId === item.id;
    const isWaitingOpposite = selected !== null && selected.side !== side && !matched && !locked;
    const isWrong =
      wrongPair !== null &&
      ((side === 'left' && wrongPair.leftId === item.id) ||
        (side === 'right' && wrongPair.rightId === item.id));
    const isJustMatched = justMatchedId === item.id;

    const text = side === 'left' ? item.left : item.right;
    const visual = side === 'left' ? item.leftVisual : item.rightVisual;
    const isLeft = side === 'left';

    const stateClass = matched
      ? getAccentCardClass(matchOrder)
      : isWrong
        ? 'bg-[#FFFBEB] border-[#D97706] text-[#78350F] rt-match-shake shadow-[0_6px_16px_rgba(217,119,6,0.16)]'
        : active
          ? 'rt-border-beam bg-[#EFEAFF] border-[#6D28D9] text-[#0F1B3D] scale-[1.015] shadow-[0_10px_24px_rgba(109,40,217,0.18)]'
          : isDropHover
            ? 'bg-[#EFEAFF] border-[#6D28D9] border-dashed text-[#0F1B3D] scale-[1.02] shadow-[0_8px_20px_rgba(109,40,217,0.16)]'
            : isWaitingOpposite
              ? 'bg-white border-[#C4B5FD] text-[#0F1B3D] hover:border-[#6D28D9] hover:bg-[#FAF8FF] hover:-translate-y-0.5 shadow-[0_4px_14px_rgba(15,27,61,0.045)]'
              : 'bg-white border-[#DDD0FF] text-[#0F1B3D] hover:border-[#8B5CF6] hover:bg-[#FAF8FF] hover:-translate-y-0.5 shadow-[0_4px_14px_rgba(15,27,61,0.045)]';

    const pinClass = matched
      ? getAccentPinClass(matchOrder)
      : active || isDropHover
        ? 'bg-[#6D28D9] border-[#6D28D9] text-white scale-110'
        : isWrong
          ? 'bg-[#D97706] border-[#D97706] text-white'
          : isWaitingOpposite
            ? 'bg-[#EFEAFF] border-[#7C3AED] text-[#6D28D9]'
            : 'bg-white border-[#B9A7F5] text-[#6D28D9]';

    const setPinRef = (el: HTMLSpanElement | null) => {
      const map = isLeft ? leftPinRefs.current : rightPinRefs.current;
      if (el) map.set(item.id, el);
      else map.delete(item.id);
    };

    const accessibleText = text || visual?.label || `Pasangan ${item.id}`;

    return (
      <button
        key={`${side}-${item.id}`}
        type="button"
        disabled={matched || locked}
        data-match-side={side}
        data-match-id={item.id}
        data-matched={matched ? 'true' : 'false'}
        aria-pressed={active}
        aria-label={`${isLeft ? 'Kiri' : 'Kanan'}: ${accessibleText}${matched ? ' (sudah cocok)' : ''}`}
        onPointerDown={(e) => handlePointerDown(e, side, item.id)}
        onClick={() => handleCardClick(side, item.id)}
        className={`relative w-full h-full min-w-0 min-h-[60px] sm:min-h-[68px] rounded-2xl border-[1.75px] flex items-center select-none touch-pan-y cursor-pointer disabled:cursor-default transition-[transform,background-color,border-color,box-shadow] duration-150 ${
          isLeft
            ? 'pl-3 pr-5 sm:pl-4 sm:pr-6 py-2.5 sm:py-3 justify-start text-left'
            : 'pl-5 pr-3 sm:pl-6 sm:pr-4 py-2.5 sm:py-3 justify-end text-right'
        } ${stateClass} ${isJustMatched ? 'rt-match-pop' : ''}`}
      >
        <span
          className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 min-w-0 w-full [&_svg]:max-w-full [&_svg]:h-auto ${
            isLeft ? 'sm:justify-start' : 'sm:justify-end sm:flex-row-reverse'
          }`}
        >
          {visual && (
            <span className="shrink-0 flex items-center justify-center">
              <QuestionVisual spec={visual} compact />
            </span>
          )}
          {text && (
            <span
              className={`text-[14px] sm:text-[16px] font-extrabold leading-snug break-words min-w-0 ${
                isLeft ? 'text-center sm:text-left' : 'text-center sm:text-right'
              }`}
            >
              {text}
            </span>
          )}
        </span>

        <span
          ref={setPinRef}
          data-match-pin="true"
          aria-hidden="true"
          className={`absolute top-1/2 -translate-y-1/2 w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 flex items-center justify-center shadow-xs touch-none z-20 transition-transform duration-150 ${
            isLeft ? 'right-0 translate-x-1/2' : 'left-0 -translate-x-1/2'
          } ${pinClass}`}
        >
          {(active || isDropHover) && (
            <span className="absolute inset-0 rounded-full bg-[#7C3AED] rt-pin-pulse pointer-events-none" />
          )}
          {matched ? (
            <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3] relative z-10" />
          ) : (
            <span
              className={`w-1.5 h-1.5 rounded-full relative z-10 ${
                active || isDropHover ? 'bg-white' : 'bg-[#8B5CF6]/70'
              }`}
            />
          )}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-3" data-testid="match-pair-board" data-matched-count={matchedIds.length}>
      <div className="grid grid-cols-3 items-center px-1 text-xs text-ink-muted">
        <span className="font-bold text-[#0F1B3D]">Kiri</span>
        <span className="text-center font-mono font-semibold tabular-nums text-[#5B21B6]">
          {matchedIds.length} / {pairs.length} cocok
        </span>
        <span className="font-bold text-[#0F1B3D] text-right">Kanan</span>
      </div>

      <div ref={boardRef} className="relative py-1">
        {/* Filter-free SVG connector layer */}
        <svg
          data-testid="match-pair-svg"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full overflow-visible z-10"
        >
          {matchedIds.map((id, orderIdx) => {
            const p1 = coords.left[id];
            const p2 = coords.right[id];
            if (!p1 || !p2) return null;
            const accent = getMatchAccent(orderIdx);
            const d = buildConnectorBezier(p1.x, p1.y, p2.x, p2.y);
            const showSparks = justMatchedId === id;
            return (
              <g key={`cable-${id}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={accent.halo}
                  strokeWidth={11}
                  strokeOpacity={0.26}
                  strokeLinecap="round"
                />
                <path
                  d={d}
                  fill="none"
                  stroke={accent.stroke}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  pathLength={100}
                  className="rt-match-cable-draw"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  strokeOpacity={0.85}
                  strokeLinecap="round"
                  pathLength={100}
                  className="rt-match-cable-pulse"
                />
                {showSparks &&
                  [p1, p2].map((pt, pIdx) =>
                    SPARK_OFFSETS.map((off, sIdx) => (
                      <circle
                        key={`sp-${id}-${pIdx}-${sIdx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={2.8}
                        fill={sIdx % 2 === 0 ? accent.halo : '#F5C451'}
                        className="rt-match-spark"
                        style={
                          {
                            '--sx': `${off.dx}px`,
                            '--sy': `${off.dy}px`,
                          } as React.CSSProperties
                        }
                      />
                    )),
                  )}
              </g>
            );
          })}
          {renderPreviewPath()}
        </svg>

        <div
          className="grid grid-cols-2 gap-x-8 sm:gap-x-16 md:gap-x-24 gap-y-3 sm:gap-y-3.5 items-stretch relative z-10"
          role="group"
          aria-label="Papan mencocokkan kiri dan kanan"
        >
          {pairs.map((leftItem, idx) => (
            <React.Fragment key={`row-${leftItem.id}`}>
              {renderCard(leftItem, 'left')}
              {shuffledRight[idx] ? renderCard(shuffledRight[idx], 'right') : <div />}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
