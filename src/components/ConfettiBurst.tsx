import React, { useEffect, useRef } from 'react';

type ParticleShape = 'rect' | 'circle' | 'star' | 'ribbon';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: ParticleShape;
  rotation: number;
  rotSpeed: number;
  tilt: number;
  tiltSpeed: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  wobble: number;
  wobbleSpeed: number;
}

const PALETTE = [
  '#F59E0B', // amber gold
  '#FBBF24', // sunny gold
  '#FDE68A', // bright champagne
  '#7C3AED', // Calistung violet
  '#A78BFA', // soft lilac
  '#10B981', // emerald
  '#06B6D4', // sky cyan
  '#F43F5E', // festive rose
  '#FFFFFF', // crisp sparkle
];

export interface ConfettiBurstProps {
  /** Change this key to fire a fresh burst (e.g. session completion or node unlock). */
  triggerKey: string | number | null;
  /** 'explosion' fires multi-volley celebration cannons; 'node_unlock' radiates from origin. */
  variant?: 'explosion' | 'node_unlock';
  /** Normalized viewport origin (0..1) for localized bursts. */
  originX?: number;
  originY?: number;
  /** Duration in ms before clearing canvas after last volley. */
  className?: string;
}

function isReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.getAttribute('data-motion') === 'reduced') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.38;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Lightweight, DPR-scaled canvas confetti burst engine.
 * Zero layout shift (`pointer-events-none fixed inset-0`) and auto-cleans rAF.
 */
export const ConfettiBurst: React.FC<ConfettiBurstProps> = ({
  triggerKey,
  variant = 'explosion',
  originX = 0.5,
  originY = 0.38,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (triggerKey === null || triggerKey === '' || triggerKey === 0) return;
    if (isReducedMotion()) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles: Particle[] = [];
    const shapes: ParticleShape[] = ['rect', 'rect', 'ribbon', 'circle', 'star'];

    const spawnBurst = (
      ox: number,
      oy: number,
      count: number,
      opts: {
        angleMin: number;
        angleMax: number;
        speedMin: number;
        speedMax: number;
        lifeMin?: number;
        lifeMax?: number;
        gravity?: number;
      },
    ) => {
      for (let i = 0; i < count; i += 1) {
        const angle = opts.angleMin + Math.random() * (opts.angleMax - opts.angleMin);
        const speed = opts.speedMin + Math.random() * (opts.speedMax - opts.speedMin);
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        const size = shape === 'ribbon' ? 8 + Math.random() * 8 : 5 + Math.random() * 6;
        particles.push({
          x: ox + (Math.random() - 0.5) * 14,
          y: oy + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          shape,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.28,
          tilt: Math.random() * Math.PI,
          tiltSpeed: 0.08 + Math.random() * 0.14,
          gravity: opts.gravity ?? 0.24 + Math.random() * 0.1,
          drag: 0.985 - Math.random() * 0.01,
          life: 0,
          maxLife: (opts.lifeMin ?? 95) + Math.random() * ((opts.lifeMax ?? 165) - (opts.lifeMin ?? 95)),
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.06 + Math.random() * 0.08,
        });
      }
    };

    const timers: number[] = [];

    if (variant === 'node_unlock') {
      const cx = width * originX;
      const cy = height * originY;
      // Primary radial surprise burst centered right on the unlocked map node
      spawnBurst(cx, cy, 56, {
        angleMin: 0,
        angleMax: Math.PI * 2,
        speedMin: 4.5,
        speedMax: 13.5,
        lifeMin: 68,
        lifeMax: 115,
        gravity: 0.2,
      });
      // Sparkling gold follow-up pop
      timers.push(
        window.setTimeout(() => {
          spawnBurst(cx, cy, 28, {
            angleMin: -Math.PI * 0.95,
            angleMax: -Math.PI * 0.05,
            speedMin: 5,
            speedMax: 11,
            lifeMin: 55,
            lifeMax: 95,
            gravity: 0.22,
          });
        }, 220),
      );
    } else {
      // Multi-volley festive trophy celebration explosion!
      const cx = width * 0.5;
      const cy = height * 0.36;
      // 1. Center explosive burst right behind the trophy
      spawnBurst(cx, cy, 64, {
        angleMin: 0,
        angleMax: Math.PI * 2,
        speedMin: 5.5,
        speedMax: 15.5,
        lifeMin: 95,
        lifeMax: 165,
      });
      // 2. Left & right side cannons
      timers.push(
        window.setTimeout(() => {
          spawnBurst(width * 0.08, height * 0.62, 42, {
            angleMin: -Math.PI * 0.44,
            angleMax: -Math.PI * 0.16,
            speedMin: 9,
            speedMax: 18,
            lifeMin: 110,
            lifeMax: 175,
          });
          spawnBurst(width * 0.92, height * 0.62, 42, {
            angleMin: -Math.PI * 0.84,
            angleMax: -Math.PI * 0.56,
            speedMin: 9,
            speedMax: 18,
            lifeMin: 110,
            lifeMax: 175,
          });
        }, 240),
      );
      // 3. Second sparkling volley fountain
      timers.push(
        window.setTimeout(() => {
          spawnBurst(width * 0.5, height * 0.32, 48, {
            angleMin: -Math.PI * 0.92,
            angleMax: -Math.PI * 0.08,
            speedMin: 6,
            speedMax: 14,
            lifeMin: 90,
            lifeMax: 155,
          });
        }, 620),
      );
    }

    let rafId = 0;
    let alive = true;
    const startTs = performance.now();

    const frame = (now: number) => {
      if (!alive) return;
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += 1;
        if (p.life >= p.maxLife || p.y > height + 40) {
          particles.splice(i, 1);
          continue;
        }
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.wobble += p.wobbleSpeed;
        p.x += p.vx + Math.sin(p.wobble) * 0.65;
        p.y += p.vy;
        p.rotation += p.rotSpeed;
        p.tilt += p.tiltSpeed;

        const fadeStart = p.maxLife * 0.66;
        const alpha = p.life > fadeStart ? Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart)) : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'star') {
          drawStar(ctx, p.size * 0.85);
        } else if (p.shape === 'ribbon') {
          const scaleX = Math.max(0.25, Math.abs(Math.cos(p.tilt)));
          ctx.scale(scaleX, 1);
          ctx.fillRect(-p.size * 0.7, -p.size * 0.24, p.size * 1.4, p.size * 0.48);
        } else {
          const scaleY = Math.max(0.25, Math.abs(Math.cos(p.tilt)));
          ctx.scale(1, scaleY);
          ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.68);
        }
        ctx.restore();
      }

      const elapsed = now - startTs;
      if (particles.length > 0 || elapsed < 800) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(frame);
    window.addEventListener('resize', resize, { passive: true });

    return () => {
      alive = false;
      timers.forEach((id) => window.clearTimeout(id));
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [triggerKey, variant, originX, originY]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="confetti-canvas"
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[70] ${className}`}
    />
  );
};
