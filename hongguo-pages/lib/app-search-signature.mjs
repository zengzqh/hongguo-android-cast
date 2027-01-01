// SPDX-License-Identifier: GPL-3.0-only
// App search signature for Cloudflare Workers

export const APP_SEARCH_API = 'https://api5-normal-sinfonlinea.fqnovel.com/reading/bookapi/search/tab/v';
const APP_SEARCH_UA = 'com.phoenix.read/73932 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3; Cronet/TTNetVersion:04657795 2026-01-23 QuicVersion:c67e9834 2025-09-08)';

async function md5(data) {
  const hash = await crypto.subtle.digest('MD5', data instanceof Uint8Array ? data : new TextEncoder().encode(data));
  return new Uint8Array(hash);
}

async function gorgon(query, timestamp, nonce) {
  const input = new Uint8Array(20);
  const md = await md5(new TextEncoder().encode(query));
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

async function heliosV5(timestamp, appVersion) {
  const payload = new TextEncoder().encode(`${timestamp}:${appVersion}`);
  const hash = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function signedAppSearch({ keyword, page, cursor, identity }) {
  const now = Date.now(), ts = Math.floor(now / 1000);
  const values = {
    aid: '8662', app_name: 'novelread', version_code: '73932', version_name: '7.3.9.32',
    update_version_code: '73932', manifest_version_code: '73932',
    os: 'android', ssmix: 'a', channel: 'update_64',
    device_platform: 'android', device_type: '25053RT47C', device_brand: 'Redmi',
    os_version: '16', os_api: '36', ac: 'wifi', language: 'zh',
    host_abi: 'arm64-v8a', iid: identity.iid, cdid: identity.cdid, device_id: identity.device_id,
    keyword: keyword.trim(), page: String(page), tab_type: '11', bottom_tab_type: '7',
    need_personal_recommend: '1', pv_player: '73932', compliance_status: '0',
    player_so_load: '1', is_android_pad_screen: '0',
    ...(cursor?.search_id ? { search_id: cursor.search_id } : {}),
    ...(cursor?.passback ? { passback: cursor.passback } : {}),
    ...(cursor?.next_offset != null ? { next_offset: String(cursor.next_offset) } : {})
  };
  const query = Object.entries(values).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const headers = {
    'User-Agent': APP_SEARCH_UA,
    Accept: 'application/json; charset=utf-8',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    'x-ss-req-ticket': String(now),
    'sdk-version': '2',
    'x-xs-from-web': '0',
    'x-khronos': String(ts),
    'x-ladon': btoa(String.fromCharCode(0,0,0,ts)),
    'x-argus': btoa(String.fromCharCode(0,0,0,ts)),
    'x-gorgon': await gorgon(query, ts, now & 0xffff),
    'x-helios': await heliosV5(ts, '1588093228'),
    ...(identity.cookies ? { cookie: identity.cookies } : {})
  };
  return { url: `${APP_SEARCH_API}?${query}`, headers };
}