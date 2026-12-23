/**
 * Safe automatic fullscreen helper for web & mobile browsers.
 * Requests fullscreen on user button interaction when supported and not already
 * running inside a standalone/fullscreen installed PWA or restricted iframe.
 */

export interface FullscreenDecisionInput {
  isStandalonePwa: boolean;
  isAlreadyFullscreen: boolean;
  fullscreenSupported: boolean;
  isEligibleButton: boolean;
  optedOut: boolean;
  isMobileView?: boolean;
}

export function shouldRequestFullscreen(input: FullscreenDecisionInput): boolean {
  if (!input.isEligibleButton) return false;
  if (input.optedOut) return false;
  if (input.isMobileView) return false;
  if (input.isStandalonePwa) return false;
  if (input.isAlreadyFullscreen) return false;
  if (!input.fullscreenSupported) return false;
  return true;
}

type VendorDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
};

type VendorElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

export function isMobileView(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(max-width: 900px)').matches) return true;
    if (window.matchMedia('(pointer: coarse)').matches) return true;
    if (window.matchMedia('(hover: none)').matches) return true;
  } catch {
    // Fallback to UA check below
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as VendorDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as VendorDocument;
  const el = document.documentElement as VendorElement;
  const apiExists =
    typeof el.requestFullscreen === 'function' ||
    typeof el.webkitRequestFullscreen === 'function';
  if (!apiExists) return false;
  if (doc.fullscreenEnabled === false) return false;
  if (doc.fullscreenEnabled === undefined && doc.webkitFullscreenEnabled === false) {
    return false;
  }
  return true;
}

export function requestAppFullscreen(): void {
  if (typeof document === 'undefined') return;
  if (isMobileView() || isStandaloneMode() || getFullscreenElement() || !isFullscreenSupported()) {
    return;
  }

  const el = document.documentElement as VendorElement;
  try {
    if (typeof el.requestFullscreen === 'function') {
      const result = el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      if (result && typeof result.catch === 'function') {
        void result.catch(() => {
          // Retry without options for older browsers if needed
          try {
            const fallback = el.requestFullscreen();
            if (fallback && typeof fallback.catch === 'function') {
              void fallback.catch(() => {});
            }
          } catch {
            // Silently ignore policy/iframe blocks
          }
        });
      }
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      const res = el.webkitRequestFullscreen();
      if (res && typeof res.catch === 'function') {
        void res.catch(() => {});
      }
    }
  } catch {
    // Never disrupt user button interaction if fullscreen is disallowed
  }
}

let initialized = false;

export function initAutoFullscreen(): () => void {
  if (typeof document === 'undefined' || initialized) {
    return () => {};
  }
  initialized = true;

  const handleClickCapture = (event: MouseEvent) => {
    const rawTarget = event.target;
    if (!(rawTarget instanceof Element)) return;

    const btn = rawTarget.closest('button, [role="button"]');
    if (!btn) return;
    if (btn.hasAttribute('disabled') || btn.getAttribute('aria-disabled') === 'true') return;

    const optedOut = Boolean(rawTarget.closest('[data-no-fullscreen="true"]'));
    const shouldEnter = shouldRequestFullscreen({
      isStandalonePwa: isStandaloneMode(),
      isAlreadyFullscreen: Boolean(getFullscreenElement()),
      fullscreenSupported: isFullscreenSupported(),
      isEligibleButton: true,
      optedOut,
      isMobileView: isMobileView(),
    });

    if (shouldEnter) {
      requestAppFullscreen();
    }
  };

  document.addEventListener('click', handleClickCapture, { capture: true, passive: true });
  return () => {
    document.removeEventListener('click', handleClickCapture, { capture: true });
    initialized = false;
  };
}
