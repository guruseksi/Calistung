import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  evaluateEducatorText,
  generateLayeredSvg,
  generateModulAjar,
} from './server/educatorCore.ts';
import {
  applyBatchUpsert,
  applyEntryDelete,
  applyResetAll,
  createEmptySharedState,
  isValidProfileId,
  normalizeSharedState,
  type SharedLeaderboardState,
} from './server/leaderboardCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Minimal /@vite/client shim used only in dev when DISABLE_HMR=true so Vite 8's
// client script does not open a WebSocket to an unreachable standalone port while
// preserving CSS injection (updateStyle/removeStyle) and import.meta.hot stubs.
const NO_HMR_VITE_CLIENT_MODULE = `import '/@vite/env';
const noop = () => {};
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    const id = el.getAttribute('data-vite-dev-id');
    if (id) sheetsMap.set(id, el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    const id = el.getAttribute('data-vite-dev-id');
    if (id) linkSheetsMap.set(id, el);
  });
}
export function updateStyle(id, content) {
  if (typeof document === 'undefined' || linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.type = 'text/css';
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
const dataMap = new Map();
export function createHotContext(ownerPath) {
  if (!dataMap.has(ownerPath)) dataMap.set(ownerPath, {});
  return {
    get data() { return dataMap.get(ownerPath); },
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
const BaseElement = globalThis.HTMLElement || class {};
export class ErrorOverlay extends BaseElement {
  constructor() { super(); }
}
if (globalThis.customElements && !globalThis.customElements.get('vite-error-overlay')) {
  globalThis.customElements.define('vite-error-overlay', ErrorOverlay);
}
`;

// Lightweight per-IP rate limiter for optional online Educator Studio routes
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function educatorRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'local';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    next();
    return;
  }
  if (bucket.count >= RATE_MAX_REQUESTS) {
    res.status(429).json({
      error: 'Terlalu banyak permintaan dalam 1 menit. Tunggu sebentar lalu coba lagi.',
    });
    return;
  }
  bucket.count += 1;
  next();
}

// Serialized persistent store for the shared cross-device leaderboard in Node/Preview
const LEADERBOARD_FILE =
  process.env.LEADERBOARD_DATA_PATH || path.join(os.tmpdir(), 'calistung-shared-leaderboard.json');
let leaderboardWriteChain: Promise<void> = Promise.resolve();

function readSharedLeaderboardFile(nowIso: string): SharedLeaderboardState {
  try {
    if (!fs.existsSync(LEADERBOARD_FILE)) {
      return createEmptySharedState(nowIso);
    }
    const raw = fs.readFileSync(LEADERBOARD_FILE, 'utf8');
    return normalizeSharedState(JSON.parse(raw), nowIso);
  } catch {
    return createEmptySharedState(nowIso);
  }
}

function writeSharedLeaderboardFile(state: SharedLeaderboardState): void {
  const dir = path.dirname(LEADERBOARD_FILE);
  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${LEADERBOARD_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state), 'utf8');
  fs.renameSync(tmpFile, LEADERBOARD_FILE);
}

function runLeaderboardMutation<T>(
  mutator: (current: SharedLeaderboardState, nowIso: string) => { state: SharedLeaderboardState; result: T },
): Promise<T> {
  let out!: T;
  const next = leaderboardWriteChain.then(() => {
    const nowIso = new Date().toISOString();
    const current = readSharedLeaderboardFile(nowIso);
    const { state, result } = mutator(current, nowIso);
    writeSharedLeaderboardFile(state);
    out = result;
  });
  leaderboardWriteChain = next.catch(() => {});
  return next.then(() => out);
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (omit X-Frame-Options so AI Studio iframe preview works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=(), microphone=()');
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'CALISTUNG', offlineCore: true });
  });

  app.get('/api/educator/status', (_req, res) => {
    res.json({ configured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/educator/modul-ajar', educatorRateLimit, async (req, res) => {
    const result = await generateModulAjar(process.env.GEMINI_API_KEY, req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/educator/evaluate', educatorRateLimit, async (req, res) => {
    const result = await evaluateEducatorText(process.env.GEMINI_API_KEY, req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/educator/layered-svg', educatorRateLimit, async (req, res) => {
    const result = await generateLayeredSvg(process.env.GEMINI_API_KEY, req.body);
    res.status(result.status).json(result.body);
  });

  // Shared cross-device realtime leaderboard endpoints
  app.get('/api/leaderboard', (_req, res) => {
    const nowIso = new Date().toISOString();
    const state = readSharedLeaderboardFile(nowIso);
    res.json({ ...state, shared: true, reason: 'ok' });
  });

  app.post('/api/leaderboard', educatorRateLimit, async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const list = Array.isArray(body.entries)
      ? body.entries
      : body.entry
        ? [body.entry]
        : [];
    try {
      const state = await runLeaderboardMutation((current, nowIso) => {
        const applied = applyBatchUpsert(current, list, nowIso);
        return { state: applied.state, result: applied.state };
      });
      res.json({ ...state, shared: true, reason: 'ok' });
    } catch {
      res.status(500).json({ error: 'Gagal menyimpan peringkat bersama.' });
    }
  });

  app.delete('/api/leaderboard', educatorRateLimit, async (req, res) => {
    const resetAll = req.query.all === '1';
    const profileId = typeof req.query.profileId === 'string' ? req.query.profileId : '';
    if (!resetAll && !isValidProfileId(profileId)) {
      res.status(400).json({ error: 'Parameter profileId tidak valid.' });
      return;
    }
    try {
      const state = await runLeaderboardMutation((current, nowIso) => {
        const nextState = resetAll
          ? applyResetAll(current, nowIso)
          : applyEntryDelete(current, profileId, nowIso);
        return { state: nextState, result: nextState };
      });
      res.json({ ...state, shared: true, reason: 'ok' });
    } catch {
      res.status(500).json({ error: 'Gagal menghapus data peringkat bersama.' });
    }
  });

  // JSON parse / middleware error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: 'Format JSON tidak valid.' });
      return;
    }
    next(err);
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled
          ? { hmr: false, ws: false, watch: null }
          : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).send(NO_HMR_VITE_CLIENT_MODULE);
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, {
      setHeaders(res, filePath) {
        if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js') || filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (filePath.endsWith('manifest.webmanifest')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output tidak ditemukan.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CALISTUNG server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
