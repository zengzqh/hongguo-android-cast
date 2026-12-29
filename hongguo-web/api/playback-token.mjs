// SPDX-License-Identifier: GPL-3.0-only
// Session-bound, encrypted playback handoff across stateless Pages isolates.
import { Buffer } from 'node:buffer';
import { mediaAllowed } from './official.mjs';
import { APP_FALLBACK_UA, APP_MEDIA_UA } from './app-playback.mjs';

const encoder = new TextEncoder();
const MAX_TOKEN = 7000;
const TTL = 15 * 60 * 1000;
const keyValue = value => typeof value === 'string' && /^[a-f\d]{32}$/i.test(value) ? value.toLowerCase() : '';
const sourceValue = value => value === 'app' || value === 'web' ? value : 'web';

function variant(value) {
  if (!value || typeof value.url !== 'string' || value.url.length > 16384 || !mediaAllowed(value.url) || value.contentKey && !keyValue(value.contentKey)) return null;
  const source = sourceValue(value.source);
  return { url: value.url, source, ...(keyValue(value.contentKey) ? { contentKey: keyValue(value.contentKey) } : {}), ...(source === 'app' && [APP_MEDIA_UA, APP_FALLBACK_UA].includes(value.userAgent) ? { userAgent: value.userAgent } : {}) };
}

export function tokenPlan(plan) {
  const primary = variant(plan);
  if (!primary) return null;
  const variants = Array.isArray(plan.variants) ? plan.variants.map(value => variant({ ...value, source: value?.source || primary.source })).filter(Boolean).slice(0, 7) : [];
  const expires = Number(plan.urlExpiresAt);
  return { ...primary, variants, ...(Number.isFinite(expires) && expires > 0 && expires <= 4102444800 ? { urlExpiresAt: expires } : {}), ...(Number.isSafeInteger(plan.identityGeneration) && plan.identityGeneration >= 0 ? { identityGeneration: plan.identityGeneration } : {}) };
}

async function key(password, userId) {
  if (!password || !userId || typeof crypto.subtle?.digest !== 'function') return null;
  const material = await crypto.subtle.digest('SHA-256', encoder.encode(`hongguo-web-media:${password}:${userId}`));
  return crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
const aad = (userId, seriesId, vid) => encoder.encode(`hongguo-web-media:${userId}:${seriesId}:${vid}`);
const compact = plan => [plan.url, plan.source, plan.contentKey || '', plan.userAgent === APP_FALLBACK_UA ? 1 : 0];

export async function packMediaToken(plan, password, userId, seriesId, vid, now = Date.now()) {
  const value = tokenPlan(plan), cryptoKey = await key(password, userId);
  if (!value || !cryptoKey) return '';
  const expires = Math.min(now + TTL, value.urlExpiresAt ? value.urlExpiresAt * 1000 : Infinity);
  if (!Number.isFinite(expires) || expires <= now) return '';
  const variants = value.variants.slice();
  let plaintext;
  do {
    plaintext = encoder.encode(JSON.stringify([expires, compact(value), variants.map(compact), value.identityGeneration ?? 0]));
    if (3 + Math.ceil((plaintext.length + 28) * 4 / 3) <= MAX_TOKEN) break;
    if (!variants.length) return '';
    variants.pop();
  } while (true);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(userId, seriesId, vid) }, cryptoKey, plaintext);
  return `v1_${Buffer.concat([Buffer.from(iv), Buffer.from(encrypted)]).toString('base64url')}`;
}

export async function unpackMediaToken(token, password, userId, seriesId, vid, now = Date.now()) {
  if (typeof token !== 'string' || token.length > MAX_TOKEN || !/^v1_[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const cryptoKey = await key(password, userId); if (!cryptoKey) return null;
    const raw = Buffer.from(token.slice(3), 'base64url'); if (raw.length < 29) return null;
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12), additionalData: aad(userId, seriesId, vid) }, cryptoKey, raw.subarray(12));
    const [expires, primary, variants, generation] = JSON.parse(Buffer.from(data).toString('utf8'));
    if (!Number.isSafeInteger(expires) || expires <= now || expires > now + TTL || !Array.isArray(primary) || !Array.isArray(variants) || variants.length > 7 || !Number.isSafeInteger(generation) || generation < 0) return null;
    const from = row => Array.isArray(row) ? variant({ url: row[0], source: row[1], contentKey: row[2], userAgent: row[3] === 1 ? APP_FALLBACK_UA : APP_MEDIA_UA }) : null;
    const value = from(primary); if (!value) return null;
    return { ...value, seriesId, vid, variants: variants.map(from).filter(Boolean), urlExpiresAt: Math.floor(expires / 1000), identityGeneration: generation };
  } catch { return null; }
}
