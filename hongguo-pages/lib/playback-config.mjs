// SPDX-License-Identifier: GPL-3.0-only
// Playback configuration for Cloudflare Workers

const CONFIG_URL = 'https://api5-normal-sinfonlineb.fqnovel.com/novel/player/video_model/config/v1/';
const CONFIG_CACHE_TTL = 3600000;

let cachedConfig = null;
let cacheTime = 0;

export const DEVICE_LEVEL = 4;
export const PLAYER_DEVICE_LEVEL = 4;
export const PRELOAD_DEVICE_LEVEL = 4;
export const VIDEO_TAB_DEVICE_LEVEL = 4;
export const DETAIL_VERSION_CODE = '73932';
export const DETAIL_VERSION_NAME = '7.3.9.32';
export const DETAIL_FIELD21 = 'video_tab_device_level';
export const VERSION_CODE = '73932';
export const VERSION_NAME = '7.3.9.32';

const MEDUSA_FLAGS = {
  useCronet: true,
  enableLog: false,
  enableSentry: false
};

function routeOptions(policy, route) {
  const device = route.startsWith('video_tab') || route === 'player_v1_device';
  const field21 = route.startsWith('video_tab') ? policy.videoTabField21 : route === 'player_v1' ? policy.playerField21 : policy.preloadField21;
  return { device, field21, medusaFlags: MEDUSA_FLAGS };
}

function effectiveOrder(policy) {
  const base = ['player_v1', 'preload', 'preload_backup', 'video_tab', 'video_tab_alt'];
  if (policy.forcePlayerV1) return ['player_v1'];
  if (policy.disablePreload) return base.filter(r => !r.startsWith('preload'));
  if (policy.disableVideoTab) return base.filter(r => !r.startsWith('video_tab'));
  return base;
}

export async function playbackConfig(fetcher, { manual = false, stale = false, signal } = {}) {
  const now = Date.now();
  if (!stale && cachedConfig && now - cacheTime < CONFIG_CACHE_TTL) {
    return { status: { changed: false }, policy: cachedConfig };
  }
  try {
    const response = await fetcher(CONFIG_URL, { method: 'GET', headers: { 'User-Agent': 'com.phoenix.read/73932 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)' }, signal });
    if (!response.ok) throw new Error('Config fetch failed');
    const data = await response.json();
    if (data.code !== 0 && data.Code !== 0) throw new Error('Config API error');
    const policy = {
      versionCode: data.version_code || VERSION_CODE,
      versionName: data.version_name || VERSION_NAME,
      detailVersionCode: data.detail_version_code || DETAIL_VERSION_CODE,
      detailVersionName: data.detail_version_name || DETAIL_VERSION_NAME,
      detailField21: data.detail_field21 || DETAIL_FIELD21,
      playerField21: data.player_field21 || 'player_device_level',
      preloadField21: data.preload_field21 || 'preload_device_level',
      videoTabField21: data.video_tab_field21 || 'video_tab_device_level',
      videoTabDeviceLevel: data.video_tab_device_level || VIDEO_TAB_DEVICE_LEVEL,
      playerDeviceLevel: data.player_device_level || PLAYER_DEVICE_LEVEL,
      preloadDeviceLevel: data.preload_device_level || PRELOAD_DEVICE_LEVEL,
      medusaMode: data.medusa_mode || 'device',
      medusaFlags: data.medusa_flags || MEDUSA_FLAGS,
      forcePlayerV1: data.force_player_v1 === true,
      disablePreload: data.disable_preload === true,
      disableVideoTab: data.disable_video_tab === true
    };
    cachedConfig = policy;
    cacheTime = now;
    return { status: { changed: true }, policy };
  } catch (error) {
    if (cachedConfig) return { status: { changed: false }, policy: cachedConfig };
    return { status: { changed: false }, policy: {
      versionCode: VERSION_CODE, versionName: VERSION_NAME,
      detailVersionCode: DETAIL_VERSION_CODE, detailVersionName: DETAIL_VERSION_NAME,
      detailField21: DETAIL_FIELD21, playerField21: 'player_device_level',
      preloadField21: 'preload_device_level', videoTabField21: 'video_tab_device_level',
      videoTabDeviceLevel: VIDEO_TAB_DEVICE_LEVEL, playerDeviceLevel: PLAYER_DEVICE_LEVEL,
      preloadDeviceLevel: PRELOAD_DEVICE_LEVEL, medusaMode: 'device', medusaFlags: MEDUSA_FLAGS,
      forcePlayerV1: false, disablePreload: false, disableVideoTab: false
    }};
  }
}

export { routeOptions, effectiveOrder };

export async function refreshPlaybackConfig(fetcher, { signal } = {}) {
  cachedConfig = null;
  cacheTime = 0;
  return playbackConfig(fetcher, { stale: false, signal });
}