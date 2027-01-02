// Live (M3U) playlists, the generic stream proxy, Apple CMS source browsing and TVBox JSON configs.
// Every route runs behind the site password (handleApi checks the session first). Each upstream URL
// must pass publicUrl() and every redirect hop is checked again before it is followed.
import { MAX_CONFIG, MAX_PLAYLIST, coverUrl, parseCmsEpisodes, parseCmsList, parseM3u, parseTvBoxConfig, publicUrl, rewritePlaylist } from './live-core.mjs';

const UA = 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0 Mobile Safari/537.36';
const TIMEOUT = 15_000;
const MAX_JSON = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;

function fail(message, status = 400, code = 'INVALID_INPUT') { return Object.assign(new Error(message), { status, code }); }

function json(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

async function readBounded(response, max, label) {
  const advertised = Number(response.headers.get('content-length'));
  if (Number.isFinite(advertised) && advertised > max) { await response.body?.cancel().catch(() => {}); throw fail(`${label}超过大小限制`, 502, 'UPSTREAM_TOO_LARGE'); }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > max) { await reader.cancel().catch(() => {}); throw fail(`${label}超过大小限制`, 502, 'UPSTREAM_TOO_LARGE'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8').decode(bytes);
}

// Fetches a public URL with manual redirects, validating every hop. Returns { response, url }.
async function upstream(fetcher, start, { headers = {}, signal, label = '上游' } = {}) {
  let current = publicUrl(start);
  if (!current) throw fail('地址不是可访问的公网 http(s) 地址', 400, 'URL_REFUSED');
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);
    const onAbort = () => controller.abort();
    signal?.addEventListener?.('abort', onAbort);
    let response;
    try {
      response = await fetcher(current, { headers: { 'User-Agent': UA, Accept: '*/*', ...headers }, redirect: 'manual', signal: controller.signal });
    } catch (error) {
      if (error?.name === 'AbortError') throw fail(`${label}连接超时`, 504, 'UPSTREAM_TIMEOUT');
      throw fail(`${label}连接失败`, 502, 'UPSTREAM_NETWORK');
    } finally { clearTimeout(timer); signal?.removeEventListener?.('abort', onAbort); }
    if (response.status >= 300 && response.status < 400 && response.headers.get('location')) {
      await response.body?.cancel().catch(() => {});
      const next = publicUrl(new URL(response.headers.get('location'), current).href);
      if (!next) throw fail('上游跳转到了不允许的地址', 502, 'UPSTREAM_REDIRECT_REFUSED');
      current = next;
      continue;
    }
    return { response, url: current };
  }
  throw fail('上游跳转次数过多', 502, 'UPSTREAM_REDIRECT_LOOP');
}

function proxyPath(target, referer = '') { return `/api/live/stream?url=${encodeURIComponent(target)}${referer ? `&ref=${encodeURIComponent(referer)}` : ''}`; }

function isPlaylist(url, type) {
  return /\.m3u8?(?:$|\?)/i.test(url) || /mpegurl/i.test(type);
}

async function m3uRoute(fetcher, request, url) {
  const raw = url.searchParams.get('url') || '';
  const { response, url: finalUrl } = await upstream(fetcher, raw, { label: '播放列表' });
  if (!response.ok) throw fail(`播放列表不可用（HTTP ${response.status}）`, 502, 'UPSTREAM_HTTP');
  const text = await readBounded(response, MAX_PLAYLIST, '播放列表');
  const parsed = parseM3u(text);
  if (!parsed.channels.length) throw fail('没有识别到可播放的频道，请确认是 M3U 播放列表。', 422, 'PLAYLIST_EMPTY');
  return json({ source: finalUrl, count: parsed.channels.length, truncated: parsed.truncated, channels: parsed.channels });
}

async function streamRoute(fetcher, request, url) {
  const raw = url.searchParams.get('url') || '';
  const range = request.headers.get('range');
  // Optional Referer from a TVBox play entry (@Referer=...). Only a public URL is forwarded.
  const referer = publicUrl(url.searchParams.get('ref') || '');
  const forward = {};
  if (range && /^bytes=\d*-\d*$/.test(range)) forward.Range = range;
  if (referer) forward.Referer = referer;
  const { response, url: finalUrl } = await upstream(fetcher, raw, { headers: forward, label: '视频源' });
  if (!response.ok && response.status !== 206) {
    await response.body?.cancel().catch(() => {});
    throw fail(`视频源不可用（HTTP ${response.status}）`, 502, 'UPSTREAM_HTTP');
  }
  const type = response.headers.get('content-type') || '';
  if (isPlaylist(finalUrl, type)) {
    const text = await readBounded(response, MAX_PLAYLIST, '播放列表');
    const body = rewritePlaylist(text, finalUrl, target => proxyPath(target, referer));
    return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers: { 'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  const headers = { 'Content-Type': type || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': response.headers.get('accept-ranges') || 'bytes', 'X-Content-Type-Options': 'nosniff' };
  for (const name of ['content-length', 'content-range']) if (response.headers.get(name)) headers[name] = response.headers.get(name);
  return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status === 206 ? 206 : 200, headers });
}

async function cmsFetch(fetcher, api, params) {
  const base = publicUrl(api);
  if (!base) throw fail('影视源接口地址不可用', 400, 'URL_REFUSED');
  const target = new URL(base);
  for (const [key, value] of Object.entries(params)) if (value) target.searchParams.set(key, value);
  const { response } = await upstream(fetcher, target.href, { headers: { Accept: 'application/json' }, label: '影视源' });
  if (!response.ok) { await response.body?.cancel().catch(() => {}); throw fail(`影视源返回 HTTP ${response.status}`, 502, 'UPSTREAM_HTTP'); }
  const text = await readBounded(response, MAX_JSON, '影视源响应');
  try { return JSON.parse(text); } catch { throw fail('影视源返回的不是 JSON，可能不是苹果 CMS 接口', 502, 'CMS_NOT_JSON'); }
}

const page = value => String(Math.max(1, Math.min(9999, Number.parseInt(value, 10) || 1)));

async function cmsListRoute(fetcher, request, url) {
  const api = url.searchParams.get('api') || '';
  const keyword = (url.searchParams.get('wd') || '').slice(0, 80);
  const payload = await cmsFetch(fetcher, api, { ac: 'list', t: (url.searchParams.get('t') || '').replace(/[^\d]/g, '').slice(0, 10), pg: page(url.searchParams.get('pg')), wd: keyword });
  const parsed = parseCmsList(payload, api);
  if (!parsed) throw fail('影视源返回的列表格式不正确', 502, 'CMS_FORMAT');
  // Some sites leave vod_pic out of ac=list but include it in ac=detail. Fill the gaps with one batched detail call.
  const missing = parsed.items.filter(item => !item.cover && /^\d{1,12}$/.test(item.id)).map(item => item.id).slice(0, 20);
  if (missing.length) {
    try {
      const detail = await cmsFetch(fetcher, api, { ac: 'detail', ids: missing.join(',') });
      const covers = new Map((Array.isArray(detail?.list) ? detail.list : []).map(row => [String(row.vod_id), coverUrl(row.vod_pic, api)]));
      for (const item of parsed.items) if (!item.cover && covers.get(item.id)) item.cover = covers.get(item.id);
    } catch { /* covers are optional; the list still shows */ }
  }
  return json(parsed);
}

async function cmsDetailRoute(fetcher, request, url) {
  const api = url.searchParams.get('api') || '';
  const id = url.searchParams.get('id') || '';
  if (!/^[\w-]{1,32}$/.test(id)) throw fail('影片编号不正确', 400);
  const payload = await cmsFetch(fetcher, api, { ac: 'detail', ids: id });
  const row = Array.isArray(payload?.list) ? payload.list[0] : null;
  if (!row) throw fail('影视源没有返回这部影片', 404, 'NOT_FOUND');
  return json({
    id: String(row.vod_id ?? id),
    title: String(row.vod_name || '').trim(),
    cover: coverUrl(row.vod_pic, api),
    remarks: String(row.vod_remarks || ''),
    actor: String(row.vod_actor || '').slice(0, 200),
    director: String(row.vod_director || '').slice(0, 200),
    description: String(row.vod_content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1200),
    sources: parseCmsEpisodes(row),
  });
}

async function tvboxRoute(fetcher, request, url) {
  const raw = url.searchParams.get('url') || '';
  const { response, url: finalUrl } = await upstream(fetcher, raw, { label: 'TVBox 配置' });
  if (!response.ok) throw fail(`配置地址不可用（HTTP ${response.status}）`, 502, 'UPSTREAM_HTTP');
  const text = await readBounded(response, MAX_CONFIG, 'TVBox 配置');
  const parsed = parseTvBoxConfig(text);
  if (!parsed) throw fail('不是可识别的 TVBox JSON 配置（需要包含 sites 数组）', 422, 'CONFIG_INVALID');
  return json({ source: finalUrl, ...parsed });
}

// Returns a Response for /api/live/*, /api/cms/* and /api/tvbox/* or null when the path is not ours.
export async function handleLive(request, url, path, fetcher = globalThis.fetch) {
  const routes = {
    '/api/live/m3u': m3uRoute,
    '/api/live/stream': streamRoute,
    '/api/cms/list': cmsListRoute,
    '/api/cms/detail': cmsDetailRoute,
    '/api/tvbox/config': tvboxRoute,
  };
  const route = routes[path];
  if (!route) return null;
  try {
    return await route(fetcher, request, url);
  } catch (error) {
    if (error?.status && error.code) return json({ error: error.message, code: error.code }, error.status);
    return json({ error: '影视源或直播源暂时无法访问，请稍后重试。', code: 'UPSTREAM_ERROR' }, 502);
  }
}
