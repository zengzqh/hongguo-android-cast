export async function api(path, options = {}) {
  const response = await fetch(`./api/${path}`, { ...options, headers: { Accept: 'application/json', ...options.headers } });
  let value;
  try { value = await response.json(); } catch { throw new Error('服务返回了无法识别的数据，请稍后重试。'); }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('auth/') && typeof window !== 'undefined') window.dispatchEvent(new Event('hongguo:unauthorized'));
    throw Object.assign(new Error(value.error || '请求未完成，请稍后重试。'), { status: response.status, code: value.code });
  }
  return value;
}

export function coverProxy(url) {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return url || '';
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (['hongguoduanju.com', 'fqnovelpic.com', 'qznovelpic.com', 'byteimg.com', 'fqnovel.com'].some(domain => host === domain || host.endsWith(`.${domain}`))) return `./api/cover?${new URLSearchParams({ url })}`;
  } catch { /* no cover */ }
  return url;
}

export function seriesInput(input) {
  const value = String(input || '').trim();
  if (/^[1-9]\d{0,29}$/.test(value)) return value;
  const withoutLinks = value.replace(/https?:\/\/[^\s<>"'，。！？；、【】（）]+/gi, ' ');
  const explicit = withoutLinks.match(/(?:^|[^A-Za-z0-9_])(?:video_)?series_id["']?\s*[:=]\s*["']?([1-9]\d{0,29})(?![A-Za-z0-9_])/i);
  if (explicit) return explicit[1];
  try {
    const link = value.match(/https?:\/\/[^\s<>"'，。！？；、【】（）]+/i)?.[0]?.replace(/[),.;!]+$/, '') || value;
    const url = new URL(link);
    const host = url.hostname.toLowerCase();
    if (!['hongguoduanju.com', 'novelquickapp.com', 'changdunovel.com', 'fqnovel.com', 'snssdk.com'].some(domain => host === domain || host.endsWith(`.${domain}`))) return '';
    const direct = url.searchParams.get('video_series_id') || url.searchParams.get('series_id');
    if (/^[1-9]\d{0,29}$/.test(direct || '')) return direct;
    const player = url.pathname.match(/^\/player\/([1-9]\d{0,29})(?:\/|$)/);
    if (player) return player[1];
    const scheme = url.searchParams.get('schemeParams');
    if (scheme) { const match = decodeURIComponent(scheme).match(/"video_id"\s*:\s*"([1-9]\d{0,29})"/); if (match) return match[1]; }
  } catch { /* search keyword */ }
  return '';
}

export function shareLink(value) {
  const match = String(value || '').match(/https?:\/\/[^\s<>"'，。！？；、【】（）]+/i);
  return match?.[0]?.replace(/[),.;!]+$/, '') || '';
}
