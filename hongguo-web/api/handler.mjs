import {
  SITE, UA, CATEGORIES, BOARDS, ID, EPISODE, fail, publicHttpsUrl, mediaAllowed, imageAllowed, shareAllowed,
  parseCatalog, parseRanking, parseSearchPayload, parseSearchHtml, parseDetail, parsePlayback, parseGuest, seriesIdFromInput,
} from './official.mjs';
import { handleAccountApi } from './account.mjs';

const cache = new Map();
const pending = new Map();
const CACHE_TTL = 60_000;
const PAGE_TIMEOUT = 11_000;
const MAX_JSON = 256 * 1024;
const MAX_PAGE = 8 * 1024 * 1024;
const MAX_IMAGE = 8 * 1024 * 1024;
const headers = { 'User-Agent': UA, 'Accept-Language': 'zh-CN,zh;q=0.9', Referer: `${SITE}/` };

function json(value, status = 200, cacheControl = 'no-store') {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff' } });
}

function errorReply(error) {
  const timeout = error?.name === 'AbortError' || /timeout|aborted/i.test(error?.message || '');
  return json({ error: timeout ? '红果官网连接超时，请稍后重试。' : error?.message || '红果官网暂时无法访问，请稍后重试。',
    code: timeout ? 'UPSTREAM_TIMEOUT' : error?.code || 'UPSTREAM_ERROR' }, timeout ? 504 : error?.status || 502);
}

async function bounded(response, max, label) {
  const advertised = Number(response.headers.get('content-length'));
  if (Number.isFinite(advertised) && advertised > max) throw fail(`${label}超过大小限制`);
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > max) { await reader.cancel().catch(() => {}); throw fail(`${label}超过大小限制`); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result;
}

const officialPage = value => {
  try { const url = new URL(value); return publicHttpsUrl(value) && ['hongguoduanju.com', 'www.hongguoduanju.com'].includes(url.hostname); } catch { return false; }
};

async function requestUpstream(fetcher, input, options = {}, validator = officialPage) {
  const start = typeof input === 'string' ? input : input.url;
  const initial = new URL(start);
  if (!validator(initial.href)) throw fail('不支持该上游地址', 'INVALID_UPSTREAM', 400);
  let target = initial;
  for (let hop = 0; hop < 4; hop++) {
    if (!validator(target.href)) throw fail('上游跳转地址不受支持', 'INVALID_UPSTREAM', 400);
    const response = await fetcher(target.href, { ...options, redirect: 'manual' });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get('location');
    if (!location || hop === 3 || options.method === 'POST') { await response.body?.cancel().catch(() => {}); throw fail('上游跳转次数过多或不受支持', 'UPSTREAM_REDIRECT'); }
    await response.body?.cancel().catch(() => {});
    try { target = new URL(location, target); } catch { throw fail('上游跳转地址无效', 'UPSTREAM_REDIRECT'); }
    if (!validator(target.href)) throw fail('上游跳转地址不受支持', 'INVALID_UPSTREAM', 400);
  }
  throw fail('上游跳转次数过多', 'UPSTREAM_REDIRECT');
}

async function page(fetcher, url, signal, accept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8') {
  const response = await requestUpstream(fetcher, url, { method: 'GET', headers: { ...headers, Accept: accept }, signal });
  if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`红果官网暂时无法访问（HTTP ${response.status}）`, 'UPSTREAM_HTTP', response.status === 404 ? 404 : 502); }
  return new TextDecoder().decode(await bounded(response, MAX_PAGE, '官网页面'));
}

async function cached(key, action) {
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) return entry.value;
  if (pending.has(key)) return pending.get(key);
  const task = Promise.resolve().then(action).then(value => {
    cache.set(key, { value, expires: Date.now() + CACHE_TTL });
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    return value;
  }).finally(() => { if (pending.get(key) === task) pending.delete(key); });
  pending.set(key, task);
  return task;
}

function abortOptions(request, ms = PAGE_TIMEOUT) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  request.signal.addEventListener('abort', abort, { once: true });
  if (request.signal.aborted) abort();
  const timer = setTimeout(abort, ms);
  return { signal: controller.signal, done: () => { clearTimeout(timer); request.signal.removeEventListener('abort', abort); } };
}

async function racePages(fetcher, urls, parse, signal) {
  const controllers = urls.map(() => new AbortController());
  const abort = () => controllers.forEach(controller => controller.abort());
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();
  const tasks = urls.map((url, index) => page(fetcher, url, controllers[index].signal).then(parse));
  tasks.forEach(task => task.catch(() => {}));
  try { return await Promise.any(tasks); }
  catch (error) { const errors = error.errors || []; throw errors.find(item => item?.status === 403) || errors.find(item => item?.status === 400) || errors.find(item => item?.status !== 404) || errors[0] || fail('官网暂未返回有效数据'); }
  finally { signal?.removeEventListener('abort', abort); controllers.forEach(controller => controller.abort()); }
}

function parameter(url, key, max = 100) {
  const value = url.searchParams.get(key) || '';
  return value.length <= max ? value : '';
}

function getPage(url) {
  const raw = url.searchParams.get('page');
  if (raw === null) return 1;
  if (!/^[1-9]\d{0,3}$/.test(raw) || Number(raw) > 1000) throw fail('页码无效', 'INVALID_INPUT', 400);
  return Number(raw);
}

function categoryUrl(category, page, genre) {
  if (BOARDS.includes(category)) return `${SITE}/rank/${category}${page > 1 ? `?page=${page}` : ''}`;
  return `${SITE}/category/${category}${genre ? `/${genre}` : ''}${page > 1 ? `?page=${page}` : ''}`;
}

async function catalog(fetcher, request, url) {
  const category = parameter(url, 'category', 40) || 'real-drama';
  const genre = parameter(url, 'genre', 60);
  if (![...CATEGORIES, ...BOARDS].includes(category) || genre && (!/^[a-z0-9-]{1,60}$/.test(genre) || BOARDS.includes(category))) throw fail('目录分类或题材无效', 'INVALID_INPUT', 400);
  const pageNumber = getPage(url);
  const target = categoryUrl(category, pageNumber, genre);
  const scope = abortOptions(request);
  try {
    const result = await cached(target, async () => {
      const html = await page(fetcher, target, scope.signal);
      return BOARDS.includes(category) ? parseRanking(html, { category, page: pageNumber }) : parseCatalog(html, { category, page: pageNumber, genre });
    });
    return json(result, 200, 'public, max-age=30');
  } finally { scope.done(); }
}

async function search(fetcher, request, url) {
  const keyword = (url.searchParams.get('q') || '').normalize('NFKC').trim();
  if (!keyword || keyword.length > 100) throw fail('请输入 1 至 100 字的搜索词', 'INVALID_INPUT', 400);
  const pageNumber = getPage(url);
  const scope = abortOptions(request);
  const key = `search:${keyword}:${pageNumber}`;
  try {
    const result = await cached(key, async () => {
      const endpoint = new URL('/api/search/result', SITE);
      endpoint.search = new URLSearchParams({ aid: '8662', query: keyword, page: String(pageNumber) }).toString();
      try {
        const response = await requestUpstream(fetcher, endpoint.href, { method: 'GET', headers: { ...headers, Accept: 'application/json, text/plain, */*' }, signal: scope.signal });
        if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`搜索服务暂不可用（HTTP ${response.status}）`, 'SEARCH_UNAVAILABLE'); }
        const raw = new TextDecoder().decode(await bounded(response, MAX_JSON, '搜索响应'));
        return parseSearchPayload(JSON.parse(raw));
      } catch (error) {
        if (error?.status === 400 || scope.signal.aborted) throw error;
        if (pageNumber !== 1) throw error;
        return parseSearchHtml(await page(fetcher, `${SITE}/search/${encodeURIComponent(keyword)}`, scope.signal));
      }
    });
    return json(result, 200, 'public, max-age=15');
  } finally { scope.done(); }
}

async function detail(fetcher, request, seriesId) {
  if (!ID.test(seriesId)) throw fail('剧集编号无效', 'INVALID_INPUT', 400);
  const scope = abortOptions(request);
  try {
    const result = await cached(`detail:${seriesId}`, () => racePages(fetcher, [`${SITE}/player/${seriesId}`, `${SITE}/detail?series_id=${seriesId}`], html => parseDetail(html, seriesId), scope.signal));
    return json(result, 200, 'public, max-age=30');
  } finally { scope.done(); }
}

async function playback(fetcher, request, seriesId, vid) {
  if (!ID.test(seriesId) || !EPISODE.test(vid)) throw fail('剧集或分集编号无效', 'INVALID_INPUT', 400);
  const scope = abortOptions(request, 18_000);
  try {
    const urls = [`${SITE}/player/${seriesId}/${vid}`];
    if (ID.test(vid)) urls.push(`${SITE}/player/_/${vid}`);
    const value = await racePages(fetcher, urls, html => parsePlayback(html, seriesId, vid), scope.signal);
    if (!value.guest) return json({ ...value, ...(mediaAllowed(value.url) ? { proxyUrl: `/api/media/${seriesId}/${vid}` } : {}) });
    const response = await requestUpstream(fetcher, `${SITE}/api/video/protected/fallback-play-info`, { method: 'POST', headers: { ...headers, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_id: vid }), signal: scope.signal });
    if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`官网游客播放请求未获允许（HTTP ${response.status}）`, 'EPISODE_UNAVAILABLE', 403); }
    const raw = new TextDecoder().decode(await bounded(response, 65_536, '播放信息'));
    let payload; try { payload = JSON.parse(raw); } catch { throw fail('官网游客播放信息格式无效', 'EPISODE_UNAVAILABLE', 403); }
    const guest = parseGuest(payload, seriesId, vid, value);
    return json({ ...guest, proxyUrl: `/api/media/${seriesId}/${vid}` });
  } finally { scope.done(); }
}

async function resolve(fetcher, request, url) {
  const raw = (url.searchParams.get('url') || '').trim();
  const direct = seriesIdFromInput(raw);
  if (direct) return json({ seriesId: direct });
  const value = publicHttpsUrl(raw, 4096);
  if (!value || !shareAllowed(value)) throw fail('仅支持红果官网或官方分享链接', 'INVALID_INPUT', 400);
  const scope = abortOptions(request);
  try {
    let target = new URL(value);
    for (let hop = 0; hop < 6; hop++) {
      const id = seriesIdFromInput(target.href);
      if (id) return json({ seriesId: id });
      if (!shareAllowed(target.href)) throw fail('分享链接跳转到不受支持的地址', 'INVALID_INPUT', 400);
      const response = await fetcher(target.href, { method: 'GET', redirect: 'manual', headers: { 'User-Agent': UA }, signal: scope.signal });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = response.headers.get('location');
        await response.body?.cancel().catch(() => {});
        if (!next || hop === 5) break;
        try { target = new URL(next, target); } catch { break; }
        continue;
      }
      if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`分享链接暂不可用（HTTP ${response.status}）`, 'SHARE_UNAVAILABLE'); }
      const body = new TextDecoder().decode(await bounded(response, 2 * 1024 * 1024, '分享页面'));
      const match = body.match(/video_series_id=(\d{1,30})(?!\d)/) || body.match(/"(?:video_id|series_id)"\s*:\s*"(\d{1,30})"/);
      if (match && ID.test(match[1])) return json({ seriesId: match[1] });
      break;
    }
    throw fail('未能从该分享链接识别剧集，请改用剧名或数字 ID', 'SHARE_UNAVAILABLE', 422);
  } finally { scope.done(); }
}

async function cover(fetcher, request, url) {
  const value = publicHttpsUrl(url.searchParams.get('url'), 4096);
  if (!value || !imageAllowed(value)) throw fail('不支持该封面地址', 'INVALID_INPUT', 400);
  const scope = abortOptions(request);
  try {
    const response = await requestUpstream(fetcher, value, { method: 'GET', headers: { 'User-Agent': UA, Referer: `${SITE}/`, Accept: 'image/avif,image/webp,image/*;q=0.8,*/*;q=0.5' }, signal: scope.signal }, imageAllowed);
    if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail('封面暂不可用', 'COVER_UNAVAILABLE', 404); }
    const type = response.headers.get('content-type') || '';
    if (!/^image\/(?:jpeg|jpg|png|webp|avif|gif|heic|heif|x-icon|vnd\.microsoft\.icon)(?:;|$)/i.test(type)) { await response.body?.cancel().catch(() => {}); throw fail('封面格式不受支持', 'COVER_UNAVAILABLE', 404); }
    const bytes = await bounded(response, MAX_IMAGE, '封面');
    return new Response(bytes, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
  } finally { scope.done(); }
}

async function getPlayback(fetcher, request, seriesId, vid) {
  const response = await playback(fetcher, request, seriesId, vid);
  const value = await response.json();
  if (!response.ok) throw Object.assign(new Error(value.error), { status: response.status, code: value.code });
  return value;
}

async function media(fetcher, request, seriesId, vid) {
  const play = await getPlayback(fetcher, request, seriesId, vid);
  if (!mediaAllowed(play.url)) throw fail('该片源暂不支持同源播放', 'INVALID_MEDIA_URL', 400);
  const scope = abortOptions(request, 25_000);
  const upstreamHeaders = { 'User-Agent': UA, Referer: `${SITE}/` };
  for (const key of ['range', 'if-range', 'if-none-match', 'if-modified-since']) {
    const value = request.headers.get(key);
    if (value && value.length < 512) upstreamHeaders[key] = value;
  }
  try {
    const response = await requestUpstream(fetcher, play.url, { method: request.method, headers: upstreamHeaders, signal: scope.signal }, mediaAllowed);
    if (!response.ok && response.status !== 304) { await response.body?.cancel().catch(() => {}); throw fail(`片源暂不可用（HTTP ${response.status}）`, 'MEDIA_UNAVAILABLE', response.status === 404 ? 404 : 502); }
    const type = response.headers.get('content-type') || '';
    if (type && !/^(?:video\/|application\/(?:octet-stream|mp4|vnd\.apple\.mpegurl)|binary\/octet-stream)/i.test(type) && response.status !== 304) {
      await response.body?.cancel().catch(() => {}); throw fail('片源未返回视频内容', 'MEDIA_UNAVAILABLE', 502);
    }
    const output = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    for (const key of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
      const value = response.headers.get(key); if (value) output.set(key, value);
    }
    if (new URL(request.url).searchParams.get('download') === '1') output.set('Content-Disposition', `attachment; filename="hongguo-${seriesId}-${vid}.mp4"`);
    return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers: output });
  } finally { scope.done(); }
}

export async function handleApi(request, options = {}) {
  const fetcher = options.fetch || globalThis.fetch;
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '');
    if (/^\/api\/(auth|account|admin)(?:\/|$)/.test(path)) return await handleAccountApi(request, options);
    if (!['GET', 'HEAD'].includes(request.method)) return json({ error: '不支持该请求方式' }, 405);
    if (path === '/api/catalog') return await catalog(fetcher, request, url);
    if (path === '/api/search') return await search(fetcher, request, url);
    if (path === '/api/resolve') return await resolve(fetcher, request, url);
    if (path === '/api/cover') return await cover(fetcher, request, url);
    const detailMatch = /^\/api\/detail\/([^/]+)$/.exec(path);
    if (detailMatch) return await detail(fetcher, request, detailMatch[1]);
    const playbackMatch = /^\/api\/playback\/([^/]+)\/([^/]+)$/.exec(path);
    if (playbackMatch) return await playback(fetcher, request, playbackMatch[1], playbackMatch[2]);
    const mediaMatch = /^\/api\/media\/([^/]+)\/([^/]+)$/.exec(path);
    if (mediaMatch) return await media(fetcher, request, mediaMatch[1], mediaMatch[2]);
    return json({ error: '接口不存在' }, 404);
  } catch (error) { return errorReply(error); }
}
