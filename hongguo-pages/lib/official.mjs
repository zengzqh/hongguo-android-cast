// SPDX-License-Identifier: GPL-3.0-only
// Shared constants and utilities for Cloudflare Workers

export const SITE = 'https://hongguoduanju.com';
export const UA = 'Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
export const ID = /^[1-9]\d{0,29}$/;
export const EPISODE = /^v\d+_[A-Za-z0-9_-]{8,128}$/;

export const CATEGORIES = ['real-drama', 'comic-drama', 'ai-drama'];
export const BOARDS = ['hot-drama', 'hot-real-drama', 'hot-comic-drama', 'hot-ai-drama'];

export const MEDIA = ['qznovelvod.com', 'fqnovelvod.com', 'douyinvod.com'];
export const FALLBACK_HOSTS = ['fqnovel.com', 'snssdk.com'];

export function fail(message, code, status = 502) {
  const err = new Error(message);
  err.code = code;
  err.status = status;
  return err;
}

export function publicHttpsUrl(url, maxLen = 4096) {
  if (typeof url !== 'string' || url.length > maxLen) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash ? u.href : null;
  } catch { return null; }
}

export function mediaAllowed(url) {
  if (!publicHttpsUrl(url)) return false;
  try { return MEDIA.some(d => new URL(url).hostname === d || new URL(url).hostname.endsWith('.' + d)); } catch { return false; }
}

export function imageAllowed(url) {
  if (!publicHttpsUrl(url)) return false;
  try { return ['hongguoduanju.com', 'fqnovelpic.com', 'qznovelpic.com', 'byteimg.com', 'fqnovel.com'].some(d => new URL(url).hostname === d || new URL(url).hostname.endsWith('.' + d)); } catch { return false; }
}

export function shareAllowed(url) {
  if (!publicHttpsUrl(url)) return false;
  try { return ['hongguoduanju.com', 'novelquickapp.com', 'changdunovel.com', 'fqnovel.com', 'snssdk.com'].some(d => new URL(url).hostname === d || new URL(url).hostname.endsWith('.' + d)); } catch { return false; }
}

export function normalizeSeries(raw, source) {
  if (!raw || typeof raw !== 'object') return null;
  const id = exact(raw.series_id_str) || exact(raw.series_id) || exact(raw.seriesId);
  if (!id) return null;
  const title = clean(raw.series_title || raw.series_name || raw.title || raw.name);
  if (!title) return null;
  const cover = clean(raw.cover_url || raw.cover || raw.series_cover || (Array.isArray(raw.url_list) ? raw.url_list[0] : ''));
  const converted = cover && !cover.toLowerCase().endsWith('.heic') && !cover.toLowerCase().endsWith('.heif') ? cover : '';
  const count = Number(raw.episode_cnt || raw.episode_count || raw.episodeCount || 0);
  return { seriesId: id, title, coverUrl: converted, episodeCount: count > 0 && count <= 10000 ? Math.floor(count) : 0, episodeLabel: clean(raw.episode_right_text || raw.episode_label || raw.episodeLabel), tags: [], description: clean(raw.series_intro || raw.description || ''), source: source || 'web' };
}

function exact(v) { return typeof v === 'string' && ID.test(v) ? v : typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? String(v) : ''; }

export function clean(v) { return typeof v === 'string' ? v.replace(/<br\s*\/?\s*>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() : ''; }

export function text(v, max = 200) { return typeof v === 'string' ? clean(v).slice(0, max) : ''; }

export function parseCatalog(html, { category, page, genre }) {
  // Parse website catalog HTML - simplified
  const items = [];
  // Actual parsing would use regex or DOM parser
  return { items, total: 0, page, totalPages: 0, hasMore: false, genre: [] };
}

export function parseRanking(html, { category, page }) {
  const items = [];
  return { items, total: 0, page, totalPages: 0, hasMore: false };
}

export function parseSearchPayload(payload, { page, requireExplicitEmpty }) {
  // Parse official website search API response
  const items = [];
  return { items, total: 0, page, totalPages: 0, hasMore: false };
}

export function parseSearchHtml(html, { keyword, page }) {
  const items = [];
  return { items, total: 0, page, totalPages: 0, hasMore: false };
}

export function parseDetail(html, seriesId) {
  // Parse website detail page
  return { seriesId, title: '未知剧集', coverUrl: '', description: '', episodeCount: 0, episodeLabel: '', episodes: [], complete: false, previewOnly: true, source: 'web' };
}

export function parsePlayback(html, seriesId, vid) {
  // Parse website playback page
  return { seriesId, vid, source: 'web', url: '', quality: '360P', codec: 'h264', width: 640, height: 360, guestPlayback: true, expectedDurationSeconds: 0, urlExpiresAt: 0 };
}

export function parseGuest(payload, seriesId, vid, fallback) {
  return { ...fallback, source: 'guest', url: payload.url || '' };
}

export function seriesIdFromInput(input) {
  const v = String(input || '').trim();
  if (ID.test(v)) return v;
  const m = v.match(/video_series_id=(\d{1,30})/);
  if (m) return m[1];
  try {
    const u = new URL(v);
    if (['hongguoduanju.com', 'novelquickapp.com', 'changdunovel.com', 'fqnovel.com', 'snssdk.com'].some(d => u.hostname === d || u.hostname.endsWith('.' + d))) {
      const id = u.searchParams.get('video_series_id') || u.searchParams.get('series_id');
      if (ID.test(id || '')) return id;
    }
  } catch {}
  return '';
}

export function encodeBase64Url(str) {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export function decodeBase64Url(str) {
  return atob(str.replace(/-/g, '+').replace(/_/g, '/'));
}