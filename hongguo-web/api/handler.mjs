import {
  SITE, UA, CATEGORIES, BOARDS, ID, EPISODE, fail, publicHttpsUrl, mediaAllowed, imageAllowed, shareAllowed,
  parseCatalog, parseRanking, parseSearchPayload, parseSearchHtml, parseDetail, parsePlayback, parseGuest, seriesIdFromInput,
} from './official.mjs';
import { accessPassword, contentAccount, handleAccountApi, sameOrigin } from './account.mjs';
import { playbackConfig } from './playback-config.mjs';
import { APP_FALLBACK_UA, APP_MEDIA_UA, appDetail, appPlayback, clearPlaybackRotation, getAppIdentity } from './app-playback.mjs';
import { appSearch, packSearchCursor, searchCursor, unpackSearchCursor } from './app-search.mjs';
import { getMedia, identityRow, identityStatus, resetIdentity, saveMedia } from './playback-store.mjs';
import { packMediaToken, unpackMediaToken } from './playback-token.mjs';
import { decryptCenc, MAX_CENC_FILE } from './cenc.mjs';
import { handleLive } from './live.mjs';

const cache = new Map();
const pending = new Map();
const CACHE_TTL = 60_000;
const PAGE_TIMEOUT = 11_000;
const MAX_JSON = 256 * 1024;
const MAX_PAGE = 8 * 1024 * 1024;
const MAX_IMAGE = 8 * 1024 * 1024;
const headers = { 'User-Agent': UA, 'Accept-Language': 'zh-CN,zh;q=0.9', Referer: `${SITE}/` };
const decrypted = new Map();
const decryptPending = new Map();
const decryptCacheKey = (userId, seriesId, vid, url, contentKey) => `${userId}:${seriesId}:${vid}:${url}:${contentKey || ''}`;
function clearDecrypted(userId) { for (const key of decrypted.keys()) if (key.startsWith(`${userId}:`)) decrypted.delete(key); for (const key of decryptPending.keys()) if (key.startsWith(`${userId}:`)) decryptPending.delete(key); }

function json(value, status = 200, cacheControl = 'no-store') {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff' } });
}

function errorReply(error) {
  const timeout = error?.name === 'AbortError' || /timeout|aborted/i.test(error?.message || '');
  const transport = error instanceof TypeError || ['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'ETIMEDOUT', 'ERR_NETWORK'].includes(error?.code || error?.cause?.code) || /fetch failed|network error|socket hang up/i.test(error?.message || '');
  return json({ error: timeout ? '红果官网连接超时，请稍后重试。' : transport ? '红果上游连接失败，请稍后重试。' : error?.message || '红果官网暂时无法访问，请稍后重试。',
    code: timeout ? 'UPSTREAM_TIMEOUT' : transport ? 'UPSTREAM_NETWORK' : error?.code || 'UPSTREAM_ERROR', ...(error?.reason ? { reason: error.reason } : {}) }, timeout ? 504 : error?.status || 502);
}

async function bounded(response, max, label, code = 'SOURCE_INVALID') {
  const advertised = Number(response.headers.get('content-length'));
  if (Number.isFinite(advertised) && advertised > max) { await response.body?.cancel().catch(() => {}); throw fail(`${label}超过大小限制`, code); }
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > max) { await reader.cancel().catch(() => {}); throw fail(`${label}超过大小限制`, code); }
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
  return { signal: controller.signal, cancel: abort, done: () => { clearTimeout(timer); request.signal.removeEventListener('abort', abort); } };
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
    return json(result, 200, 'private, no-store');
  } finally { scope.done(); }
}

async function officialSearch(fetcher, keyword, pageNumber, signal) {
  const endpoint = new URL('/api/search/result', SITE);
  endpoint.search = new URLSearchParams({ aid: '8662', query: keyword, page: String(pageNumber) }).toString();
  const apiScope = abortOptions({ signal });
  const htmlScope = abortOptions({ signal });
  let htmlTask, timer;
  const html = () => {
    if (!htmlTask) { htmlTask = page(fetcher, `${SITE}/search/${encodeURIComponent(keyword)}`, htmlScope.signal).then(value => parseSearchHtml(value, { keyword, page: pageNumber })); htmlTask.catch(() => {}); }
    return htmlTask;
  };
  const api = (async () => {
    const response = await requestUpstream(fetcher, endpoint.href, { method: 'GET', headers: { ...headers, Accept: 'application/json, text/plain, */*' }, signal: apiScope.signal });
    if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`搜索服务暂不可用（HTTP ${response.status}）`, 'SEARCH_UNAVAILABLE'); }
    const raw = new TextDecoder().decode(await bounded(response, MAX_JSON, '搜索响应'));
    let payload; try { payload = JSON.parse(raw); } catch { throw fail('搜索返回异常数据', 'SEARCH_FORMAT'); }
    return parseSearchPayload(payload, { page: pageNumber, requireExplicitEmpty: true });
  })();
  try {
    if (pageNumber !== 1) return await api;
    const ready = new Promise(resolve => { timer = setTimeout(() => { html().then(resolve, () => {}); }, 2500); });
    try { return await Promise.race([api, ready]); }
    catch (error) {
      if (error?.status === 400 || signal?.aborted) throw error;
      return await html();
    }
  } finally { clearTimeout(timer); apiScope.cancel(); htmlScope.cancel(); apiScope.done(); htmlScope.done(); }
}

async function search(fetcher, request, url, account, password) {
  const keyword = (url.searchParams.get('q') || '').normalize('NFKC').trim();
  if (!keyword || keyword.length > 100) throw fail('请输入 1 至 100 字的搜索词', 'INVALID_INPUT', 400);
  const pageNumber = getPage(url), rawToken = url.searchParams.get('cursor') || '', token = rawToken.length <= 8192 ? rawToken : '', packed = await unpackSearchCursor(token, keyword, pageNumber, password, account.user.id), cursor = packed?.cursor || searchCursor(token, keyword, pageNumber);
  const scope = abortOptions(request, 15_000);
  const key = `search:${account.user.id}:${keyword}:${pageNumber}:${token}`;
  try {
    const result = await cached(key, async () => {
      const websiteScope = abortOptions({ signal: scope.signal });
      let website, timer;
      const official = () => { if (!website) { website = officialSearch(fetcher, keyword, pageNumber, websiteScope.signal); website.catch(() => {}); } return website; };
      try {
        if (pageNumber <= 50 && keyword.length <= 80 && (pageNumber === 1 || cursor)) {
          const appScope = abortOptions({ signal: scope.signal }, 8_000);
          timer = setTimeout(official, 4000);
          try {
            let identity = packed?.identity, generation = packed?.generation;
            if (identity) {
              const current = await identityRow(account.user.id);
              if (current && Number(current.generation || 0) > generation) throw fail('App 搜索游标已失效', 'APP_SEARCH_CURSOR');
            }
            if (!identity) ({ identity, generation } = await getAppIdentity(fetcher, account.user.id, appScope.signal, account.background));
            const result = await appSearch(fetcher, identity, keyword, pageNumber, cursor, appScope.signal);
            if (result.cursor) result.cursor = await packSearchCursor(result.cursor, keyword, pageNumber + 1, identity, generation, password, account.user.id);
            if (result.items.length || pageNumber !== 1) return result;
            // An empty App tab is not proof that the public website has no matches.
            let emptyTimer;
            try { return await Promise.race([official().then(value => value.items.length ? value : result, () => result), new Promise(resolve => { emptyTimer = setTimeout(() => resolve(result), 3500); })]); }
            finally { clearTimeout(emptyTimer); }
          } catch (error) {
            if (request.signal.aborted) throw error;
            // A valid empty App response is returned above; only failures use the website.
          } finally { clearTimeout(timer); appScope.done(); }
        }
        return await official();
      } finally { clearTimeout(timer); websiteScope.cancel(); websiteScope.done(); }
    });
    return json(result, 200, 'private, no-store');
  } finally { scope.done(); }
}

function websiteDetail(fetcher, seriesId, signal) {
  return cached(`detail:${seriesId}`, () => racePages(fetcher, [`${SITE}/player/${seriesId}`, `${SITE}/detail?series_id=${seriesId}`], html => parseDetail(html, seriesId), signal));
}

function signedDetail(fetcher, seriesId, account, signal) {
  return cached(`appdetail:${account.user.id}:${seriesId}`, async () => {
    const policy = (await playbackConfig(fetcher, { signal })).policy;
    const { identity } = await getAppIdentity(fetcher, account.user.id, signal, account.background);
    try { return await appDetail(fetcher, identity, seriesId, policy, signal); }
    catch (error) {
      if (signal?.aborted || !['BUSINESS_REJECTED', 'APP_EMPTY_RESPONSE'].includes(error?.code)) throw error;
      const refreshed = await playbackConfig(fetcher, { auto: true, signal });
      if (!refreshed.status.changed) throw error;
      return appDetail(fetcher, identity, seriesId, refreshed.policy, signal);
    }
  });
}

async function detail(fetcher, request, seriesId, account) {
  if (!ID.test(seriesId)) throw fail('剧集编号无效', 'INVALID_INPUT', 400);
  const scope = abortOptions(request, 22_000);
  try {
    const [signed, publicPage] = await Promise.allSettled([signedDetail(fetcher, seriesId, account, scope.signal), websiteDetail(fetcher, seriesId, scope.signal)]);
    if (signed.status === 'fulfilled') {
      const result = signed.value, web = publicPage.status === 'fulfilled' ? publicPage.value : {};
      return json({ ...web, ...result, title: result.title === '未命名短剧' ? web.title || result.title : result.title, coverUrl: result.coverUrl || web.coverUrl || '', description: result.description || web.description || '', sourceUrl: web.sourceUrl || `${SITE}/detail?series_id=${seriesId}`, source: 'app', complete: true, previewOnly: false }, 200, 'private, no-store');
    }
    if (publicPage.status === 'fulfilled') return json({ ...publicPage.value, source: 'web', appError: signed.reason?.message || 'App 分集接口暂不可用' }, 200, 'private, no-store');
    throw signed.reason || publicPage.reason;
  } finally { scope.done(); }
}

async function webPlayback(fetcher, seriesId, vid, scope) {
  if (!ID.test(seriesId) || !EPISODE.test(vid)) throw fail('剧集或分集编号无效', 'INVALID_INPUT', 400);
  const urls = [`${SITE}/player/${seriesId}/${vid}`];
  if (ID.test(vid)) urls.push(`${SITE}/player/_/${vid}`);
  const value = await racePages(fetcher, urls, html => parsePlayback(html, seriesId, vid), scope.signal);
  if (!value.guest) { if (!mediaAllowed(value.url)) throw fail('该片源暂不支持同源播放', 'INVALID_MEDIA_URL', 400); return value; }
  const response = await requestUpstream(fetcher, `${SITE}/api/video/protected/fallback-play-info`, { method: 'POST', headers: { ...headers, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_id: vid }), signal: scope.signal });
  if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`官网游客播放请求未获允许（HTTP ${response.status}）`, 'EPISODE_UNAVAILABLE', 403); }
  const raw = new TextDecoder().decode(await bounded(response, 65_536, '播放信息'));
  let payload; try { payload = JSON.parse(raw); } catch { throw fail('官网游客播放信息格式无效', 'EPISODE_UNAVAILABLE', 403); }
  return parseGuest(payload, seriesId, vid, value);
}

async function websiteEpisode(fetcher, seriesId, vid, scope, account) {
  try { return await webPlayback(fetcher, seriesId, vid, scope); }
  catch (error) {
    if (!ID.test(vid) || scope.signal.aborted || error?.code === 'INVALID_INPUT') throw error;
    const [signed, publicPage] = await Promise.allSettled([signedDetail(fetcher, seriesId, account, scope.signal), websiteDetail(fetcher, seriesId, scope.signal)]);
    if (signed.status === 'fulfilled' && publicPage.status === 'fulfilled') {
      const selected = signed.value.episodes.find(episode => episode.vid === vid), preview = selected && publicPage.value.episodes.find(episode => episode.index === selected.index);
      if (preview && /^v\d+_[A-Za-z0-9_-]{8,128}$/.test(preview.vid) && preview.vid !== vid) {
        const plan = await webPlayback(fetcher, seriesId, preview.vid, scope);
        return { ...plan, vid };
      }
    }
    throw error;
  }
}

function publicPlayback(plan, seriesId, vid) {
  const fields = ['seriesId', 'vid', 'source', 'quality', 'codec', 'width', 'height', 'guestPlayback', 'expectedDurationSeconds', 'urlExpiresAt'];
  const result = Object.fromEntries(fields.filter(key => key in plan).map(key => [key, plan[key]]));
  return { ...result, seriesId, vid, proxyUrl: `/api/media/${seriesId}/${vid}` };
}

async function getPlayback(fetcher, request, seriesId, vid, account, token = '', password = '') {
  if (!ID.test(seriesId) || !EPISODE.test(vid)) throw fail('剧集或分集编号无效', 'INVALID_INPUT', 400);
  const scope = abortOptions(request, 25_000);
  try {
    if (token) {
      const handed = await unpackMediaToken(token, password, account.user.id, seriesId, vid);
      const current = await identityRow(account.user.id);
      if (handed && (!current || Number(current.generation || 0) <= handed.identityGeneration)) { await saveMedia(account.user.id, seriesId, vid, handed); return handed; }
      throw fail('播放地址已失效，请重新打开分集', 'MEDIA_TOKEN_EXPIRED', 410);
    }
    const stored = await getMedia(account.user.id, seriesId, vid);
    if (stored) { let variants = []; try { variants = JSON.parse(stored.variants || '[]'); } catch { /* older local cache without variants */ } return { ...stored.metadata, seriesId, vid, source: stored.source, url: stored.url, ...(stored.content_key ? { contentKey: stored.content_key } : {}), variants: Array.isArray(variants) ? variants : [] }; }
    const websiteScope = abortOptions({ signal: scope.signal }, 18_000);
    let website, timer;
    const official = () => { if (!website) { website = websiteEpisode(fetcher, seriesId, vid, websiteScope, account); website.catch(() => {}); } return website; };
    try {
      if (ID.test(vid)) {
        const appScope = abortOptions({ signal: scope.signal }, 12_000);
        timer = setTimeout(official, 4000);
        try {
          const policy = (await playbackConfig(fetcher, { signal: appScope.signal })).policy;
          const plan = await appPlayback(fetcher, account.user.id, vid, policy, appScope.signal, account.background);
          await saveMedia(account.user.id, seriesId, vid, plan);
          return { ...plan, seriesId };
        } catch (error) {
          if (scope.signal.aborted || error?.code === 'IDENTITY_MISMATCH') throw error;
          if (error?.code === 'BUSINESS_REJECTED') {
            try { const value = await official(); await saveMedia(account.user.id, seriesId, vid, value); return value; }
            catch (websiteError) { if (websiteError?.code === 'LOGIN_REQUIRED' || websiteError?.code === 'EPISODE_UNAVAILABLE') throw websiteError; throw error; }
          }
          // Backoff and transport failures may still have a verified public website source.
        } finally { clearTimeout(timer); appScope.done(); }
      }
      const value = await official();
      await saveMedia(account.user.id, seriesId, vid, value);
      return value;
    } finally { clearTimeout(timer); websiteScope.cancel(); websiteScope.done(); }
  } finally { scope.done(); }
}

async function playback(fetcher, request, seriesId, vid, account, password) {
  const value = await getPlayback(fetcher, request, seriesId, vid, account, '', password);
  const generation = Math.max(Number((await identityRow(account.user.id))?.generation || 0), Number(value.identityGeneration || 0));
  const mediaToken = await packMediaToken({ ...value, identityGeneration: generation }, password, account.user.id, seriesId, vid);
  return json({ ...publicPlayback(value, seriesId, vid), ...(mediaToken ? { mediaToken } : {}) });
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
    return new Response(bytes, { headers: { 'Content-Type': type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  } finally { scope.done(); }
}

function mediaType(response) {
  const type = response.headers.get('content-type') || '';
  if (type && !/^(?:video\/|application\/(?:octet-stream|mp4|vnd\.apple\.mpegurl)|binary\/octet-stream)/i.test(type) && response.status !== 304) { response.body?.cancel().catch(() => {}); throw fail('片源未返回视频内容', 'MEDIA_UNAVAILABLE', 502); }
  return type || 'video/mp4';
}

function rangeReply(request, data, type, seriesId, vid) {
  const headers = { 'Content-Type': type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes', 'Content-Length': String(data.length) };
  if (new URL(request.url).searchParams.get('download') === '1') headers['Content-Disposition'] = `attachment; filename="hongguo-${seriesId}-${vid}.mp4"`;
  const raw = request.headers.get('range');
  let start = 0, end = data.length - 1, status = 200;
  if (raw) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(raw);
    if (!match || !match[1] && !match[2]) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${data.length}`, 'Content-Length': '0' } });
    if (!match[1]) { const suffix = Number(match[2]); if (!Number.isSafeInteger(suffix) || suffix <= 0) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${data.length}`, 'Content-Length': '0' } }); start = Math.max(0, data.length - suffix); }
    else { start = Number(match[1]); if (!Number.isSafeInteger(start) || start >= data.length) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${data.length}`, 'Content-Length': '0' } }); if (match[2]) { end = Number(match[2]); if (!Number.isSafeInteger(end) || end < start) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${data.length}`, 'Content-Length': '0' } }); } }
    end = Math.min(end, data.length - 1); status = 206; headers['Content-Range'] = `bytes ${start}-${end}/${data.length}`; headers['Content-Length'] = String(end - start + 1);
  }
  return new Response(request.method === 'HEAD' ? null : data.subarray(start, end + 1), { status, headers });
}

async function mediaPlan(fetcher, request, seriesId, vid, account, play, scope) {
  if (!mediaAllowed(play.url)) throw fail('该片源暂不支持同源播放', 'INVALID_MEDIA_URL', 400);
  const upstreamHeaders = play.source === 'app' ? { 'User-Agent': [APP_MEDIA_UA, APP_FALLBACK_UA].includes(play.userAgent) ? play.userAgent : APP_MEDIA_UA } : { 'User-Agent': UA, Referer: `${SITE}/` };
  for (const key of ['range', 'if-range', 'if-none-match', 'if-modified-since']) {
    const value = request.headers.get(key);
    if (value && value.length < 512 && !(play.contentKey && key !== 'range' || play.contentKey && key === 'range' && request.method !== 'HEAD')) upstreamHeaders[key] = value;
  }
  try {
    if (play.contentKey && request.method !== 'HEAD') {
      const key = decryptCacheKey(account.user.id, seriesId, vid, play.url, play.contentKey);
      const hit = decrypted.get(key);
      if (hit && hit.expires > Date.now()) return rangeReply(request, hit.data, hit.type, seriesId, vid);
      if (decryptPending.has(key)) { const value = await decryptPending.get(key); return rangeReply(request, value.data, value.type, seriesId, vid); }
      const task = (async () => {
        const response = await requestUpstream(fetcher, play.url, { method: 'GET', headers: upstreamHeaders, signal: scope.signal }, mediaAllowed);
        if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`片源暂不可用（HTTP ${response.status}）`, 'MEDIA_UNAVAILABLE', response.status === 404 ? 404 : 502); }
        const type = mediaType(response);
        if (/mpegurl/i.test(type)) { await response.body?.cancel().catch(() => {}); throw fail('该加密播放列表暂不支持网页解密', 'CENC_UNSUPPORTED', 502); }
        if (response.status === 206) { await response.body?.cancel().catch(() => {}); throw fail('加密片源未返回完整文件，暂不能在网页解密', 'MEDIA_UNAVAILABLE', 502); }
        const bytes = await bounded(response, MAX_CENC_FILE, '网页加密片源（上限 48 MB）', 'MEDIA_UNAVAILABLE');
        const data = decryptCenc(bytes, play.contentKey);
        const entry = { data, type: /octet-stream|application\/mp4/i.test(type) ? 'video/mp4' : type, expires: Date.now() + 60_000 };
        let total = [...decrypted.values()].reduce((sum, item) => sum + item.data.length, 0);
        while (decrypted.size && (decrypted.size >= 2 || total + data.length > MAX_CENC_FILE)) { const oldest = decrypted.keys().next().value; total -= decrypted.get(oldest).data.length; decrypted.delete(oldest); }
        decrypted.set(key, entry); return entry;
      })();
      decryptPending.set(key, task);
      try { const value = await task; return rangeReply(request, value.data, value.type, seriesId, vid); } finally { if (decryptPending.get(key) === task) decryptPending.delete(key); }
    }
    const response = await requestUpstream(fetcher, play.url, { method: request.method, headers: upstreamHeaders, signal: scope.signal }, mediaAllowed);
    if (!response.ok && response.status !== 304) { await response.body?.cancel().catch(() => {}); throw fail(`片源暂不可用（HTTP ${response.status}）`, 'MEDIA_UNAVAILABLE', response.status === 404 ? 404 : 502); }
    const type = mediaType(response);
    const output = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    for (const key of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
      if (play.contentKey && ['etag', 'last-modified'].includes(key)) continue;
      const value = response.headers.get(key); if (value) output.set(key, value);
    }
    if (!output.has('content-type') && type) output.set('Content-Type', type);
    if (/octet-stream|application\/mp4/i.test(output.get('content-type') || '')) output.set('Content-Type', 'video/mp4');
    if (new URL(request.url).searchParams.get('download') === '1') output.set('Content-Disposition', `attachment; filename="hongguo-${seriesId}-${vid}.mp4"`);
    return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers: output });
  } finally { /* caller owns scope across candidates */ }
}

async function media(fetcher, request, seriesId, vid, account, password) {
  const token = new URL(request.url).searchParams.get('token') || '';
  const plan = await getPlayback(fetcher, request, seriesId, vid, account, token, password);
  const scope = abortOptions(request, 35_000);
  try {
    const candidates = [plan, ...(Array.isArray(plan.variants) ? plan.variants : [])].filter(item => item && mediaAllowed(item.url));
    const seen = new Set(); let failure;
    for (const candidate of candidates) {
      const key = `${candidate.url}:${candidate.contentKey || ''}`;
      if (seen.has(key)) continue; seen.add(key);
      try { return await mediaPlan(fetcher, request, seriesId, vid, account, candidate, scope); }
      catch (error) {
        if (scope.signal.aborted) throw error;
        if (['MEDIA_UNAVAILABLE', 'INVALID_UPSTREAM', 'UPSTREAM_REDIRECT', 'CENC_INVALID', 'CENC_UNSUPPORTED'].includes(error?.code)) failure = error;
        else if (error instanceof TypeError || ['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'ETIMEDOUT', 'ERR_NETWORK'].includes(error?.code)) failure = fail('片源连接失败，请重试或切换分集', 'MEDIA_UNAVAILABLE', 502);
        else throw error;
      }
      if (seen.size >= 4) break;
    }
    throw failure || fail('该片源暂不支持同源播放', 'INVALID_MEDIA_URL', 400);
  } finally { scope.done(); }
}

export async function handleApi(request, options = {}) {
  const fetcher = options.fetch || globalThis.fetch;
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '');
    if (/^\/api\/(auth|account|admin)(?:\/|$)/.test(path)) return await handleAccountApi(request, options);
    const account = await contentAccount(request, options);
    if (typeof options.waitUntil === 'function') account.background = options.waitUntil;
    if (path === '/api/playback/config' && ['GET', 'POST'].includes(request.method)) {
      if (request.method === 'POST' && !sameOrigin(request)) throw fail('请求来源不受支持', 'ORIGIN_DENIED', 403);
      const result = await playbackConfig(fetcher, { manual: request.method === 'POST', stale: request.method === 'GET', signal: request.signal });
      return json({ ...result.status, policy: result.policy });
    }
    if (path === '/api/playback/identity' && ['GET', 'DELETE'].includes(request.method)) {
      if (request.method === 'DELETE' && !sameOrigin(request)) throw fail('请求来源不受支持', 'ORIGIN_DENIED', 403);
      if (request.method === 'GET') return json(await identityStatus(account.user.id));
      const result = await resetIdentity(account.user.id); clearPlaybackRotation(account.user.id); clearDecrypted(account.user.id);
      for (const key of cache.keys()) if (key.startsWith(`appdetail:${account.user.id}:`) || key.startsWith(`search:${account.user.id}:`)) cache.delete(key);
      return json(result);
    }
    if (!['GET', 'HEAD'].includes(request.method)) return json({ error: '不支持该请求方式' }, 405);
    if (path === '/api/catalog') return await catalog(fetcher, request, url);
    if (path === '/api/search') return await search(fetcher, request, url, account, accessPassword(options));
    if (path === '/api/resolve') return await resolve(fetcher, request, url);
    if (path === '/api/cover') return await cover(fetcher, request, url);
    const detailMatch = /^\/api\/detail\/([^/]+)$/.exec(path);
    if (detailMatch) return await detail(fetcher, request, detailMatch[1], account);
    const playbackMatch = /^\/api\/playback\/([^/]+)\/([^/]+)$/.exec(path);
    if (playbackMatch) return await playback(fetcher, request, playbackMatch[1], playbackMatch[2], account, accessPassword(options));
    const mediaMatch = /^\/api\/media\/([^/]+)\/([^/]+)$/.exec(path);
    if (mediaMatch) return await media(fetcher, request, mediaMatch[1], mediaMatch[2], account, accessPassword(options));
    const live = await handleLive(request, url, path, fetcher);
    if (live) return live;
    return json({ error: '接口不存在' }, 404);
  } catch (error) { return errorReply(error); }
}
