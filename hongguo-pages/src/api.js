export async function api(path, options = {}) {
  const auth = path.startsWith('auth/');
  let response;
  try { response = await fetch(`./api/${path}`, { ...options, headers: { Accept: 'application/json', ...options.headers } }); }
  catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw Object.assign(new Error(auth ? '无法连接访问服务，请检查网络后重试。' : '无法连接服务，请检查网络后重试。'), { code: 'NETWORK_ERROR' });
  }
  let value;
  try { value = await response.json(); } catch {
    const message = response.status === 404 ? (auth ? '访问接口未找到（404），请确认 Pages Functions 已部署。' : '接口不存在（404）。') : response.status >= 500 ? (auth ? `访问接口暂时不可用（HTTP ${response.status}），请检查 Pages Functions 部署日志。` : `服务暂时不可用（HTTP ${response.status}）。`) : '服务返回了无法识别的数据，请稍后重试。';
    throw Object.assign(new Error(message), { status: response.status, code: response.status === 404 ? 'API_NOT_FOUND' : 'INVALID_API_RESPONSE' });
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Object.assign(new Error('服务返回了无法识别的数据，请稍后重试。'), { status: response.status, code: 'INVALID_API_RESPONSE' });
  if (!response.ok) {
    if (response.status === 401 && !auth && typeof window !== 'undefined') window.dispatchEvent(new Event('hongguo:unauthorized'));
    throw Object.assign(new Error(value.error || '请求未完成，请稍后重试。'), { status: response.status, code: value.code, reason: value.reason, method: value.method, path: value.path, stage: value.stage });
  }
  return value;
}

export function mediaHref(plan, download = false) {
  if (typeof plan?.proxyUrl !== 'string' || !/^\/api\/media\/[1-9]\d{0,29}\/(?:[1-9]\d{0,29}|v\d+_[A-Za-z0-9_-]{8,128})$/.test(plan.proxyUrl)) return '';
  const query = new URLSearchParams();
  if (typeof plan.mediaToken === 'string' && /^[A-Za-z0-9_-]{1,7000}$/.test(plan.mediaToken)) query.set('token', plan.mediaToken);
  if (download) query.set('download', '1');
  return `.${plan.proxyUrl}${query.size ? `?${query}` : ''}`;
}

export async function mediaError(plan, nativeCode, signal) {
  const fallback = nativeCode === 3 ? '视频解码失败，当前浏览器可能不支持该片源编码。可重试或前往官网。' : nativeCode === 2 ? '视频连接中断，请检查网络后重试。' : '视频暂时无法播放。可重试或前往官网。';
  const href = mediaHref(plan);
  if (!href) return fallback;
  try {
    const response = await fetch(href, { headers: { Accept: 'application/json', Range: 'bytes=0-0' }, signal });
    if (!response.ok && /application\/json/i.test(response.headers.get('content-type') || '')) { const value = await response.json(); if (typeof value?.error === 'string' && value.error) return value.error; }
    else await response.body?.cancel().catch(() => {});
  } catch { /* browser media errors still provide a useful fallback */ }
  return fallback;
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
