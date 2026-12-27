// SPDX-License-Identifier: GPL-3.0-only
const memory = new Map();
const pending = new Map();
const ID = /^[1-9]\d{0,29}$/;

export function validIdentity(value) { return value && ID.test(String(value.device_id || '')) && ID.test(String(value.iid || '')) && typeof value.cdid === 'string' && value.cdid.length > 0; }

export async function identityRow(store, userId) {
  if (store) return await store.query('SELECT * FROM web_playback_identity WHERE user_id = ?', [userId]).first();
  return memory.get(userId) || null;
}

export async function identityStatus(store, userId) {
  const row = await identityRow(store, userId);
  return { registered: Boolean(validIdentity(row)), createdAt: row?.created_at || 0, lastUsedAt: row?.last_used_at || 0 };
}

export async function resetIdentity(store, userId) {
  const row = await identityRow(store, userId);
  const generation = Number(row?.generation || 0) + 1;
  if (store) {
    await store.query(`INSERT INTO web_playback_identity (user_id, generation) VALUES (?, ?)
      ON CONFLICT(user_id) DO UPDATE SET generation = web_playback_identity.generation + 1, device_id = NULL, iid = NULL, cdid = NULL, cookies = '', created_at = NULL, last_used_at = NULL, served = 0`, [userId, generation]).run();
    await store.query('DELETE FROM web_playback_media WHERE user_id = ?', [userId]).run();
  } else { memory.set(userId, { generation }); }
  return { reset: Boolean(validIdentity(row)), identity: { registered: false, createdAt: 0, lastUsedAt: 0 } };
}

export async function saveIdentity(store, userId, generation, identity) {
  if (!validIdentity(identity)) return false;
  const now = Date.now();
  if (store) {
    const result = await store.query(`INSERT INTO web_playback_identity (user_id, generation, device_id, iid, cdid, cookies, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET device_id = excluded.device_id, iid = excluded.iid, cdid = excluded.cdid, cookies = excluded.cookies, created_at = excluded.created_at, last_used_at = NULL, served = 0
      WHERE web_playback_identity.generation = excluded.generation AND web_playback_identity.device_id IS NULL`, [userId, generation, identity.device_id, identity.iid, identity.cdid, identity.cookies || '', now]).run();
    return result.changes > 0;
  }
  if (Number(memory.get(userId)?.generation || 0) !== generation) return false;
  memory.set(userId, { generation, ...identity, created_at: now }); return true;
}

export async function markIdentity(store, userId, generation, identity) {
  if (!validIdentity(identity)) return;
  if (store) await store.query('UPDATE web_playback_identity SET served = 1, last_used_at = ? WHERE user_id = ? AND generation = ? AND device_id = ?', [Date.now(), userId, generation, identity.device_id]).run();
  else { const row = memory.get(userId); if (row?.generation === generation) row.last_used_at = Date.now(); }
}

export async function ensureIdentity(store, userId, register) {
  const current = await identityRow(store, userId);
  if (validIdentity(current)) return { identity: current, generation: Number(current.generation || 0) };
  const generation = Number(current?.generation || 0);
  const key = `${userId}:${generation}`;
  if (pending.has(key)) return pending.get(key);
  const task = (async () => {
    const identity = await register();
    if (!validIdentity(identity)) throw Object.assign(new Error('匿名播放设备登记未返回有效身份'), { code: 'DEVICE_REGISTRATION_FAILED' });
    await saveIdentity(store, userId, generation, identity);
    const stored = await identityRow(store, userId);
    if (Number(stored?.generation || 0) !== generation) throw Object.assign(new Error('播放身份已重置，请重试'), { code: 'IDENTITY_RESET', status: 409 });
    if (!validIdentity(stored)) throw Object.assign(new Error('播放身份已被其他请求更新，请重试'), { code: 'IDENTITY_RESET', status: 409 });
    return { identity: stored, generation };
  })();
  pending.set(key, task);
  try { return await task; } finally { if (pending.get(key) === task) pending.delete(key); }
}

export async function getMedia(store, userId, seriesId, vid) {
  if (!store) return null;
  return store.query('SELECT * FROM web_playback_media WHERE user_id = ? AND series_id = ? AND vid = ? AND expires_at > ?', [userId, seriesId, vid, Date.now()]).first();
}

export async function saveMedia(store, userId, seriesId, vid, plan) {
  if (!store || !plan?.url) return;
  const expiry = Math.min(Date.now() + 15 * 60 * 1000, Number(plan.urlExpiresAt) > 0 ? Number(plan.urlExpiresAt) * 1000 : Infinity);
  const variants = Array.isArray(plan.variants) ? plan.variants.filter(item => item?.url && typeof item.url === 'string' && item.url.length <= 16384 && (!item.contentKey || /^[a-f\d]{32}$/i.test(item.contentKey))).slice(0, 7).map(item => ({ url: item.url, source: item.source || plan.source || 'web', ...(item.contentKey ? { contentKey: item.contentKey } : {}) })) : [];
  await store.query(`INSERT INTO web_playback_media (user_id, series_id, vid, url, source, content_key, variants, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, series_id, vid) DO UPDATE SET url = excluded.url, source = excluded.source, content_key = excluded.content_key, variants = excluded.variants, expires_at = excluded.expires_at`, [userId, seriesId, vid, plan.url, plan.source || 'web', plan.contentKey || null, JSON.stringify(variants), expiry]).run();
  if (Math.random() < 0.05) await store.query('DELETE FROM web_playback_media WHERE expires_at < ?', [Date.now()]).run();
}
