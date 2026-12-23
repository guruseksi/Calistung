/**
 * Safe, automatic Service Worker update manager for installed Calistung PWAs.
 * Checks for fresh builds on app reopen, reconnect, and hourly intervals,
 * and reloads once without interrupting an active lesson or causing loops.
 */

const RELOAD_STORAGE_KEY = 'calistung_sw_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;
const UPDATE_CHECK_MIN_INTERVAL_MS = 60_000;
const UPDATE_POLL_INTERVAL_MS = 15 * 60_000;

export type UpdateReloadDecision = 'ignore' | 'defer' | 'reload';

export function evaluateUpdateReload(input: {
  hadController: boolean;
  activeSession: boolean;
  nowMs: number;
  lastReloadMs: number | null;
  cooldownMs?: number;
}): UpdateReloadDecision {
  if (!input.hadController) return 'ignore';
  const cooldown = input.cooldownMs ?? RELOAD_COOLDOWN_MS;
  if (input.lastReloadMs !== null && input.nowMs - input.lastReloadMs < cooldown) {
    return 'ignore';
  }
  if (input.activeSession) return 'defer';
  return 'reload';
}

let initialized = false;
let activeSession = false;
let pendingReload = false;
let reloading = false;
let hadControllerAtBoot = false;

function readLastReloadMs(): number | null {
  try {
    const raw = window.sessionStorage.getItem(RELOAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function triggerGuardedReload(): void {
  if (reloading || typeof window === 'undefined') return;
  const now = Date.now();
  const last = readLastReloadMs();
  if (last !== null && now - last < RELOAD_COOLDOWN_MS) return;
  reloading = true;
  pendingReload = false;
  try {
    window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Ignore restricted sessionStorage
  }
  window.location.reload();
}

export function markActiveLearningSession(active: boolean): void {
  activeSession = active;
  if (!active && pendingReload) {
    const decision = evaluateUpdateReload({
      hadController: hadControllerAtBoot,
      activeSession: false,
      nowMs: Date.now(),
      lastReloadMs: readLastReloadMs(),
    });
    if (decision === 'reload') {
      triggerGuardedReload();
    } else {
      pendingReload = false;
    }
  }
}

export function initPwaAutoUpdate(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  // Recover gracefully if an open tab asks for a hashed JS chunk replaced by a new deploy
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    triggerGuardedReload();
  });

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const decision = evaluateUpdateReload({
      hadController: hadControllerAtBoot,
      activeSession,
      nowMs: Date.now(),
      lastReloadMs: readLastReloadMs(),
    });
    if (!hadControllerAtBoot) {
      hadControllerAtBoot = true;
    }
    if (decision === 'reload') {
      triggerGuardedReload();
    } else if (decision === 'defer') {
      pendingReload = true;
    }
  });

  void import('virtual:pwa-register')
    .then(({ registerSW }) => {
      registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          let lastCheckMs = 0;
          const checkNow = (force = false) => {
            if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
            const now = Date.now();
            if (!force && now - lastCheckMs < UPDATE_CHECK_MIN_INTERVAL_MS) return;
            lastCheckMs = now;
            void registration.update().catch(() => {});
          };

          // Always check immediately on fresh boot
          checkNow(true);

          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') checkNow();
          });
          window.addEventListener('focus', () => checkNow());
          window.addEventListener('pageshow', () => checkNow());
          window.addEventListener('online', () => checkNow(true));
          window.setInterval(() => checkNow(), UPDATE_POLL_INTERVAL_MS);
        },
        onRegisterError() {
          // Silently fall back to online browsing if SW registration is unavailable
        },
      });
    })
    .catch(() => {});
}
