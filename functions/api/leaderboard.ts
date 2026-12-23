import {
  applyBatchUpsert,
  applyEntryDelete,
  applyResetAll,
  createEmptySharedState,
  isValidProfileId,
  normalizeSharedState,
  type SharedLeaderboardResponse,
  type SharedLeaderboardState,
} from '../../server/leaderboardCore.ts';

interface KvNamespaceLike {
  get(key: string, type?: 'text' | 'json'): Promise<unknown>;
  put(key: string, value: string): Promise<void>;
}

interface PagesContext {
  request: Request;
  env: {
    LEADERBOARD_KV?: KvNamespaceLike;
  };
}

const KV_KEY = 'global_leaderboard_v1';
const JSON_HEADERS = { 'Cache-Control': 'no-store' };

function jsonRes(body: SharedLeaderboardResponse | { error: string }, status = 200): Response {
  return Response.json(body, { status, headers: JSON_HEADERS });
}

async function readState(kv: KvNamespaceLike, nowIso: string): Promise<SharedLeaderboardState> {
  const raw = await kv.get(KV_KEY, 'json');
  return normalizeSharedState(raw, nowIso);
}

async function writeState(kv: KvNamespaceLike, state: SharedLeaderboardState): Promise<void> {
  await kv.put(KV_KEY, JSON.stringify(state));
}

export async function onRequestGet(ctx: PagesContext): Promise<Response> {
  const nowIso = new Date().toISOString();
  const kv = ctx.env.LEADERBOARD_KV;
  if (!kv) {
    return jsonRes({
      ...createEmptySharedState(nowIso),
      shared: false,
      reason: 'kv_unbound',
    });
  }
  try {
    const state = await readState(kv, nowIso);
    return jsonRes({ ...state, shared: true, reason: 'ok' });
  } catch {
    return jsonRes({
      ...createEmptySharedState(nowIso),
      shared: false,
      reason: 'kv_unbound',
    });
  }
}

export async function onRequestPost(ctx: PagesContext): Promise<Response> {
  const nowIso = new Date().toISOString();
  const kv = ctx.env.LEADERBOARD_KV;
  if (!kv) {
    return jsonRes({
      ...createEmptySharedState(nowIso),
      shared: false,
      reason: 'kv_unbound',
    });
  }

  let body: unknown;
  try {
    body = await ctx.request.json();
  } catch {
    return jsonRes({ error: 'Format JSON tidak valid.' }, 400);
  }

  const payload = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const list = Array.isArray(payload.entries)
    ? payload.entries
    : payload.entry
      ? [payload.entry]
      : [];

  try {
    const current = await readState(kv, nowIso);
    const { state, accepted } = applyBatchUpsert(current, list, nowIso);
    if (accepted > 0) {
      await writeState(kv, state);
    }
    return jsonRes({ ...state, shared: true, reason: 'ok' });
  } catch {
    return jsonRes({ error: 'Gagal menyimpan peringkat bersama.' }, 500);
  }
}

export async function onRequestDelete(ctx: PagesContext): Promise<Response> {
  const nowIso = new Date().toISOString();
  const kv = ctx.env.LEADERBOARD_KV;
  if (!kv) {
    return jsonRes({
      ...createEmptySharedState(nowIso),
      shared: false,
      reason: 'kv_unbound',
    });
  }

  const url = new URL(ctx.request.url);
  const resetAll = url.searchParams.get('all') === '1';
  const profileId = url.searchParams.get('profileId') ?? '';

  try {
    const current = await readState(kv, nowIso);
    let next: SharedLeaderboardState;
    if (resetAll) {
      next = applyResetAll(current, nowIso);
    } else if (isValidProfileId(profileId)) {
      next = applyEntryDelete(current, profileId, nowIso);
    } else {
      return jsonRes({ error: 'Parameter profileId tidak valid.' }, 400);
    }
    await writeState(kv, next);
    return jsonRes({ ...next, shared: true, reason: 'ok' });
  } catch {
    return jsonRes({ error: 'Gagal menghapus data peringkat bersama.' }, 500);
  }
}
