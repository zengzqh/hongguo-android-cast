const DEFAULT_POLICY = {
  cenc: false,
  hls: true,
  dash: false,
  proxy: true,
  maxQuality: '1080p',
  fallbackUa: 'com.hongguo.android/1.0'
};

let configCache = { policy: DEFAULT_POLICY, status: { changed: false, fetchedAt: 0 }, expires: 0 };

export async function playbackConfig(fetcher, options = {}) {
  const { manual = false, stale = false, signal } = options;
  const now = Date.now();
  if (!manual && !stale && configCache.expires > now) {
    return configCache;
  }
  try {
    const response = await fetcher(`${globalThis.SITE || 'https://hongguoduanju.com'}/api/playback/config`, {
      method: 'GET',
      headers: { 'User-Agent': globalThis.UA || 'Mozilla/5.0', Accept: 'application/json' },
      signal
    });
    if (response.ok) {
      const data = await response.json();
      const policy = data.policy || DEFAULT_POLICY;
      const changed = JSON.stringify(policy) !== JSON.stringify(configCache.policy);
      configCache = { policy, status: { changed, fetchedAt: now }, expires: now + 300000 };
    }
  } catch { }
  return configCache;
}