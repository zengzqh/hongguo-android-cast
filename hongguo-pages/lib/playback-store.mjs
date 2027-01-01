// SPDX-License-Identifier: GPL-3.0-only
// Playback identity storage for Cloudflare Workers (using KV or memory fallback)

const KV_NAMESPACE = 'IDENTITY_KV';
const MEMORY_STORE = new Map();
const PREFIX = 'identity:';
const MEDIA_PREFIX = 'media:';
const GENERATION_PREFIX = 'generation:';

function getKV(env) {
  try { return env?.[KV_NAMESPACE]; } catch { return null; }
}

function memKey(key) { return PREFIX + key; }
function mediaKey(userId, seriesId, vid) { return MEDIA_PREFIX + userId + ':' + seriesId + ':' + vid; }
function genKey(userId) { return GENERATION_PREFIX + userId; }

export async function identityRow(userId, env) {
  const kv = getKV(env);
  if (kv) {
    try { const val = await kv.get(memKey(userId), 'json'); return val || null; } catch { return MEMORY_STORE.get(memKey(userId)) || null; }
  }
  return MEMORY_STORE.get(memKey(userId)) || null;
}

export async function identityStatus(userId, env) {
  const row = await identityRow(userId, env);
  if (!row) return { registered: false };
  return { registered: true, device_id: row.device_id, iid: row.iid, cdid: row.cdid, generation: row.generation || 0, hasCookies: !!row.cookies };
}

export async function ensureIdentity(userId, registerFn, env) {
  const row = await identityRow(userId, env);
  if (row && row.device_id && row.iid && row.cdid) return { identity: row, generation: row.generation || 0 };
  const identity = await registerFn();
  const generation = Date.now();
  await markIdentity(userId, generation, identity, env);
  return { identity, generation };
}

export async function markIdentity(userId, generation, identity, env) {
  const row = { ...identity, generation };
  const kv = getKV(env);
  if (kv) {
    try { await kv.put(memKey(userId), JSON.stringify(row)); return; } catch {}
  }
  MEMORY_STORE.set(memKey(userId), row);
}

export async function resetIdentity(userId, env) {
  const kv = getKV(env);
  if (kv) {
    try { await kv.delete(memKey(userId)); } catch {}
  }
  MEMORY_STORE.delete(memKey(userId));
  return { reset: true };
}

export async function getMedia(userId, seriesId, vid, env) {
  const kv = getKV(env);
  if (kv) {
    try { return await kv.get(mediaKey(userId, seriesId, vid), 'json') || null; } catch {}
  }
  return null;
}

export async function saveMedia(userId, seriesId, vid, plan, env) {
  const data = {
    metadata: { source: plan.source, quality: plan.quality, codec: plan.codec, width: plan.width, height: plan.height, guestPlayback: plan.guestPlayback, expectedDurationSeconds: plan.expectedDurationSeconds, urlExpiresAt: plan.urlExpiresAt },
    url: plan.url,
    content_key: plan.contentKey,
    variants: plan.variants || []
  };
  const kv = getKV(env);
  if (kv) {
    try { await kv.put(mediaKey(userId, seriesId, vid), JSON.stringify(data)); return; } catch {}
  }
}

export function clearPlaybackRotation(userId) {}