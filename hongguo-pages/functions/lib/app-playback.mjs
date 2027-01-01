export const APP_FALLBACK_UA = 'com.hongguo.android/1.0';
export const APP_MEDIA_UA = 'ExoPlayerDemo/1.0 (Linux; Android 10)';

const identityCache = new Map();

export async function getAppIdentity(fetcher, userId, signal, background) {
  const cached = identityCache.get(userId);
  if (cached && cached.expires > Date.now()) return cached;
  try {
    const response = await fetcher(`${globalThis.SITE || 'https://hongguoduanju.com'}/api/app/identity`, {
      method: 'POST',
      headers: { 'User-Agent': APP_FALLBACK_UA, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ user_id: userId }),
      signal
    });
    if (response.ok) {
      const data = await response.json();
      const identity = { userId: data.user_id, token: data.token, generation: data.generation || 1 };
      identityCache.set(userId, { ...identity, expires: Date.now() + 3600000 });
      return identity;
    }
  } catch { }
  return { userId, token: 'anonymous', generation: 1 };
}

export async function appDetail(fetcher, identity, seriesId, policy, signal) {
  const response = await fetcher(`${globalThis.SITE || 'https://hongguoduanju.com'}/api/app/detail`, {
    method: 'POST',
    headers: { 'User-Agent': APP_FALLBACK_UA, 'Content-Type': 'application/json', Accept: 'application/json', 'X-App-Token': identity.token },
    body: JSON.stringify({ series_id: seriesId, policy }),
    signal
  });
  if (!response.ok) {
    const err = new Error('App详情获取失败');
    err.code = response.status === 403 ? 'BUSINESS_REJECTED' : 'APP_EMPTY_RESPONSE';
    throw err;
  }
  return response.json();
}

export async function appPlayback(fetcher, userId, vid, policy, signal, background) {
  const identity = await getAppIdentity(fetcher, userId, signal, background);
  const response = await fetcher(`${globalThis.SITE || 'https://hongguoduanju.com'}/api/app/playback`, {
    method: 'POST',
    headers: { 'User-Agent': APP_MEDIA_UA, 'Content-Type': 'application/json', Accept: 'application/json', 'X-App-Token': identity.token },
    body: JSON.stringify({ video_id: vid, policy }),
    signal
  });
  if (!response.ok) {
    const err = new Error('App播放获取失败');
    err.code = response.status === 403 ? 'BUSINESS_REJECTED' : 'APP_EMPTY_RESPONSE';
    throw err;
  }
  const data = await response.json();
  return { ...data, identityGeneration: identity.generation };
}

export function clearPlaybackRotation(userId) {
  identityCache.delete(userId);
}