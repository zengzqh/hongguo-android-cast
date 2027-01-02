// SPDX-License-Identifier: GPL-3.0-only
// Standalone copy of Android's bounded playback policy; remote data can select only known routes.
export const ROUTES = ['preload_primary', 'preload_backup', 'preload_device', 'player_v1', 'player_v1_device', 'video_tab', 'video_tab_alt', 'video_tab_device'];
const DEFAULT_ORDER = Object.freeze(['player_v1_device', 'preload_device', 'preload_backup', 'video_tab_device', 'video_tab_alt']);
export const DEFAULT_POLICY = Object.freeze({ channel: 'auto', order: DEFAULT_ORDER, medusaMode: 'device', medusaFlags: 'zero', versionCode: 74532, versionName: '7.4.5.32', field21: 369, deviceField21: 369, detailVersionCode: 74532, detailVersionName: '7.4.5.32', detailField21: 369, preloadDeviceLevel: 4, playerDeviceLevel: 1, videoTabDeviceLevel: 1, sdkFallback: true, updatedAt: '2026-12-03T11:20:00Z' });
export const CONFIG_URL = 'https://api.github.com/repos/skydeadpeng/hongguo-android-cast/contents/android/playback-runtime.json?ref=main';
const CONFIG_SOURCES = [
  ['github-api', CONFIG_URL],
  ['raw', 'https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/android/playback-runtime.json'],
  ['jsdelivr', 'https://cdn.jsdelivr.net/gh/skydeadpeng/hongguo-android-cast@main/android/playback-runtime.json'],
  ['fastly', 'https://fastly.jsdelivr.net/gh/skydeadpeng/hongguo-android-cast@main/android/playback-runtime.json'],
  ['gcore', 'https://gcore.jsdelivr.net/gh/skydeadpeng/hongguo-android-cast@main/android/playback-runtime.json'],
];
const TTL = 30 * 60 * 1000;
let cachedPolicy = null;
let inflight = null;
let lastFailure = 0;

export function clearPlaybackConfigCache() { cachedPolicy = null; inflight = null; lastFailure = 0; }

const choice = (value, allowed, fallback) => typeof value === 'string' && allowed.includes(value.trim().toLowerCase()) ? value.trim().toLowerCase() : fallback;
const bounded = (value, minimum, maximum, fallback) => Number.isInteger(value) && value >= minimum && value <= maximum ? value : fallback;
const version = (value, fallback) => typeof value === 'string' && /^[0-9]{1,3}(\.[0-9]{1,3}){2,3}$/.test(value) ? value : fallback;
const date = value => typeof value === 'string' && value.length <= 64 && /^[0-9A-Za-z:+_. T-]+$/.test(value) ? value : '';

export function parsePolicy(raw) {
  try {
    const root = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (root?.schema !== 1 || !root.playback || typeof root.playback !== 'object' || Array.isArray(root.playback)) return null;
    const p = root.playback;
    const order = Array.isArray(p.order) ? [...new Set(p.order.filter(value => typeof value === 'string').map(value => value.trim().toLowerCase()).filter(value => ROUTES.includes(value)))].slice(0, 8) : [];
    const code = bounded(p.versionCode, 50000, 999999, DEFAULT_POLICY.versionCode);
    const name = version(p.versionName, DEFAULT_POLICY.versionName);
    const field = bounded(p.field21, 1, 10000, DEFAULT_POLICY.field21);
    return { channel: choice(p.channel, ['auto', 'preload', 'preload_v1', 'v5', 'player', 'player_v1', 'device', 'v5_device', 'video_tab', 'videotab', 'tab', 'sdk'], 'auto'), order: order.length ? order : [...DEFAULT_ORDER], medusaMode: choice(p.medusaMode, ['device', 'classic', 'auto'], 'device'), medusaFlags: choice(p.medusaFlags, ['zero', '08', '0405'], 'zero'), versionCode: code, versionName: name, field21: field, deviceField21: bounded(p.deviceField21, 1, 10000, DEFAULT_POLICY.deviceField21), detailVersionCode: bounded(p.detailVersionCode, 50000, 999999, code), detailVersionName: version(p.detailVersionName, name), detailField21: bounded(p.detailField21, 1, 10000, field), preloadDeviceLevel: bounded(p.preloadDeviceLevel, 1, 8, 4), playerDeviceLevel: bounded(p.playerDeviceLevel, 1, 8, 1), videoTabDeviceLevel: bounded(p.videoTabDeviceLevel, 1, 8, 1), sdkFallback: typeof p.sdkFallback === 'boolean' ? p.sdkFallback : true, updatedAt: date(root.updatedAt) };
  } catch { return null; }
}

export function effectiveOrder(policy) {
  if (['preload', 'preload_v1'].includes(policy.channel)) return ['preload_primary', 'preload_backup'];
  if (['v5', 'player', 'player_v1'].includes(policy.channel)) return ['player_v1_device', 'player_v1'];
  if (['device', 'v5_device'].includes(policy.channel)) return ['player_v1_device', 'preload_device', 'video_tab_device'];
  if (['video_tab', 'videotab', 'tab'].includes(policy.channel)) return ['video_tab', 'video_tab_alt', 'video_tab_device'];
  return policy.order?.length ? policy.order : DEFAULT_ORDER;
}

export function routeOptions(policy, route) {
  const device = policy.medusaMode === 'device' || policy.medusaMode === 'auto' && route.endsWith('_device');
  return { device, field21: route.endsWith('_device') || policy.medusaMode === 'device' ? policy.deviceField21 : policy.field21 };
}

export function configStatus(policy = DEFAULT_POLICY, source = 'builtin', fetchedAt = 0, route = 'github-api') {
  const order = effectiveOrder(policy);
  const mode = policy.medusaMode === 'device' ? '真机模式' : policy.medusaMode === 'classic' ? '经典模式' : '自动模式';
  return { source, route: source === 'remote' ? route : '', fetchedAt, updatedAt: policy.updatedAt, channel: policy.channel, medusaMode: policy.medusaMode, medusaFlags: policy.medusaFlags, versionCode: policy.versionCode, versionName: policy.versionName, field21: policy.field21, deviceField21: policy.deviceField21, detailVersionCode: policy.detailVersionCode, detailVersionName: policy.detailVersionName, detailField21: policy.detailField21, routeCount: order.length, order, summary: `${mode} · f21=${policy.detailField21 === policy.deviceField21 ? policy.detailField21 : `${policy.detailField21}/${policy.deviceField21}`} · ${policy.versionName}（${order.length} 路）` };
}

function routing(policy) { return JSON.stringify([effectiveOrder(policy), policy.channel, policy.medusaMode, policy.medusaFlags, policy.versionCode, policy.versionName, policy.field21, policy.deviceField21, policy.detailVersionCode, policy.detailVersionName, policy.detailField21, policy.preloadDeviceLevel, policy.playerDeviceLevel, policy.videoTabDeviceLevel, policy.sdkFallback]); }

async function fetchPolicy(fetcher, url, signal) {
  const response = await fetcher(url, { method: 'GET', redirect: 'manual', headers: { Accept: 'application/vnd.github.raw+json', 'User-Agent': 'hongguo-web' }, signal });
  if (!response.ok) { await response.body?.cancel().catch(() => {}); throw new Error(`远程线路配置暂不可用（HTTP ${response.status}）`); }
  if (Number(response.headers.get('content-length')) > 65536) { await response.body?.cancel().catch(() => {}); throw new Error('远程线路配置超过大小限制'); }
  let text = '';
  if (response.body) { const reader = response.body.getReader(), decoder = new TextDecoder(); let size = 0; try { while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 65536) { await reader.cancel().catch(() => {}); throw new Error('远程线路配置超过大小限制'); } text += decoder.decode(value, { stream: true }); } text += decoder.decode(); } finally { reader.releaseLock(); } }
  if (text.length > 65536) throw new Error('远程线路配置超过大小限制');
  let value; try { value = JSON.parse(text); } catch { throw new Error('远程线路配置不是有效 JSON'); }
  if (value?.encoding === 'base64' && typeof value.content === 'string') { try { value = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value.content.replace(/\s/g, '')), char => char.charCodeAt(0)))); } catch { throw new Error('远程线路配置无法解码'); } }
  const policy = parsePolicy(value);
  if (!policy) throw new Error('远程线路配置格式无效');
  return policy;
}

async function remote(fetcher, signal) {
  let lastError;
  for (const [route, url] of CONFIG_SOURCES) {
    if (signal?.aborted) throw lastError || new Error('远程线路配置请求已取消');
    try { return { policy: await fetchPolicy(fetcher, url, signal), route }; }
    catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError || new Error('远程线路配置暂不可用');
}

export async function playbackConfig(fetcher, { manual = false, auto = false, stale = false, signal, now = Date.now() } = {}) {
  const cached = cachedPolicy;
  const before = cached?.policy || DEFAULT_POLICY;
  const automatic = auto || stale;
  if (!manual && !automatic || stale && !auto && !manual && cached && configFresh(cached.fetchedAt, now)) return { policy: before, status: configStatus(before, cached ? 'remote' : 'builtin', cached?.fetchedAt || 0, cached?.route) };
  if (automatic && !manual && lastFailure && now - lastFailure < 120_000) return { policy: before, status: configStatus(before, cached ? 'remote' : 'builtin', cached?.fetchedAt || 0, cached?.route) };
  if (automatic && !manual) lastFailure = now;
  if (inflight) {
    try {
      const current = await inflight;
      // A manual update must not inherit a failed automatic refresh. A successful
      // refresh is already fresh enough to satisfy both callers.
      if (!manual || current.status.refreshed) return current;
    } catch (error) {
      if (!manual || signal?.aborted) throw error;
    }
  }
  const task = (async () => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    const timer = setTimeout(abort, automatic && !manual ? 4000 : 6500);
    try {
      const { policy, route } = await remote(fetcher, controller.signal);
      cachedPolicy = { policy, fetchedAt: now, route };
      lastFailure = 0;
      const changed = routing(before) !== routing(policy) || before.updatedAt !== policy.updatedAt;
      const status = configStatus(policy, 'remote', now, route);
      return { policy, status: { ...status, refreshed: true, changed, message: changed ? `已更新线路配置：${status.summary}` : `当前已是最新线路配置：${status.summary}` } };
    } catch (error) {
      if (signal?.aborted) throw error;
      const status = configStatus(before, cached ? 'remote' : 'builtin', cached?.fetchedAt || 0, cached?.route);
      return { policy: before, status: { ...status, refreshed: false, changed: false, message: `暂未获取到远程线路配置，已保留${cached ? '上次' : '内置'}配置：${status.summary}`, error: error?.message || '远程线路配置暂不可用' } };
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
  })();
  inflight = task;
  try { return await task; } finally { if (inflight === task) inflight = null; }
}

export function configFresh(fetchedAt, now = Date.now()) { return fetchedAt > 0 && fetchedAt <= now && now - fetchedAt < TTL; }
