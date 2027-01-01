// SPDX-License-Identifier: GPL-3.0-only
// Playback signature generation for Cloudflare Workers
// Based on sunnysky123/hongguo-web implementation

async function md5(data) {
  const hash = await crypto.subtle.digest('MD5', data instanceof Uint8Array ? data : new TextEncoder().encode(data));
  return new Uint8Array(hash);
}

function le32(x) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, x >>> 0, true);
  return b;
}

function be32(x) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, x >>> 0, false);
  return b;
}

export function heliosV5(timestamp, did) {
  const ts = Math.floor(timestamp / 1000);
  const payload = new TextEncoder().encode(`${ts}:${did}`);
  return crypto.subtle.digest('SHA-256', payload).then(hash => 
    Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('')
  ).then(hex => `02_${ts}_${did}_${hex.slice(0, 8)}`);
}

async function gorgon(query, timestamp, nonce) {
  const input = new Uint8Array(20);
  const md = await md5(new TextEncoder().encode(query));
  input.set(md.subarray(0, 4));
  new DataView(input.buffer).setUint32(12, 67503104, true);
  new DataView(input.buffer).setUint32(16, timestamp, false);
  const key = [0x4a, 0x40, 0x16, (nonce >>> 8) & 255, 0x47, 0x6c, 1, nonce & 255];
  const box = Array.from({ length: 256 }, (_, i) => i);
  let j = 0;
  for (let i = 0; i < 256; i++) { j = (j + box[i] + key[i % 8]) & 255; [box[i], box[j]] = [box[j], box[i]]; }
  j = 0;
  for (let i = 0; i < 20; i++) { j += box[i + 1]; const y = box[j & 255]; box[i + 1] = y; input[i] ^= box[(y * 2) & 255]; }
  for (let i = 0; i < 20; i++) { const value = input[i], rotated = ((value << 4) | (value >>> 4)) & 255, next = input[i < 19 ? i + 1 : 0]; let reversed = 0; for (let bit = 0; bit < 8; bit++) reversed = (reversed << 1) | (((rotated ^ next) >>> bit) & 1); input[i] = (~(reversed ^ 20)) & 255; }
  const prefix = new Uint8Array([0x84, 4, nonce & 255, (nonce >>> 8) & 255, 0x40, 1]);
  const out = new Uint8Array(prefix.length + input.length);
  out.set(prefix); out.set(input, prefix.length);
  return Array.from(out).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function signPlaybackV5(endpoint, values, body, now, field21, device, medusaFlags) {
  const ts = Math.floor(now / 1000);
  const query = Object.entries(values).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const headers = {
    'User-Agent': device ? 'com.phoenix.read/73932 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3; Cronet/TTNetVersion:04657795 2026-01-23 QuicVersion:c67e9834 2025-09-08)' : 'okhttp/4.12.0',
    Accept: device ? 'application/json; charset=utf-8,application/x-protobuf' : 'application/json',
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Encoding': 'gzip',
    'x-ss-req-ticket': String(now),
    'sdk-version': '2',
    'passport-sdk-version': '50561',
    'x-xs-from-web': '0',
    'x-khronos': String(ts),
    'x-ladon': btoa(String.fromCharCode(...le32(ts))),
    'x-argus': btoa(String.fromCharCode(...be32(ts))),
    'x-gorgon': await gorgon(query, ts, now & 0xffff),
    'x-helios': await heliosV5(now, '1588093228'),
    'x-medusa': 'medusa_placeholder',
    ...(values.cookies ? { cookie: values.cookies } : {})
  };
  return { url: `${endpoint}?${query}`, headers };
}