// SPDX-License-Identifier: GPL-3.0-only
// Media token packing/unpacking for Cloudflare Workers

const ENCODER = new TextEncoder();

async function deriveKey(password, userId) {
  if (!password || !userId || !crypto.subtle?.digest) return null;
  const material = await crypto.subtle.digest('SHA-256', ENCODER.encode(`hongguo-media:${password}:${userId}`));
  return crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function wrapToken(env, plan, ttl = 3600) {
  const password = env.ACCESS_PASSWORD || 'default-password';
  const userId = env.USER_ID || 'anonymous';
  const key = await deriveKey(password, userId);
  if (!key) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = ENCODER.encode(JSON.stringify({ ...plan, exp: Math.floor(Date.now() / 1000) + ttl }));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: ENCODER.encode(userId) }, key, data);
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);
  return 'v1_' + btoa(String.fromCharCode(...combined)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export async function unwrapToken(env, token) {
  const password = env.ACCESS_PASSWORD || 'default-password';
  const userId = env.USER_ID || 'anonymous';
  if (typeof token !== 'string' || token.length > 8192 || !/^v1_[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const key = await deriveKey(password, userId);
    if (!key) return null;
    const packed = Uint8Array.from(atob(token.slice(3).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (packed.length < 29) return null;
    const iv = packed.subarray(0, 12);
    const encrypted = packed.subarray(12);
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: ENCODER.encode(userId) }, key, encrypted);
    const value = JSON.parse(new TextDecoder().decode(data));
    if (value.exp && value.exp < Math.floor(Date.now() / 1000)) return null;
    return value;
  } catch { return null; }
}

export async function packMediaToken(plan, password, userId, seriesId, vid) {
  const key = await deriveKey(password, userId);
  if (!key) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = ENCODER.encode(JSON.stringify({ ...plan, seriesId, vid }));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: ENCODER.encode(userId) }, key, data);
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);
  return 'v1_' + btoa(String.fromCharCode(...combined)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export async function unpackMediaToken(token, password, userId, seriesId, vid) {
  if (typeof token !== 'string' || token.length > 8192 || !/^v1_[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const key = await deriveKey(password, userId);
    if (!key) return null;
    const packed = Uint8Array.from(atob(token.slice(3).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (packed.length < 29) return null;
    const iv = packed.subarray(0, 12);
    const encrypted = packed.subarray(12);
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: ENCODER.encode(userId) }, key, encrypted);
    const value = JSON.parse(new TextDecoder().decode(data));
    if (value.seriesId !== seriesId || value.vid !== vid) return null;
    return value;
  } catch { return null; }
}