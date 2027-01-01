// SPDX-License-Identifier: GPL-3.0-only
// App playback for Cloudflare Workers

import { fail, ID, EPISODE, publicHttpsUrl, mediaAllowed, clean, text } from './official.mjs';
import { heliosV5, signPlaybackV5 } from './playback-signature.mjs';
import { playbackConfig, routeOptions, effectiveOrder } from './playback-config.mjs';
import { ensureIdentity, markIdentity, resetIdentity } from './playback-store.mjs';

const REGISTER = 'https://log5-applog-lf.fqnovel.com/service/2/device_register/?tt_data=a&cronet_version=8d40f833_2026-03-03&ttnet_version=4.2.243.31-douyin&use_store_region_cookie=1';
const DETAIL = 'https://api5-normal-sinfonlineb.fqnovel.com/novel/player/video_detail/v1/';
const PLAYER = 'https://api5-normal-sinfonlinea.fqnovel.com/novel/player/multi_video_model/player/v1';
const PRELOAD = 'https://reading.snssdk.com/novel/player/multi_video_model/preload/v1';
const PRELOAD_BACKUP = 'https://api5-normal-sinfonlineb.fqnovel.com/novel/player/multi_video_model/preload/v1';
const TAB = 'https://api5-normal-sinfonlineb.fqnovel.com/reading/bookapi/video_tab/multi_video_model/v1/';
const TAB_ALT = 'https://api5-normal-hl.fqnovel.com/reading/bookapi/video_tab/multi_video_model/v1/';
const CATALOG = 'https://api5-normal-sinfonlinea.fqnovel.com/reading/bookapi/bookmall/tab/v1/';

const MAX_JSON = 2 * 1024 * 1024;
const REGISTER_UA = 'com.phoenix.read/72232 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)';
const TAB_UA = 'com.phoenix.read/73932 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3; Cronet/TTNetVersion:04657795 2026-01-23 QuicVersion:c67e9834 2025-09-08)';
const VIDEO_UA = 'com.phoenix.read/71332 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3; Cronet/TTNetVersion:04657795 2026-01-23 QuicVersion:c67e9834 2025-09-08)';
export const APP_MEDIA_UA = 'com.phoenix.read/74332 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)';
export const APP_FALLBACK_UA = VIDEO_UA;

const autoRotated = new Map();
export function clearPlaybackRotation(userId) { autoRotated.delete(userId); }

export function gzip(data) {
  if (typeof CompressionStream !== 'function') throw fail('当前运行环境不支持 gzip 压缩', 'APP_INVALID_RESPONSE');
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).arrayBuffer().then(v => new Uint8Array(v));
}

function identifier(value, key) { return exact(value?.[`${key}_str`]) || exact(value?.[key]); }

export function preserveIds(raw) {
  return raw.replace(/(")(?:device_id|install_id|series_id|video_id|vid|item_id|episode_id)(?:_str)?("\s*:\s*)(-?\d{16,})(?=\s*[,}\]])/g, '$1$2"$3"$4');
}

async function bounded(response, max = 2 * 1024 * 1024) {
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > max) { await response.body?.cancel().catch(() => {}); throw fail('App 接口响应超过大小限制', 'APP_INVALID_RESPONSE'); }
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try { while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > max) { await reader.cancel().catch(() => {}); throw fail('App 接口响应超过大小限制', 'APP_INVALID_RESPONSE'); } chunks.push(value); } } finally { reader.releaseLock(); }
  return new Uint8Array(chunks.reduce((sum, c) => sum + c.byteLength, 0)).set(chunks.flat());
}

async function jsonResponse(response) {
  let data = await bounded(response);
  if (response.headers.get('content-encoding')?.toLowerCase() === 'gzip' && data[0] === 0x1f && data[1] === 0x8b) data = await gunzip(data);
  if (!data.length || !new TextDecoder().decode(data).trim()) throw fail(response.headers.get('retry-after') ? '播放服务繁忙，请稍后重试' : 'App 接口未返回有效数据', response.headers.get('retry-after') ? 'APP_SERVICE_BACKOFF' : 'APP_EMPTY_RESPONSE', 502);
  try { return JSON.parse(preserveIds(new TextDecoder().decode(data))); } catch { throw fail('App 接口响应格式无效', 'APP_INVALID_RESPONSE'); }
}

function gunzip(data) {
  if (typeof DecompressionStream !== 'function') throw fail('当前运行环境不支持 gzip 解压', 'APP_INVALID_RESPONSE');
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(v => new Uint8Array(v));
}

function registrationCookies(headers) {
  const raw = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [headers.get('set-cookie') || ''];
  const kept = new Set();
  for (const value of raw) for (const entry of value.split(/,(?=\s*[A-Za-z0-9_-]+=)/)) {
    const pair = entry.split(';', 1)[0].trim(), name = pair.split('=', 1)[0];
    if (['store-region', 'store-region-src', 'install_id', 'ttreq'].includes(name) && pair.includes('=')) kept.add(pair);
  }
  return [...kept].join('; ');
}

function exact(value, key) { const v = value?.[`${key}_str`] ?? value?.[key]; return typeof v === 'string' && /^[1-9]\d{0,29}$/.test(v) ? v : typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? String(v) : ''; }

async function ttEncrypt(compressed) {
  const random = crypto.getRandomValues(new Uint8Array(32));
  const hash1 = await crypto.subtle.digest('SHA-512', random);
  const hash2 = await crypto.subtle.digest('SHA-512', new Uint8Array([...hash1, ...random]));
  const key = await crypto.subtle.importKey('raw', hash2.slice(0, 16), 'AES-CBC', false, ['encrypt']);
  const plain = new Uint8Array([...await crypto.subtle.digest('SHA-512', compressed), ...compressed]);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-CBC', iv: hash2.slice(16, 32) }, key, plain);
  return new Uint8Array([...new Uint8Array([0x74, 0x63, 0x05, 0x10, 0x00, 0x00]), ...random, ...new Uint8Array(encrypted)]);
}

async function gorgon(query, timestamp, nonce) {
  const input = new Uint8Array(20);
  const md = await crypto.subtle.digest('MD5', new TextEncoder().encode(query));
  new Uint8Array(md).slice(0, 4).forEach((b, i) => input[i] = b);
  new DataView(input.buffer).setUint32(12, 67503104, true);
  new DataView(input.buffer).setUint32(16, timestamp, false);
  const key = [0x4a, 0x40, 0x16, (nonce >>> 8) & 255, 0x47, 0x6c, 1, nonce & 255];
  const box = Array.from({ length: 256 }, (_, i) => i); let j = 0;
  for (let i = 0; i < 256; i++) { j = (j + box[i] + key[i % 8]) & 255; [box[i], box[j]] = [box[j], box[i]]; }
  j = 0; for (let i = 0; i < 20; i++) { j += box[i + 1]; const y = box[j & 255]; box[i + 1] = y; input[i] ^= box[(y * 2) & 255]; }
  for (let i = 0; i < 20; i++) { const value = input[i], rotated = ((value << 4) | (value >>> 4)) & 255, next = input[i < 19 ? i + 1 : 0]; let reversed = 0; for (let bit = 0; bit < 8; bit++) reversed = (reversed << 1) | (((rotated ^ next) >>> bit) & 1); input[i] = (~(reversed ^ 20)) & 255; }
  return Array.from(new Uint8Array([...new Uint8Array([0x84, 4, nonce & 255, (nonce >>> 8) & 255, 0x40, 1]), ...input])).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function registerDevice(fetcher, signal, background) {
  const now = Date.now(), cdid = crypto.randomUUID();
  const header = { display_name: '红果免费短剧', update_version_code: 73932, manifest_version_code: 73932, app_version_minor: '7.3.9.32', aid: 8662, channel: 'update_64', package: 'com.phoenix.read', app_version: '7.3.9.32', version_code: 73932, sdk_version: '3.7.0-rc.34-fanqie-xiaoshuo', sdk_target_version: 29, git_hash: '3a88f4e', os: 'Android', os_version: '16', os_api: 36, device_model: '25053RT47C', device_brand: 'Redmi', device_manufacturer: 'Redmi', cpu_abi: 'arm64-v8a', release_build: 'b5e187f', density_dpi: 520, display_density: 'mdpi', resolution: '1280x2772', language: 'zh', timezone: 8, access: 'wifi', not_request_sender: 0, carrier: 'CHINA MOBILE', mcc_mnc: '46000', rom: 'eng.root.20231116.160340', rom_version: 'W528JS release-keys', cdid, sig_hash: '56a962410c494bbaf0b58dba20cae56f', openudid: Array.from(crypto.getRandomValues(new Uint8Array(8))).map(b => b.toString(16).padStart(2, '0')).join(''), clientudid: crypto.randomUUID(), ipv6_list: [], region: 'CN', tz_name: 'Asia/Shanghai', tz_offset: 28800, sim_region: 'cn', sim_serial_number: [], oaid_may_support: false, req_id: crypto.randomUUID(), device_platform: 'android', custom: { account_region_src: 'fallback', account_region: 'cn', host_bit: 64, dragon_device_type: 'phone' }, pre_installed_channel: '', apk_first_install_time: now, is_system_app: 0, sdk_flavor: 'china', guest_mode: 0 };
  const data = await ttEncrypt(await gzip(new TextEncoder().encode(JSON.stringify({ magic_tag: 'ss_app_log', header, _gen_time: now }))));
  const headers = { 'User-Agent': 'com.phoenix.read/72232 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)', 'Content-Type': 'application/octet-stream', 'log-encode-type': 'gzip', 'x-ss-dp': '8662', 'x-ss-req-ticket': String(now), 'x-vc-bdturing-sdk-version': '4.0.3.cn', lc: '101', 'sdk-version': '2', 'passport-sdk-version': '5051452', 'x-neptune': '-8|50:51:59:30:40:47:49:39', 'x-ss-stub': Array.from(await crypto.subtle.digest('MD5', data)).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase() };
  const controller = new AbortController(), abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true }); if (signal?.aborted) abort(); const timer = setTimeout(abort, 8000);
  try {
    const response = await fetcher(REGISTER, { method: 'POST', headers, body: new Uint8Array(data), redirect: 'manual', signal: controller.signal });
    if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`匿名播放设备登记失败（HTTP ${response.status}）`, 'DEVICE_REGISTRATION_FAILED', 502); }
    const result = await jsonResponse(response);
    if (result.code !== undefined && Number(result.code) !== 0 || result.Code !== undefined && Number(result.Code) !== 0) throw fail('匿名播放设备登记被拒绝，请稍后重试', 'DEVICE_REGISTRATION_FAILED', 502);
    const device_id = exact(result, 'device_id'), iid = exact(result, 'install_id');
    if (!device_id || !iid) throw fail('匿名播放设备登记未返回有效身份', 'DEVICE_REGISTRATION_FAILED', 502);
    const identity = { device_id, iid, cdid, cookies: registrationCookies(response.headers) };
    const warm = warmup(fetcher, identity, now).catch(() => {});
    if (background) try { background(warm); } catch {}
    return identity;
  } catch (error) { if (signal?.aborted) throw error; if (error?.code) throw error; throw fail('匿名播放设备登记失败，请检查网络后重试', 'DEVICE_REGISTRATION_FAILED', 502); }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

async function warmup(fetcher, identity, now) {
  const ts = Math.floor(now / 1000);
  const values = { iid: identity.iid, device_id: identity.device_id, ac: 'wifi', channel: 'update_64', aid: '8662', app_name: 'novelread', version_code: '74332', version_name: '7.4.3.32', device_platform: 'android', os: 'android', ssmix: 'a', device_type: '25053RT47C', device_brand: 'Redmi', language: 'zh', os_api: '36', os_version: '16', manifest_version_code: '74332', resolution: '1280*2772', dpi: '520', update_version_code: '74332', host_abi: 'arm64-v8a', dragon_device_type: 'phone', pv_player: '74332', compliance_status: '0', need_personal_recommend: '1', player_so_load: '1', is_android_pad_screen: '0', cdid: identity.cdid, tab_type: '16', bottom_tab_type: '7' };
  const query = Object.entries(values).map(([k, v]) => `${k}=${v}`).join('&');
  const headers = { accept: 'application/json; charset=utf-8,application/x-protobuf', 'x-ss-req-ticket': String(now), 'sdk-version': '2', 'x-xs-from-web': '0', 'x-khronos': String(ts), 'x-ladon': btoa(String.fromCharCode(0,0,0,ts)), 'x-argus': btoa(String.fromCharCode(0,0,0,ts)), 'x-gorgon': await gorgon(query, ts, now & 0xffff), 'x-helios': heliosV5(ts, '1588093228'), 'user-agent': 'com.phoenix.read/74332 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)', ...(identity.cookies ? { cookie: identity.cookies } : {}) };
  try { const response = await fetcher(`https://api5-normal-sinfonlinea.fqnovel.com/reading/bookapi/bookmall/tab/v1/?${query}`, { method: 'GET', headers, redirect: 'manual', signal: AbortSignal.timeout(7000) }); await response.body?.cancel().catch(() => {}); } catch {}
}

function cronet(code) { return `com.phoenix.read/${code} (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3; Cronet/TTNetVersion:8d40f833 2026-03-03 QuicVersion:21ac1950 2025-11-18)`; }

function query(identity, policy, detail = false) {
  const code = String(detail ? policy.detailVersionCode : policy.versionCode), name = detail ? policy.detailVersionName : policy.versionName;
  return { aid: '8662', app_name: 'novelread', version_code: code, version_name: name, update_version_code: code, manifest_version_code: code, os: 'android', ssmix: 'a', channel: 'update_64', device_platform: 'android', device_type: '25053RT47C', device_brand: 'Redmi', os_version: '16', os_api: '36', ac: 'wifi', language: 'zh', host_abi: 'arm64-v8a', iid: identity.iid, cdid: identity.cdid, device_id: identity.device_id };
}

async function send(fetcher, request, signal) {
  const target = new URL(request.url);
  if (target.protocol !== 'https:' || target.port || target.username || target.password || target.hash || !['fqnovel.com', 'snssdk.com'].some(d => target.hostname === d || target.hostname.endsWith('.' + d)) || ![DETAIL, PLAYER, PRELOAD, PRELOAD_BACKUP, TAB, TAB_ALT].some(e => target.origin + target.pathname === e)) throw fail('App 片源服务地址无效', 'INVALID_UPSTREAM', 400);
  const response = await fetcher(request.url, { method: request.method, headers: request.headers, ...(request.body === null ? {} : { body: request.body }), redirect: 'manual', signal });
  if (response.status !== 200) { await response.body?.cancel().catch(() => {}); throw fail(`App 接口暂不可用（HTTP ${response.status}）`, 'APP_HTTP_ERROR', 502); }
  return jsonResponse(response);
}

export function parseAppDetail(value, seriesId) {
  if (!value || typeof value !== 'object') throw fail('App 分集接口响应格式无效', 'APP_INVALID_RESPONSE');
  const code = Object.hasOwn(value, 'code') ? value.code : value.Code;
  if (code !== 0 && code !== '0' || Object.hasOwn(value, 'error_code') && value.error_code !== 0 && value.error_code !== '0') throw fail('App 接口暂未提供这部剧的分集', 'BUSINESS_REJECTED', 403);
  const video = value.data?.video_data;
  if (!video || exact(video, 'series_id') !== seriesId) throw fail('App 详情返回的剧集与请求不一致', 'IDENTITY_MISMATCH');
  const rows = Array.isArray(video.video_list) ? video.video_list : [];
  if (!rows.length || rows.length > 2000) throw fail('App 接口未返回有效分集', 'APP_INVALID_RESPONSE');
  const seen = new Set();
  const episodes = rows.map((row, index) => { const vid = exact(row, 'vid'), indexValue = Number(row?.vid_index); if (!vid || row?.series_id != null && exact(row, 'series_id') !== seriesId || seen.has(vid)) throw fail('App 详情分集数据异常或重复', 'APP_INVALID_RESPONSE'); seen.add(vid); return { vid, index: Number.isSafeInteger(indexValue) && indexValue > 0 ? indexValue : index + 1, locked: row.disable_play === true, availability: 'unknown' }; }).sort((a, b) => a.index - b.index);
  const count = Number(video.episode_cnt);
  if (Number.isFinite(count) && count > episodes.length) throw fail('App 分集接口返回的列表不完整', 'APP_INVALID_RESPONSE');
  const cover = text(video.series_cover || video.cover_url, 4096);
  const rawTags = typeof video.category_schema === 'string' && video.category_schema.length <= 65536 ? (() => { try { return JSON.parse(video.category_schema); } catch { return []; } })() : video.category_schema;
  const tags = Array.isArray(rawTags) ? [...new Set(rawTags.map(v => clean(v?.name)).filter(Boolean))].slice(0, 8) : [];
  return { seriesId, title: text(video.series_title, 200) || '未命名短剧', coverUrl: imageAllowed(cover) ? cover : '', description: text(video.series_intro), episodeCount: episodes.length, episodeLabel: text(video.episode_right_text, 80), episodes, complete: true, previewOnly: false, source: 'app', ...(tags.length ? { tags } : {}), ...(typeof video.is_multi_season === 'boolean' ? { multiSeason: video.is_multi_season } : {}), ...(Number(video.season_index) > 0 ? { seasonIndex: Number(video.season_index) } : {}) };
}

export async function appDetail(fetcher, identity, seriesId, policy, signal) {
  if (!/^[1-9]\d{0,29}$/.test(seriesId)) throw fail('剧集编号无效', 'INVALID_INPUT', 400);
  const payload = { series_id: seriesId, biz_param: { caller_scene: 'single_col', detail_page_version: 0, from_video_id: '', need_all_video_definition: false, need_mp4_align: false, source: 4, video_id_type: 1 } };
  const body = await gzip(new TextEncoder().encode(JSON.stringify(payload)));
  const real = policy.medusaMode === 'device';
  const signed = await signPlaybackV5(DETAIL, query(identity, policy, true), body, Date.now(), policy.detailField21, real, policy.medusaFlags);
  const headers = { ...signed.headers, 'User-Agent': real ? cronet(policy.detailVersionCode) : 'okhttp/4.12.0', Accept: 'application/json', 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': 'gzip' };
  return parseAppDetail(await send(fetcher, { ...signed, method: 'POST', headers }, signal), seriesId);
}

export function registeredContentKey(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > 2048 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(text)) throw fail('App 视频密钥编码无效', 'APP_INVALID_RESPONSE');
  const raw = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  if (raw.length < 3 || raw.length > 1024) throw fail('App 视频密钥长度无效', 'APP_INVALID_RESPONSE');
  const tagLength = (raw[0] ^ raw[1] ^ raw[2]) - 48, length = raw.length - tagLength - 1;
  if (tagLength < 0 || length < 33 || length >= raw.length || tagLength === 0 && raw.length !== 34) throw fail('App 视频密钥结构无效', 'APP_INVALID_RESPONSE');
  if (tagLength) { const seed = raw[raw.length - tagLength - 2] ^ raw[raw.length - tagLength - 1], tag = raw.slice(raw.length - tagLength); for (let i = 0; i < tag.length; i++) tag[i] ^= seed; if (['app_v2', 'web_v2'].includes(new TextDecoder().decode(tag))) throw fail('该视频密钥格式暂不受支持', 'APP_INVALID_RESPONSE'); }
  const decoded = new Uint8Array(length), previous = [250, 85];
  for (let i = 0; i < length; i++) { const current = raw[i + 1], pop = i.toString(2).split('1').length - 1; decoded[i] = ((previous[i & 1] ^ current) - 21 - pop) & 255; previous[i & 1] = current; }
  const key = decoded.slice(1, 33), hex = new TextDecoder().decode(key);
  if ([...key].some(b => b > 127) || !/^[0-9a-f]{32}$/i.test(hex)) throw fail('App 视频密钥格式无效', 'APP_INVALID_RESPONSE');
  return hex;
}

async function mediaUrl(value, keySeed) {
  const raw = typeof value === 'string' ? value.trim().replace(/\\u0026/gi, '&').replace(/\\u002f/gi, '/').replace(/\\\\/g, '/').replace(/&amp;/gi, '&') : '';
  if (raw.startsWith('https://')) return publicHttpsUrl(raw) ? raw : '';
  if (!raw || raw.length > 32768 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(raw) || raw.length % 4 === 1) return '';
  const bytes = Uint8Array.from(atob(raw.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const decoded = new TextDecoder().decode(bytes);
  if (decoded.startsWith('https://')) return publicHttpsUrl(decoded) ? decoded : '';
  if (typeof keySeed !== 'string' || keySeed.length > 512 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(keySeed) || bytes.length < 20 || bytes[0] !== 0xa8 || bytes[2] !== 1 || bytes[3] !== 0) return '';
  const seed = Uint8Array.from(atob(keySeed.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (seed.length < 8 || seed.length > 256) return '';
  const hash1 = await crypto.subtle.digest('SHA-512', seed);
  const hash2 = await crypto.subtle.digest('SHA-512', new Uint8Array([...hash1, ...new Uint8Array([0x4d, 0xd4, 0xc2, 0xe6, 0xb8, 0x31, 0x62, 0x09, 0x0e, 0x52, 0xb3, 0xc7, 0xa6, 0x73, 0x3b, 0xa4, 0x1c, 0xb2, 0x46, 0x2b, 0x82, 0x9a, 0xb5, 0x8a, 0x19, 0x6b, 0x39, 0xdb, 0x57, 0x17, 0x75, 0x24, 0xf4, 0x9b, 0xaf, 0x7f, 0x08, 0xe8, 0xd6, 0x8d, 0x26, 0xa7, 0x2e, 0x37, 0xc1, 0xa9, 0x5a, 0x2f, 0x1f, 0x05, 0xa5, 0x18, 0x92, 0xae, 0xf2, 0x94, 0x97, 0x32, 0xb6, 0x2a, 0x38, 0xaad, 0x58])]));
  const length = Math.floor((bytes.length - 4) / 16) * 16;
  try {
    const key = await crypto.subtle.importKey('raw', hash2.slice(0, 16), { name: 'AES-CBC', iv: hash2.slice(16, 32) }, false, ['decrypt']);
    const plaintext = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: hash2.slice(16, 32) }, key, bytes.slice(4, 4 + length)));
    const padding = plaintext[plaintext.length - 1];
    if (padding >= 1 && padding <= 16 && padding <= plaintext.length && plaintext.slice(-padding).every(b => b === padding)) plaintext = plaintext.slice(0, -padding);
    while (plaintext.length && plaintext[plaintext.length - 1] === 0) plaintext = plaintext.slice(0, -1);
    const url = new TextDecoder().decode(plaintext);
    return url.startsWith('https://') && publicHttpsUrl(url) ? url : '';
  } catch { return ''; }
}

function size(row) { for (const item of [row, row.video_meta]) if (item) for (const names of [['vwidth', 'vheight'], ['width', 'height']]) { const pair = names.map(k => Number(item[k])); if (pair.every(v => Number.isFinite(v) && v > 0 && v <= 16384)) return pair; } return [0, 0]; }

function envelopeModel(value, vid) {
  if (!value || typeof value !== 'object') throw fail('App 接口未返回本集片源模型', 'APP_INVALID_RESPONSE');
  const code = Object.hasOwn(value, 'code') ? value.code : value.Code;
  if (code !== 0 && code !== '0') throw fail('App 接口暂未提供本集播放信息', 'BUSINESS_DENIED', 403);
  const data = value.data, group = data?.['1004'] || data?.video_model_data?.['1004'], entries = data?.video_model_data, payload = data?.[vid] || group?.[vid] || entries?.[vid];
  assertEnvelope(value, data, group, entries, payload);
  assertEpisode([value, data, group, entries, payload], vid);
  if (!payload) throw fail('App 接口未返回所选分集', 'APP_INVALID_RESPONSE', 502);
  let model = payload.video_model;
  if (typeof model === 'string') { try { model = JSON.parse(preserveIds(model)); } catch { throw fail('App 片源模型响应格式无效', 'APP_INVALID_RESPONSE'); } }
  assertEnvelope(model); assertEpisode([model], vid);
  if (!model || typeof model !== 'object' || Array.isArray(model)) throw fail('App 接口未返回本集片源模型', 'APP_INVALID_RESPONSE');
  return model;
}

function rowsOf(model) { return Array.isArray(model.video_list) ? model.video_list : model.video_list && typeof model.video_list === 'object' ? Object.values(model.video_list) : []; }

async function parseModel(model, vid, { fallback = false, minimumPixels = 0 } = {}) {
  assertEnvelope(model); assertEpisode([model], vid);
  const rows = rowsOf(model);
  if (!rows.length || rows.length > 128) throw fail('App 接口未返回可用清晰度', 'APP_INVALID_RESPONSE');
  const ranked = []; let incomplete = false, missingPixels = 0;
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const codec = String(row.codec_type || row.video_meta?.codec_type || '').trim().toLowerCase(), rank = ['h264', 'avc', 'avc1'].includes(codec) ? 0 : ['hevc', 'h265', 'hvc1', 'hev1', 'bytevc1'].includes(codec) ? 1 : 2;
    if (rank === 2) continue;
    const [width, height] = size(row), qualityValue = row.quality_desc || row.definition || row.video_meta?.definition || row.height || row.vheight, quality = text(typeof qualityValue === 'number' ? String(qualityValue) : qualityValue, 60), pixels = width && height ? Math.min(width, height) : Number(quality.match(/\d+/)?.[0] || 0);
    if (minimumPixels && (!width || !height || pixels < minimumPixels)) continue;
    const spade = row.spade_a || row.encrypt_info?.spade_a, encryption = row.encrypt_info?.encrypt ?? row.encrypt;
    const candidates = [row.main_url, row.backup_url, ...(Array.isArray(row.backup_url_list) ? row.backup_url_list.slice(0, 16) : [])];
    if (!spade && ![false, 0, '0', 'false'].includes(encryption)) { if (encryption == null && candidates.some(v => typeof v === 'string' && v)) { incomplete = true; missingPixels = Math.max(missingPixels, width && height ? pixels : 0); } continue; }
    let contentKey = null; if (spade) { try { contentKey = registeredContentKey(spade); } catch { continue; } }
    for (const candidate of candidates) { const url = await mediaUrl(candidate, model.key_seed); if (url) ranked.push({ url, contentKey, codec: rank ? 'hevc' : 'h264', quality, width, height, pixels, rank, source: 'app', vid, userAgent: fallback ? 'com.phoenix.read/71332 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3; Cronet/TTNetVersion:04657795 2026-01-23 QuicVersion:c67e9834 2025-09-08)' : 'com.phoenix.read/74332 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)' }); }
  }
  ranked.sort((a, b) => a.rank - b.rank || b.pixels - a.pixels);
  const seen = new Set(), unique = ranked.filter(item => { const key = `${item.url}:${item.contentKey || ''}`; if (seen.has(key)) return false; seen.add(key); return true; });
  if (!unique.length) { const error = fail('本集暂无浏览器兼容的 H.264/HEVC 片源或有效密钥', 'NO_COMPATIBLE_SOURCE', 404); if (incomplete) Object.assign(error, { incompleteEncryptionMetadata: true, minimumPixels: missingPixels }); throw error; }
  const { rank, pixels, ...primary } = unique[0];
  return { ...primary, variants: unique.slice(1, 8).map(({ rank, pixels, ...item }) => item) };
}

export async function parseAppModel(value, vid) { return await parseModel(envelopeModel(value, vid), vid); }

function fallbackUrl(value, depth = 0) {
  if (depth > 3) return '';
  if (Array.isArray(value)) { for (const item of value.slice(0, 8)) { const candidate = fallbackUrl(item, depth + 1); if (candidate) return candidate; } return ''; }
  if (value && typeof value === 'object') return fallbackUrl(value.fallback_api, depth + 1);
  if (typeof value !== 'string' || value.length > 16384) return '';
  if (value.trim().startsWith('{') || value.trim().startsWith('[')) { try { const parsed = JSON.parse(value); if (parsed !== value) return fallbackUrl(parsed, depth + 1); } catch { return ''; } }
  const normalized = value.trim().replace(/\\u0026/gi, '&').replace(/\\u002f/gi, '/').replace(/\\\\/g, '/').replace(/&amp;/gi, '&');
  return publicHttpsUrl(normalized, 4096) ? normalized : '';
}

async function fallbackModel(fetcher, value, vid, signal) {
  let target = fallbackUrl(value);
  if (!target) throw fail('App 备用片源服务地址不受支持', 'INVALID_UPSTREAM', 400);
  for (let hop = 0; hop < 4; hop++) {
    const response = await fetcher(target, { method: 'GET', headers: { 'User-Agent': 'com.phoenix.read/71332 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3; Cronet/TTNetVersion:04657795 2026-01-23 QuicVersion:c67e9834 2025-09-08)', Accept: 'application/json' }, redirect: 'manual', signal });
    if ([301, 302, 303, 307, 308].includes(response.status)) { const location = response.headers.get('location'); await response.body?.cancel().catch(() => {}); if (!location || hop === 3) throw fail('App 备用片源跳转次数过多', 'UPSTREAM_REDIRECT'); try { target = fallbackUrl(new URL(location, target).href); } catch { target = ''; } if (!target) throw fail('App 备用片源跳转地址不受支持', 'INVALID_UPSTREAM', 400); continue; }
    if (response.status !== 200) { await response.body?.cancel().catch(() => {}); throw fail(`App 备用片源暂不可用（HTTP ${response.status}）`, 'APP_HTTP_ERROR', 502); }
    const outer = await jsonResponse(response), info = outer.video_info; let model = info?.data;
    if (typeof model === 'string' && model.length <= 2 * 1024 * 1024) { try { model = JSON.parse(preserveIds(model)); } catch { throw fail('App 备用片源模型响应格式无效', 'APP_INVALID_RESPONSE'); } }
    assertEnvelope(outer, info, model); assertEpisode([outer, info, model], vid);
    if (!model || typeof model !== 'object' || Array.isArray(model)) throw fail('App 备用接口未返回本集片源模型', 'APP_INVALID_RESPONSE');
    return model;
  }
  throw fail('App 备用片源跳转次数过多', 'UPSTREAM_REDIRECT');
}

async function resolveAppModel(fetcher, value, vid, signal) {
  const model = envelopeModel(value, vid), rows = rowsOf(model);
  if (rows.length > 128) throw fail('App 接口清晰度列表超出限制', 'APP_INVALID_RESPONSE');
  if (!rows.length) { if (!model.fallback_api) throw fail('App 接口未返回可用清晰度', 'APP_INVALID_RESPONSE'); return await parseModel(await fallbackModel(fetcher, model.fallback_api, vid, signal), vid, { fallback: true }); }
  try { return await parseModel(model, vid); }
  catch (error) {
    if (!error.incompleteEncryptionMetadata || !model.fallback_api) throw error;
    const duration = Number(model.video_duration), videoId = typeof model.video_id === 'string' ? model.video_id.trim() : '';
    if (!videoId || !Number.isFinite(duration) || duration <= 0 || duration > 7200 || !error.minimumPixels) throw error;
    const recovered = await fallbackModel(fetcher, model.fallback_api, vid, signal), recoveredDuration = Number(recovered.video_duration);
    if (recovered.video_id !== videoId || !Number.isFinite(recoveredDuration) || recoveredDuration <= 0 || Math.abs(recoveredDuration - duration) > 0.5) throw fail('App 备用片源编号或完整时长无法确认', 'IDENTITY_MISMATCH');
    return await parseModel(recovered, vid, { fallback: true, minimumPixels: error.minimumPixels });
  }
}

async function routeRequest(identity, vid, policy, route) {
  const tab = route.startsWith('video_tab');
  const endpoint = route === 'player_v1' || route === 'player_v1_device' ? PLAYER : route === 'preload_backup' ? PRELOAD_BACKUP : route === 'video_tab_alt' ? TAB_ALT : tab ? TAB : PRELOAD;
  const values = query(identity, policy), options = routeOptions(policy, route);
  let body = null;
  if (tab) { Object.assign(values, { video_id: vid, video_id_type: '0', device_level: String(policy.videoTabDeviceLevel), need_all_video_definition: '1', need_mp4_align: '0', use_os_player: '0', video_platform: '1024', source: '0', from_video_id: '' }); body = new Uint8Array(); }
  else { const player = endpoint === PLAYER; const payload = { biz_param: { detail_page_version: 0, device_level: player ? policy.playerDeviceLevel : policy.preloadDeviceLevel, disable_digg_stat: false, disable_video_relate_book: false, need_all_video_definition: true, need_mp4_align: false, use_os_player: false, use_server_dns: false, video_platform: 1024 }, mixed_video_id_map: { '1004': [vid] }, dr_scene: player ? 'player' : 'preload' }; body = await gzip(new TextEncoder().encode(JSON.stringify(payload))); }
  const signed = await signPlaybackV5(endpoint, values, body, Date.now(), options.field21, options.device, policy.medusaFlags), headers = { ...signed.headers };
  if (tab) { delete headers['x-ss-stub']; delete headers['Content-Type']; headers['User-Agent'] = options.device ? cronet(policy.versionCode) : TAB_UA; headers.Accept = 'application/json; charset=utf-8'; headers['Accept-Language'] = 'zh-CN,zh;q=0.9'; }
  else { headers['User-Agent'] = options.device ? cronet(policy.versionCode) : 'okhttp/4.12.0'; headers.Accept = options.device ? 'application/json; charset=utf-8,application/x-protobuf' : 'application/json'; if (options.device) headers['x-xs-from-web'] = '0'; headers['Content-Encoding'] = 'gzip'; headers.Connection = 'close'; }
  return { ...signed, body: tab ? null : body, method: tab ? 'GET' : 'POST', headers };
}

export async function appPlayback(fetcher, userId, vid, policy, signal, background) {
  if (!/^v\d+_[A-Za-z0-9_-]{8,128}$/.test(vid)) throw fail('分集编号无效', 'INVALID_INPUT', 400);
  let current = await ensureIdentity(userId, () => registerDevice(fetcher, signal, background));
  let activePolicy = policy;
  const resolve = async identity => {
    let first, fallback;
    for (const route of effectiveOrder(activePolicy)) {
      if (signal?.aborted) throw signal.reason || new Error('请求已取消');
      try {
        const result = await resolveAppModel(fetcher, await send(fetcher, await routeRequest(identity, vid, activePolicy, route), signal), vid, signal);
        if (result.codec === 'h264') return result;
        if (!fallback) fallback = result;
      } catch (error) {
        if (signal?.aborted) throw error;
        if (['BUSINESS_REJECTED', 'APP_SERVICE_BACKOFF', 'IDENTITY_MISMATCH'].includes(error?.code)) throw error;
        if (error?.code === 'BUSINESS_DENIED') { first = error; break; }
        if (!first || first.code === 'APP_EMPTY_RESPONSE') first = error;
      }
    }
    if (fallback) return fallback;
    throw first || fail('App 接口未返回本集片源', 'APP_EMPTY_RESPONSE', 502);
  };
  let result;
  try { result = await resolve(current.identity); }
  catch (error) {
    if (signal?.aborted || !['APP_EMPTY_RESPONSE', 'BUSINESS_DENIED'].includes(error?.code)) throw error;
    const rotation = autoRotated.get(userId), now = Date.now();
    if (rotation && now - rotation.at < 30000 || rotation && now - rotation.window < 600000 && rotation.count >= 3) {
      const refreshed = await playbackConfig(fetcher, { auto: true, signal });
      if (refreshed.status.changed) { activePolicy = refreshed.policy; result = await resolve(current.identity); }
      else throw error;
    } else {
      if (autoRotated.size >= 1000) autoRotated.delete(autoRotated.keys().next().value);
      autoRotated.set(userId, { at: now, window: rotation && now - rotation.window < 600000 ? rotation.window : now, count: rotation && now - rotation.window < 600000 ? rotation.count + 1 : 1 });
      const row = await resetIdentity(userId);
      if (!row.reset) throw error;
      current = await ensureIdentity(userId, () => registerDevice(fetcher, signal, background));
      try { result = await resolve(current.identity); }
      catch (second) {
        if (signal?.aborted || !['APP_EMPTY_RESPONSE', 'BUSINESS_DENIED'].includes(second?.code)) throw second;
        const refreshed = await playbackConfig(fetcher, { auto: true, signal });
        if (!refreshed.status.changed) throw second;
        activePolicy = refreshed.policy; result = await resolve(current.identity);
      }
    }
  }
  await markIdentity(userId, current.generation, current.identity);
  clearPlaybackRotation(userId);
  return result;
}

export async function getAppIdentity(fetcher, userId, env, signal, background) { return ensureIdentity(userId, () => registerDevice(fetcher, signal, background), env); }

function assertEnvelope(...objects) { for (const value of objects) if (value && typeof value === 'object') for (const key of ['Code', 'code', 'error_code']) if (Object.hasOwn(value, key) && value[key] !== 0 && value[key] !== '0') throw fail('App 接口暂未提供本集播放信息', 'BUSINESS_DENIED', 403); if (Object.hasOwn(value, 'is_trial_video')) { if (typeof value.is_trial_video !== 'boolean') throw fail('App 片源试看状态无效', 'APP_INVALID_RESPONSE'); if (value.is_trial_video) throw fail('App 接口仅提供本集试看，未提供完整片源', 'BUSINESS_REJECTED', 403); } }
function assertEpisode(objects, vid) { for (const value of objects) for (const key of ['item_id', 'episode_id']) if (value && Object.hasOwn(value, key) && String(value[key]) !== vid) throw fail('App 片源与所选分集不一致', 'IDENTITY_MISMATCH'); }