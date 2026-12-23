import React, { useCallback, useRef } from 'react';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.getAttribute('data-motion') === 'reduced') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function supportsFineHover(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

export interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  shimmer?: boolean;
}

/**
 * Tactile native button with gentle cursor-tracking magnetic pull on fine
 * pointer devices and optional diagonal sweeping-light shimmer sheen.
 */
export const MagneticButton = React.forwardRef<HTMLButtonElement, MagneticButtonProps>(
  ({ strength = 7, shimmer = false, className = '', onPointerMove, onPointerLeave, disabled, children, ...rest }, ref) => {
    const innerRef = useRef<HTMLButtonElement | null>(null);

    const assignRef = useCallback(
      (node: HTMLButtonElement | null) => {
        innerRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      },
      [ref],
    );

    const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerMove?.(e);
      const el = innerRef.current;
      if (!el || disabled || prefersReducedMotion() || !supportsFineHover()) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      const tx = Math.max(-strength, Math.min(strength, nx * strength));
      const ty = Math.max(-strength, Math.min(strength, ny * strength));
      el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
    };

    const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerLeave?.(e);
      const el = innerRef.current;
      if (el) {
        el.style.transform = 'translate3d(0px, 0px, 0px)';
      }
    };

    return (
      <button
        ref={assignRef}
        disabled={disabled}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className={`rt-magnetic ${shimmer ? 'rt-btn-shimmer' : ''} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  },
);
MagneticButton.displayName = 'MagneticButton';

interface TiltCardBaseProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  borderBeam?: boolean;
  onClick?: () => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  as?: 'div' | 'button';
}

/**
 * 3D Perspective Tilt container (transform-style: preserve-3d) that tilts smoothly
 * along X/Y axes toward the pointer while child nodes with `.rt-tilt-z-1/2/3`
 * pop forward along translateZ().
 */
export const TiltCard3D: React.FC<TiltCardBaseProps> = ({
  children,
  className = '',
  maxTilt = 7,
  borderBeam = false,
  onClick,
  onPointerEnter,
  onPointerLeave,
  disabled = false,
  ariaLabel,
  as = 'div',
}) => {
  const cardRef = useRef<HTMLElement | null>(null);
  const glareRef = useRef<HTMLSpanElement | null>(null);

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el || disabled || prefersReducedMotion() || !supportsFineHover()) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * 2 * maxTilt;
    const rotateX = (0.5 - py) * 2 * maxTilt;
    el.style.transform = `perspective(920px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translate3d(0, -2px, 0)`;
    if (glareRef.current) {
      glareRef.current.style.opacity = '1';
      glareRef.current.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.55) 0%, rgba(196,181,253,0.16) 40%, transparent 72%)`;
    }
  };

  const handleLeave = () => {
    onPointerLeave?.();
    const el = cardRef.current;
    if (el) {
      el.style.transform = 'perspective(920px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = '0';
    }
  };

  const sharedClass = `rt-tilt-root relative ${borderBeam ? 'rt-border-beam' : ''} ${className}`;

  if (as === 'button') {
    return (
      <button
        ref={(n) => {
          cardRef.current = n;
        }}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={onClick}
        onPointerEnter={onPointerEnter}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className={`text-left ${sharedClass}`}
      >
        <span
          ref={glareRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200"
        />
        {children}
      </button>
    );
  }

  return (
    <div
      ref={(n) => {
        cardRef.current = n;
      }}
      onPointerEnter={onPointerEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={sharedClass}
    >
      <span
        ref={glareRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200"
      />
      {children}
    </div>
  );
};
