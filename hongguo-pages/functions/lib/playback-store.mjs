const memoryStore = new Map();

export async function getMedia(env, userId, seriesId, vid) {
  const key = `media:${userId}:${seriesId}:${vid}`;
  if (env?.PLAYBACK_STORE) {
    const val = await env.PLAYBACK_STORE.get(key, 'json');
    if (val) return val;
  }
  return memoryStore.get(key) || null;
}

export async function saveMedia(env, userId, seriesId, vid, data) {
  const key = `media:${userId}:${seriesId}:${vid}`;
  const value = { ...data, seriesId, vid, savedAt: Date.now() };
  if (env?.PLAYBACK_STORE) {
    await env.PLAYBACK_STORE.put(key, JSON.stringify(value), { expirationTtl: 86400 });
  } else {
    memoryStore.set(key, value);
  }
  return value;
}

export async function identityRow(env, userId) {
  const key = `identity:${userId}`;
  if (env?.PLAYBACK_STORE) {
    const val = await env.PLAYBACK_STORE.get(key, 'json');
    if (val) return val;
  }
  return memoryStore.get(key) || null;
}

export async function identityStatus(env, userId) {
  const row = await identityRow(env, userId);
  return row ? { generation: row.generation || 1, updatedAt: row.updatedAt || Date.now() } : { generation: 1 };
}

export async function resetIdentity(env, userId) {
  const key = `identity:${userId}`;
  if (env?.PLAYBACK_STORE) {
    await env.PLAYBACK_STORE.delete(key);
  }
  memoryStore.delete(key);
  return { ok: true };
}