import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  computeStrokeCoverage,
  drawGuidedLetterStrokes,
  getLetterStrokes,
  type StrokePolyline,
} from '../content/alphabetStrokes';
import { playUiSound } from '../services/audio';

export interface LetterTracingCanvasHandle {
  clear: () => void;
  undo: () => void;
}

export interface LetterTracingStats {
  strokeCount: number;
  coverage: number;
}

interface LetterTracingCanvasProps {
  char: string;
  inkColor: string;
  showGuide: boolean;
  replayTrigger: number;
  soundEnabled: boolean;
  locked?: boolean;
  onStrokeChange: (stats: LetterTracingStats) => void;
}

interface ColoredStroke {
  points: StrokePolyline;
  color: string;
}

function isReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.getAttribute('data-motion') === 'reduced') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const LetterTracingCanvas = forwardRef<LetterTracingCanvasHandle, LetterTracingCanvasProps>(
  ({ char, inkColor, showGuide, replayTrigger, soundEnabled, locked = false, onStrokeChange }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const strokesRef = useRef<ColoredStroke[]>([]);
    const activeStrokeRef = useRef<ColoredStroke | null>(null);
    const drawingRef = useRef(false);
    const pointerIdRef = useRef<number | null>(null);
    const sizeRef = useRef({ w: 600, h: 340 });
    const animProgressRef = useRef<number | null>(null);
    const animRafRef = useRef<number | null>(null);
    const onStrokeChangeRef = useRef(onStrokeChange);
    onStrokeChangeRef.current = onStrokeChange;

    const [strokeCount, setStrokeCount] = useState(0);
    const [coverage, setCoverage] = useState(0);

    const guideStrokes = useMemo(() => getLetterStrokes(char) ?? [], [char]);

    const renderCanvas = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { w, h } = sizeRef.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(1, Math.round(w * dpr));
      const targetH = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      drawGuidedLetterStrokes(ctx, guideStrokes, w, h, {
        drawLines: true,
        showGhost: showGuide,
        showNumbers: showGuide,
        activeProgress: animProgressRef.current,
      });

      const drawUserStroke = (stroke: ColoredStroke) => {
        const pts = stroke.points;
        if (pts.length === 0) return;
        const brush = Math.max(10, Math.min(18, Math.min(w, h) * 0.044));
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        ctx.lineWidth = brush;

        if (pts.length === 1) {
          ctx.beginPath();
          ctx.arc(pts[0].x * w, pts[0].y * h, brush * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        ctx.beginPath();
        ctx.moveTo(pts[0].x * w, pts[0].y * h);
        for (let i = 1; i < pts.length - 1; i += 1) {
          const midX = ((pts[i].x + pts[i + 1].x) / 2) * w;
          const midY = ((pts[i].y + pts[i + 1].y) / 2) * h;
          ctx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x * w, last.y * h);
        ctx.stroke();
        ctx.restore();
      };

      for (const s of strokesRef.current) drawUserStroke(s);
      if (activeStrokeRef.current) drawUserStroke(activeStrokeRef.current);

      ctx.restore();
    }, [guideStrokes, showGuide]);

    const stopDemo = useCallback(() => {
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      if (animProgressRef.current !== null) {
        animProgressRef.current = null;
      }
    }, []);

    const startDemo = useCallback(() => {
      stopDemo();
      if (isReducedMotion() || guideStrokes.length === 0) {
        renderCanvas();
        return;
      }
      const durationMs = Math.min(2800, 1100 + guideStrokes.length * 420);
      const started = performance.now();
      const tick = (now: number) => {
        const elapsed = now - started;
        const p = Math.min(1, elapsed / durationMs);
        animProgressRef.current = p;
        renderCanvas();
        if (p < 1) {
          animRafRef.current = requestAnimationFrame(tick);
        } else {
          animRafRef.current = null;
          animProgressRef.current = null;
          renderCanvas();
        }
      };
      animRafRef.current = requestAnimationFrame(tick);
    }, [guideStrokes.length, renderCanvas, stopDemo]);

    const emitStats = useCallback(() => {
      const { w, h } = sizeRef.current;
      const count = strokesRef.current.length;
      const cov = computeStrokeCoverage(
        guideStrokes,
        strokesRef.current.map((s) => s.points),
        w,
        h
      );
      setStrokeCount(count);
      setCoverage(cov);
      onStrokeChangeRef.current({ strokeCount: count, coverage: cov });
    }, [guideStrokes]);

    useImperativeHandle(
      ref,
      () => ({
        clear: () => {
          stopDemo();
          strokesRef.current = [];
          activeStrokeRef.current = null;
          drawingRef.current = false;
          renderCanvas();
          emitStats();
        },
        undo: () => {
          if (strokesRef.current.length === 0) return;
          strokesRef.current = strokesRef.current.slice(0, -1);
          renderCanvas();
          emitStats();
        },
      }),
      [emitStats, renderCanvas, stopDemo]
    );

    // Ukur ulang kanvas saat ukuran kontainer berubah
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const updateSize = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          sizeRef.current = { w: rect.width, h: rect.height };
          renderCanvas();
        }
      };
      updateSize();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }, [renderCanvas]);

    // Reset goresan saat huruf berganti
    useEffect(() => {
      strokesRef.current = [];
      activeStrokeRef.current = null;
      drawingRef.current = false;
      setStrokeCount(0);
      setCoverage(0);
      if (showGuide) {
        startDemo();
      } else {
        stopDemo();
        renderCanvas();
      }
      return stopDemo;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [char]);

    // Putar ulang demo saat tombol Play ditekan
    useEffect(() => {
      if (replayTrigger === 0) return;
      startDemo();
    }, [replayTrigger, startDemo]);

    // Gambar ulang bila visibilitas panduan berubah
    useEffect(() => {
      renderCanvas();
    }, [showGuide, renderCanvas]);

    const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0.5, y: 0.5 };
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
        y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (locked) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      stopDemo();
      drawingRef.current = true;
      pointerIdRef.current = e.pointerId;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const pt = getNormPoint(e);
      activeStrokeRef.current = { points: [pt], color: inkColor };
      if (soundEnabled) playUiSound('stroke');
      renderCanvas();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current || pointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return;
      e.preventDefault();
      const pt = getNormPoint(e);
      const pts = activeStrokeRef.current.points;
      const prev = pts[pts.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.004) {
        pts.push(pt);
        renderCanvas();
      }
    };

    const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current || pointerIdRef.current !== e.pointerId) return;
      drawingRef.current = false;
      pointerIdRef.current = null;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (activeStrokeRef.current && activeStrokeRef.current.points.length > 0) {
        strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
      }
      activeStrokeRef.current = null;
      renderCanvas();
      emitStats();
    };

    return (
      <div
        ref={containerRef}
        className="relative w-full min-h-[240px] h-[34dvh] max-h-[360px] sm:h-[340px] rounded-2xl border-2 border-[#C4B5FD] bg-white shadow-[0_8px_24px_rgba(15,27,61,0.06)] overflow-hidden select-none"
      >
        <canvas
          ref={canvasRef}
          data-testid="letter-tracing-canvas"
          data-char={char}
          data-stroke-count={strokeCount}
          data-coverage={Math.round(coverage * 100)}
          aria-label={`Papan menulis huruf ${char}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="block w-full h-full touch-none cursor-crosshair"
        />
      </div>
    );
  }
);

LetterTracingCanvas.displayName = 'LetterTracingCanvas';
