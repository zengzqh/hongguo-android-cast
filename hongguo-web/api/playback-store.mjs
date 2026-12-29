// SPDX-License-Identifier: GPL-3.0-only
const identities = new Map();
const media = new Map();
const pending = new Map();
const ID = /^[1-9]\d{0,29}$/;
const MAX_IDENTITIES = 500;
const MAX_MEDIA = 300;

export function validIdentity(value) { return value && ID.test(String(value.device_id || '')) && ID.test(String(value.iid || '')) && typeof value.cdid === 'string' && value.cdid.length > 0; }

function trimIdentities() {
  while (identities.size >= MAX_IDENTITIES) {
    const oldest = identities.keys().next().value;
    identities.delete(oldest);
    clearMedia(oldest);
  }
}

function clearMedia(userId) { for (const key of media.keys()) if (key.startsWith(`${userId}:`)) media.delete(key); }
function mediaKey(userId, seriesId, vid) { return `${userId}:${seriesId}:${vid}`; }

export async function identityRow(userId) { return identities.get(userId) || null; }

export async function identityStatus(userId) {
  const row = await identityRow(userId);
  return { registered: Boolean(validIdentity(row)), createdAt: row?.created_at || 0, lastUsedAt: row?.last_used_at || 0 };
}

export async function resetIdentity(userId) {
  const row = await identityRow(userId);
  const generation = Number(row?.generation || 0) + 1;
  if (!row) trimIdentities();
  identities.set(userId, { generation });
  clearMedia(userId);
  return { reset: Boolean(validIdentity(row)), identity: { registered: false, createdAt: 0, lastUsedAt: 0 } };
}

export async function saveIdentity(userId, generation, identity) {
  if (!validIdentity(identity)) return false;
  const current = await identityRow(userId);
  if (Number(current?.generation || 0) !== generation || validIdentity(current)) return false;
  if (!current) trimIdentities();
  identities.set(userId, { generation, ...identity, created_at: Date.now() });
  return true;
}

export async function markIdentity(userId, generation, identity) {
  if (!validIdentity(identity)) return;
  const row = identities.get(userId);
  if (row?.generation === generation && row.device_id === identity.device_id) row.last_used_at = Date.now();
}

export async function ensureIdentity(userId, register) {
  const current = await identityRow(userId);
  if (validIdentity(current)) return { identity: current, generation: Number(current.generation || 0) };
  const generation = Number(current?.generation || 0), key = `${userId}:${generation}`;
  if (pending.has(key)) return pending.get(key);
  const task = (async () => {
    const identity = await register();
    if (!validIdentity(identity)) throw Object.assign(new Error('匿名播放设备登记未返回有效身份'), { code: 'DEVICE_REGISTRATION_FAILED' });
    await saveIdentity(userId, generation, identity);
    const stored = await identityRow(userId);
    if (Number(stored?.generation || 0) !== generation) throw Object.assign(new Error('播放身份已重置，请重试'), { code: 'IDENTITY_RESET', status: 409 });
    if (!validIdentity(stored)) throw Object.assign(new Error('播放身份已被其他请求更新，请重试'), { code: 'IDENTITY_RESET', status: 409 });
    return { identity: stored, generation };
  })();
  pending.set(key, task);
  try { return await task; } finally { if (pending.get(key) === task) pending.delete(key); }
}

export async function getMedia(userId, seriesId, vid) {
  const key = mediaKey(userId, seriesId, vid), row = media.get(key);
  if (!row) return null;
  if (row.expires_at <= Date.now()) { media.delete(key); return null; }
  return row;
}

export async function saveMedia(userId, seriesId, vid, plan) {
  if (!plan?.url || typeof plan.url !== 'string' || plan.url.length > 16384) return;
  const expiry = Math.min(Date.now() + 15 * 60 * 1000, Number(plan.urlExpiresAt) > 0 ? Number(plan.urlExpiresAt) * 1000 : Infinity);
  const variants = Array.isArray(plan.variants) ? plan.variants.filter(item => item?.url && typeof item.url === 'string' && item.url.length <= 16384 && (!item.contentKey || /^[a-f\d]{32}$/i.test(item.contentKey))).slice(0, 7).map(item => ({ url: item.url, source: item.source || plan.source || 'web', ...(item.contentKey ? { contentKey: item.contentKey } : {}), ...(typeof item.userAgent === 'string' && item.userAgent.length <= 512 ? { userAgent: item.userAgent } : {}) })) : [];
  const key = mediaKey(userId, seriesId, vid);
  for (const [candidate, value] of media) if (value.expires_at <= Date.now()) media.delete(candidate);
  media.delete(key);
  if (media.size >= MAX_MEDIA) media.delete(media.keys().next().value);
  const metadata = Object.fromEntries(['quality', 'codec', 'width', 'height', 'guestPlayback', 'expectedDurationSeconds', 'urlExpiresAt', 'identityGeneration', 'userAgent'].filter(name => plan[name] !== undefined).map(name => [name, plan[name]]));
  media.set(key, { url: plan.url, source: plan.source || 'web', content_key: plan.contentKey || null, variants: JSON.stringify(variants), expires_at: expiry, metadata });
}
