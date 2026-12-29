// SPDX-License-Identifier: GPL-3.0-only
// App short-drama search for the standalone web API; website fallback is handled by the router.
import { Buffer } from 'node:buffer';
import { randomBytes } from 'node:crypto';
import { decodeHtml, fail, ID, normalizeSeries, text } from './official.mjs';
import { APP_SEARCH_API, signedAppSearch } from './app-search-signature.mjs';

const MAX_JSON = 2 * 1024 * 1024;
const APP_PAGE_LIMIT = 50;
const cursorText = value => typeof value === 'string' && value.length <= 512 && !/[\u0000-\u001f\u007f]/.test(value) ? value : typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? String(value) : '';
const offset = value => (typeof value === 'number' || typeof value === 'string' && /^\d+$/.test(value.trim())) && Number.isSafeInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 10000 ? Number(value) : null;
const bool = value => value === true || value === 1 || value === '1' || value === 'true';
const falseBool = value => value === false || value === 0 || value === '0' || value === 'false';
const clean = value => typeof value === 'string' ? decodeHtml(value.replace(/<br\s*\/?\s*>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim() : '';

export function searchCursor(token, keyword, page) {
  if (!token) return null;
  if (typeof token !== 'string' || token.length > 4096 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const value = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    if (value?.keyword !== keyword || value?.page !== page) return null;
    const search_id = cursorText(value.search_id), passback = cursorText(value.passback), next_offset = offset(value.next_offset);
    return search_id || passback || next_offset !== null ? { ...(search_id ? { search_id } : {}), ...(passback ? { passback } : {}), ...(next_offset !== null ? { next_offset } : {}) } : null;
  } catch { return null; }
}

function encodeCursor(cursor, keyword, page) {
  if (!cursor || !cursor.search_id && !cursor.passback && cursor.next_offset === null) return undefined;
  return Buffer.from(JSON.stringify({ keyword, page, ...cursor })).toString('base64url');
}

const encoder = new TextEncoder();
async function cursorKey(password, userId) {
  if (!password || !userId || typeof crypto.subtle?.digest !== 'function') return null;
  const material = await crypto.subtle.digest('SHA-256', encoder.encode(`hongguo-app-search:${password}:${userId}`));
  return crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
function tokenIdentity(identity) {
  if (!identity || ![identity.device_id, identity.iid].every(value => typeof value === 'string' && ID.test(value)) || typeof identity.cdid !== 'string' || !/^[a-f0-9-]{36}$/i.test(identity.cdid)) return null;
  return { device_id: identity.device_id, iid: identity.iid, cdid: identity.cdid, ...(typeof identity.cookies === 'string' && identity.cookies.length <= 4096 ? { cookies: identity.cookies } : {}) };
}

export async function packSearchCursor(token, keyword, page, identity, generation, password, userId) {
  const cursor = searchCursor(token, keyword, page), who = tokenIdentity(identity), key = await cursorKey(password, userId);
  if (!cursor || !who || !key || !Number.isSafeInteger(generation) || generation < 0) return token;
  const iv = randomBytes(12), data = encoder.encode(JSON.stringify({ keyword, page, cursor, identity: who, generation }));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(userId) }, key, data);
  return `v1_${Buffer.concat([iv, Buffer.from(encrypted)]).toString('base64url')}`;
}

export async function unpackSearchCursor(token, keyword, page, password, userId) {
  if (typeof token !== 'string' || token.length > 8192 || !/^v1_[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const key = await cursorKey(password, userId); if (!key) return null;
    const packed = Buffer.from(token.slice(3), 'base64url'); if (packed.length < 29) return null;
    const iv = packed.subarray(0, 12), encrypted = packed.subarray(12);
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(userId) }, key, encrypted);
    const value = JSON.parse(Buffer.from(data).toString('utf8')), who = tokenIdentity(value.identity);
    if (value.keyword !== keyword || value.page !== page || !who || !Number.isSafeInteger(value.generation) || value.generation < 0) return null;
    const cursor = value.cursor, search_id = cursorText(cursor?.search_id), passback = cursorText(cursor?.passback), next_offset = offset(cursor?.next_offset);
    if (!search_id && !passback && next_offset === null) return null;
    return { cursor: { ...(search_id ? { search_id } : {}), ...(passback ? { passback } : {}), ...(next_offset !== null ? { next_offset } : {}) }, identity: who, generation: value.generation };
  } catch { return null; }
}

function preserveIds(raw) {
  return raw.replace(/("(?:device_id|install_id|series_id|video_id|vid|item_id|episode_id|book_id|search_result_id|search_id|passback)(?:_str)?"\s*:\s*)(-?\d{16,})(?=\s*[,}\]])/g, '$1"$2"');
}

async function body(response) {
  const advertised = Number(response.headers.get('content-length'));
  if (Number.isFinite(advertised) && advertised > MAX_JSON) { await response.body?.cancel().catch(() => {}); throw fail('App 搜索响应超过大小限制', 'APP_SEARCH_FORMAT'); }
  if (!response.body) return '';
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try { while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > MAX_JSON) { await reader.cancel().catch(() => {}); throw fail('App 搜索响应超过大小限制', 'APP_SEARCH_FORMAT'); } chunks.push(value); } } finally { reader.releaseLock(); }
  let data = Buffer.concat(chunks);
  if (response.headers.get('content-encoding')?.toLowerCase() === 'gzip' && data[0] === 0x1f && data[1] === 0x8b) {
    if (typeof DecompressionStream !== 'function') throw fail('当前运行环境不支持 gzip 解压', 'APP_SEARCH_FORMAT');
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')), decoded = new Response(stream).body.getReader(), output = []; let total = 0;
    try { while (true) { const { value, done } = await decoded.read(); if (done) break; total += value.byteLength; if (total > MAX_JSON) { await decoded.cancel().catch(() => {}); throw fail('App 搜索响应超过大小限制', 'APP_SEARCH_FORMAT'); } output.push(value); } } finally { decoded.releaseLock(); }
    data = Buffer.concat(output);
  }
  return data.toString('utf8');
}

function object(value) { return value && typeof value === 'object' && !Array.isArray(value); }
function tabsOf(value, depth = 0) {
  if (!object(value) || depth > 5) return null;
  for (const key of ['code', 'Code', 'error_code']) if (value[key] != null && ![0, '0'].includes(value[key])) throw fail('App 搜索暂不可用', 'APP_SEARCH_UNAVAILABLE');
  if (Array.isArray(value.search_tabs)) return value.search_tabs;
  for (const key of ['data', 'result', 'payload']) { const tabs = tabsOf(value[key], depth + 1); if (tabs) return tabs; }
  return null;
}
function seriesId(value) { for (const key of ['series_id_str', 'series_id', 'seriesId']) { const candidate = value?.[key]; if ((typeof candidate === 'string' || typeof candidate === 'number' && Number.isSafeInteger(candidate)) && ID.test(String(candidate))) return String(candidate); } return ''; }
function outerId(cell) { for (const key of ['book_id', 'search_result_id']) { const candidate = cell?.[key]; if ((typeof candidate === 'string' || typeof candidate === 'number' && Number.isSafeInteger(candidate)) && ID.test(String(candidate))) return String(candidate); } return ''; }
function cover(value) { if (typeof value === 'string') return value; if (object(value)) return cover(value.url || value.cover_url || (Array.isArray(value.url_list) ? value.url_list[0] : '')); return ''; }
function cellsOf(outer) {
  if (!object(outer)) return [];
  const cells = [outer];
  if (typeof outer.lynx_data === 'string' && outer.lynx_data.length <= 256 * 1024) {
    try { const nested = JSON.parse(outer.lynx_data)?.cell_data; if (Array.isArray(nested)) cells.push(...nested.slice(0, 200).filter(object)); else if (object(nested)) cells.push(nested); } catch { /* optional card */ }
  } else if (object(outer.lynx_data)) {
    const nested = outer.lynx_data.cell_data; if (Array.isArray(nested)) cells.push(...nested.slice(0, 200).filter(object)); else if (object(nested)) cells.push(nested);
  }
  return cells;
}
function videoRows(cell) { return Array.isArray(cell.video_data) ? cell.video_data.slice(0, 20).filter(object) : object(cell.video_data) ? [cell.video_data] : []; }
function isRecommendation(cell) {
  const types = [cell.cell_type, cell.card_type, cell.show_type, cell.type];
  return types.some(value => typeof value === 'string' && /recommend|guess|hot[_ -]?list|advert|ad[_ -]?card/i.test(value)) || typeof cell.cell_name === 'string' && /^(?:为你)?(?:推荐|猜你喜欢|热门推荐|热播推荐|相关推荐|广告)(?:短剧|列表)?$/.test(cell.cell_name.trim());
}
function tags(value) {
  if (typeof value === 'string' && value.length <= 16384) { try { value = JSON.parse(value); } catch { return []; } }
  return Array.isArray(value) ? [...new Set(value.map(row => clean(typeof row === 'string' ? row : row?.name)).filter(Boolean))].slice(0, 8) : [];
}

export function parseAppSearch(payload, { page = 1, keyword = '' } = {}) {
  if (!Number.isInteger(page) || page < 1 || page > APP_PAGE_LIMIT) throw fail('App 搜索页码无效', 'APP_SEARCH_PAGE');
  const tabs = tabsOf(payload);
  if (!tabs) throw fail('App 搜索返回异常数据', 'APP_SEARCH_FORMAT');
  const tab = tabs.find(value => Number(value?.tab_type) === 11);
  if (!tab || !Array.isArray(tab.data) || tab.data.length > 200) throw fail('App 搜索暂未返回短剧结果', 'APP_SEARCH_FORMAT');
  const items = [], seen = new Set(); let malformed = false;
  for (const outer of tab.data) for (const cell of cellsOf(outer)) {
    if (isRecommendation(cell)) continue;
    const videos = videoRows(cell), direct = !videos.length && seriesId(cell) ? [cell] : [];
    for (const video of [...videos, ...direct]) {
      const detail = object(video.video_detail) ? video.video_detail : {};
      const id = seriesId(video) || (videos.length ? outerId(cell) : '');
      if (!id) { if (videos.length && (video.title || video.series_title || video.series_name)) malformed = true; continue; }
      const canonical = seriesId(detail) === id ? clean(detail.series_title || detail.series_name) : '';
      const title = canonical || clean(cell.search_high_light?.title?.text) || clean(video.series_title || video.series_name || video.title) || clean(cell.series_title || cell.series_name || cell.title) || clean(cell.cell_name);
      if (!title || /^(搜索结果|相关短剧|推荐|广告)$/.test(title)) { malformed = true; continue; }
      if (seen.has(id)) continue;
      seen.add(id);
      const rawCover = cover(video.cover || video.cover_url || video.series_cover || detail.series_cover || cell.cover), converted = normalizeSeries({ seriesId: id, title, cover: rawCover }, 'search')?.coverUrl || '';
      const safeCover = /\.heic(?:\?|$)/i.test(rawCover) && !/\.webp(?:\?|$)/i.test(converted) ? '' : converted;
      const count = Number(video.episode_cnt ?? video.episode_count ?? detail.episode_cnt ?? 0);
      items.push({ seriesId: id, title, coverUrl: safeCover, description: clean(detail.series_intro || video.series_intro || video.video_desc || video.sub_title || cell.series_intro || ''), episodeCount: Number.isFinite(count) && count > 0 && count <= 10000 ? Math.floor(count) : 0, episodeLabel: text(detail.episode_right_text || video.episode_right_text || video.episode_label, 80), tags: tags(video.category_list || video.category_schema || detail.category_schema) });
    }
  }
  if (!items.length && malformed) throw fail('App 搜索返回的条目无法识别', 'APP_SEARCH_FORMAT');
  if (items.length > 40) throw fail('App 搜索结果超过单页限制', 'APP_SEARCH_FORMAT');
  const next = offset(tab.next_offset), current = (page - 1) * 20;
  const hasMore = page < APP_PAGE_LIMIT && (bool(tab.has_more) || !falseBool(tab.has_more) && next !== null && next > current);
  if (hasMore && !items.length) throw fail('App 搜索分页没有返回新的短剧', 'APP_SEARCH_CURSOR');
  const cursor = { search_id: cursorText(tab.search_id), passback: cursorText(tab.passback), next_offset: next };
  if (hasMore && !cursor.search_id && !cursor.passback && cursor.next_offset === null) cursor.next_offset = page * 20;
  return { items, total: 0, page, totalPages: 0, hasMore, source: 'app', ...(hasMore ? { cursor: encodeCursor(cursor, keyword, page + 1) } : {}) };
}

export async function appSearch(fetcher, identity, keyword, page, cursor, signal) {
  if (typeof keyword !== 'string' || !keyword.trim() || keyword.length > 80) throw fail('App 搜索词无效', 'APP_SEARCH_INPUT');
  if (page > APP_PAGE_LIMIT) throw fail('App 搜索页码已达上限', 'APP_SEARCH_PAGE');
  if (page > 1 && !cursor) throw fail('App 搜索游标已失效', 'APP_SEARCH_CURSOR');
  const signed = signedAppSearch({ keyword, page, cursor, identity });
  const target = new URL(signed.url);
  if (target.origin + target.pathname !== APP_SEARCH_API) throw fail('App 搜索地址不受支持', 'INVALID_UPSTREAM', 400);
  const response = await fetcher(signed.url, { method: 'GET', headers: signed.headers, redirect: 'manual', signal });
  if (response.status !== 200) { await response.body?.cancel().catch(() => {}); throw fail(`App 搜索暂不可用（HTTP ${response.status}）`, 'APP_SEARCH_UNAVAILABLE'); }
  const raw = await body(response);
  if (!raw.trim()) throw fail('App 搜索未返回有效数据', 'APP_SEARCH_FORMAT');
  let value; try { value = JSON.parse(preserveIds(raw)); } catch { throw fail('App 搜索响应格式无效', 'APP_SEARCH_FORMAT'); }
  return parseAppSearch(value, { page, keyword });
}
