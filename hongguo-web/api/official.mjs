// SPDX-License-Identifier: GPL-3.0-only
// Public Hongguo website parsing; independently implemented from the repository's Android contracts.
export const SITE = 'https://hongguoduanju.com';
export const CATEGORIES = ['real-drama', 'comic-drama', 'ai-drama'];
export const BOARDS = ['hot-drama', 'hot-real-drama', 'hot-comic-drama', 'hot-ai-drama'];
export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
export const ID = /^[1-9]\d{0,29}$/;
export const EPISODE = /^(?:[1-9]\d{0,29}|v\d+_[A-Za-z0-9_-]{8,128})$/;
const MAX_HTML = 8 * 1024 * 1024;
const MEDIA_HOSTS = ['hongguoduanju.com', 'qznovelvod.com', 'fqnovelvod.com', 'douyinvod.com'];
const IMAGE_HOSTS = ['hongguoduanju.com', 'fqnovelpic.com', 'qznovelpic.com', 'byteimg.com', 'fqnovel.com'];
const SHARE_HOSTS = ['hongguoduanju.com', 'novelquickapp.com', 'changdunovel.com', 'fqnovel.com', 'snssdk.com'];

export function fail(message, code = 'SOURCE_INVALID', status = 502) {
  return Object.assign(new Error(message), { code, status });
}

export function text(value, max = 8000) {
  if (typeof value !== 'string') return '';
  const valueText = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return valueText.length > max ? valueText.slice(0, max) : valueText;
}

function number(value, max = 100000) {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') return 0;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= max ? Math.floor(n) : 0;
}

export function decodeHtml(value) {
  return String(value || '').replace(/&(#x[0-9a-f]+|#\d+|quot|apos|amp|lt|gt|nbsp);/gi, (all, key) => {
    if (key[0] !== '#') return ({ quot: '"', apos: "'", amp: '&', lt: '<', gt: '>', nbsp: ' ' })[key.toLowerCase()];
    const point = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : all;
  });
}

function plain(value) { return decodeHtml(String(value || '').replace(/<[^>]*>/g, ' ')).trim(); }

export function publicHttpsUrl(value, max = 16384) {
  if (typeof value !== 'string' || value.length > max || /[\s\\]/.test(value)) return '';
  try {
    const url = new URL(value.replace(/&amp;/gi, '&'));
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    const labels = host.split('.');
    if (url.protocol !== 'https:' || url.username || url.password || url.port && url.port !== '443' ||
        host.includes(':') || labels.length < 2 || labels.some(label => !/^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label)) ||
        /(^|\.)(localhost|local|internal|lan|home|test|invalid|example|onion)$/.test(host) || /^(?:\d+|0x[\da-f]+)$/i.test(labels.at(-1))) return '';
    url.hash = '';
    return url.href;
  } catch { return ''; }
}

export function hostAllowed(value, hosts) {
  const safe = publicHttpsUrl(value);
  if (!safe) return false;
  const host = new URL(safe).hostname.toLowerCase().replace(/\.$/, '');
  return hosts.some(domain => host === domain || host.endsWith(`.${domain}`));
}

export const mediaAllowed = value => hostAllowed(value, MEDIA_HOSTS);
export const imageAllowed = value => hostAllowed(value, IMAGE_HOSTS);
export const shareAllowed = value => hostAllowed(value, SHARE_HOSTS);

export function webpCover(value) {
  let candidate = value;
  if (typeof candidate === 'string' && candidate.startsWith('//')) candidate = `https:${candidate}`;
  if (typeof candidate === 'string' && /^http:\/\//i.test(candidate)) {
    try { const url = new URL(candidate); url.protocol = 'https:'; if (imageAllowed(url.href)) candidate = url.href; } catch { return ''; }
  }
  const safe = publicHttpsUrl(candidate, 4096);
  if (!safe) return '';
  try {
    const url = new URL(safe);
    if (/(?:^|\.)(?:fqnovelpic\.com|byteimg\.com)$/i.test(url.hostname)) {
      const match = /^(\/novel-pic\/[A-Za-z0-9_-]{8,128})~.+\.(?:heic|image)$/i.exec(url.pathname);
      if (match) return `https://p3-novel.byteimg.com${match[1]}~tplv-shrink:640:0.webp`;
    }
    return safe;
  } catch { return ''; }
}

export function extractRouterData(html) {
  if (typeof html !== 'string' || !html.trim() || html.length > MAX_HTML) throw fail('来源页面为空或超过大小限制');
  const match = /(?:window\.)?_ROUTER_DATA\s*=\s*(\{)/.exec(html);
  if (!match) throw fail('来源页面未返回目录数据，可能暂时无法访问');
  const start = match.index + match[0].length - 1;
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < html.length; i++) {
    const char = html[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === '\\') quoted = true;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) {
      try { return JSON.parse(html.slice(start, i + 1)); }
      catch { throw fail('来源目录数据不是有效 JSON'); }
    }
  }
  throw fail('来源目录数据不完整');
}

function tagsOf(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(tag => text(typeof tag === 'string' ? tag : tag?.name || tag?.tag_name || tag?.title, 40)).filter(Boolean))].slice(0, 8);
}

export function normalizeSeries(raw, kind = 'catalog') {
  if (!raw || typeof raw !== 'object') return null;
  const data = kind === 'search' && raw.video_data && typeof raw.video_data === 'object' && Object.keys(raw.video_data).length ? raw.video_data : raw;
  const seriesId = String(data.series_id || data.seriesId || (kind === 'search' ? raw.keyword : '') || '');
  const title = text(data.series_name || data.series_title || data.title || (kind === 'search' ? raw.name : ''), 200);
  if (!ID.test(seriesId) || !title) return null;
  const count = number(data.episode_cnt ?? data.episode_count ?? data.episodeCount, 10000) || (Array.isArray(data.episodeVids) ? data.episodeVids.length : 0);
  const label = text(data.episode_right_text || data.episode_label || data.episodeLabel, 80);
  const rank = number(data.rank, 10000);
  const heat = text(data.heatText || data.heat, 60);
  return {
    seriesId, title, coverUrl: webpCover(data.series_cover || data.cover || data.coverUrl),
    description: text(data.series_intro || data.description), episodeCount: count, episodeLabel: label,
    tags: tagsOf(data.tags || data.category_list), ...(rank ? { rank } : {}), ...(heat ? { heat } : {}),
  };
}

function unique(items, kind) {
  const seen = new Set();
  return items.map(item => normalizeSeries(item, kind)).filter(item => {
    if (!item || seen.has(item.seriesId)) return false;
    seen.add(item.seriesId);
    return true;
  });
}

function genres(data) {
  const list = (Array.isArray(data?.selectorList) ? data.selectorList : []).flatMap(row => Array.isArray(row?.items) ? row.items : []);
  const seen = new Set();
  return list.flatMap(item => {
    const slug = typeof item?.selector_item_id === 'string' ? item.selector_item_id : '';
    const label = text(item?.show_name, 40);
    if (!/^[a-z0-9-]{1,60}$/.test(slug) || !label || seen.has(slug)) return [];
    seen.add(slug);
    return [{ slug, label }];
  }).slice(0, 30);
}

export function parseCatalog(html, { category = 'real-drama', page = 1, genre = '' } = {}) {
  const router = extractRouterData(html);
  const data = Object.values(router.loaderData || {}).find(value => value?.categoryRoute?.contentType === category);
  if (!data || data.isSuccess === false || !Array.isArray(data.recommendList)) throw fail('来源目录暂不可用，请稍后重试');
  return { items: unique(data.recommendList, 'catalog'), page: number(data.pagination?.pageNum) || page,
    totalPages: number(data.pagination?.totalPages), total: number(data.pagination?.total), genres: genres(data), category, genre };
}

export function parseRanking(html, { category = 'hot-drama', page = 1 } = {}) {
  let data;
  try { data = Object.values(extractRouterData(html).loaderData || {}).find(value => Array.isArray(value?.rankList)); } catch { /* streamed or semantic ranking */ }
  for (const script of String(html).matchAll(/<script\b([^>]*)>/gi)) {
    if (!/data-fn-name=["']mergeLoaderData["']/.test(script[1])) continue;
    const encoded = script[1].match(/data-fn-args=(?:"([^"]*)"|'([^']*)')/);
    if (!encoded) continue;
    try {
      const args = JSON.parse(decodeHtml(encoded[1] ?? encoded[2]));
      if (args[0] !== `rank_${category}/page` || !Array.isArray(args[1])) continue;
      const content = args[1].find(item => item.key === 'content' && item.routerDataFnName === 'p');
      if (content?.routerDataFnArgs?.[0]) data = JSON.parse(content.routerDataFnArgs[0]);
    } catch { /* semantic fallback below */ }
  }
  let items = data?.isSuccess !== false && Array.isArray(data?.rankList) ? unique(data.rankList, 'rank') : [];
  if (!items.length) {
    const fallback = [];
    for (const match of String(html).matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)) {
      const article = match[1];
      const heading = article.match(/<h2\b[^>]*\bid=["']rank-title-(\d+)["'][^>]*>([\s\S]*?)<\/h2>/i);
      if (!heading || !article.includes(`/detail?series_id=${heading[1]}`)) continue;
      const cover = article.match(/<img\b[^>]*\bsrc=(?:"([^"]*)"|'([^']*)')/i);
      const tags = article.match(/<p\b[^>]*class=["'][^"']*pc-categories-[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
      fallback.push({ seriesId: heading[1], title: plain(heading[2]), rank: article.match(/<span\b[^>]*>\s*(\d+)\s*<\/span>/i)?.[1],
        heatText: plain(article).match(/[\d.,]+\s*[万亿]?\s*热度/)?.[0] || '', cover: cover ? decodeHtml(cover[1] ?? cover[2]) : '',
        tags: tags ? Array.from(tags[1].matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/gi), tag => plain(tag[1])) : [] });
    }
    items = unique(fallback, 'rank');
  }
  if (!items.length) throw fail('来源榜单暂不可用，请稍后重试');
  const nav = String(html).match(/<nav\b[^>]*aria-label=["']榜单分页["'][^>]*>([\s\S]*?)<\/nav>/i)?.[1] || '';
  const current = number(data?.pagination?.pageNum) || Number(nav.match(/aria-current=["']page["'][^>]*>(\d+)/)?.[1]) || page;
  const pages = Array.from(nav.matchAll(/href=["']([^"']+)["']/g), match => {
    try { const url = new URL(decodeHtml(match[1]), SITE); return url.origin === SITE && url.pathname === `/rank/${category}` ? number(url.searchParams.get('page')) || 1 : 0; } catch { return 0; }
  });
  return { items, page: current, totalPages: number(data?.pagination?.totalPages) || Math.max(current, ...pages), total: 0, category };
}

export function parseSearchPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw fail('搜索返回异常数据', 'SEARCH_FORMAT');
  if (typeof payload.code === 'string' && payload.code !== '0') throw fail('搜索服务暂不可用', 'SEARCH_UNAVAILABLE');
  if (!Array.isArray(payload.searchList)) throw fail('搜索返回异常数据', 'SEARCH_FORMAT');
  const items = unique(payload.searchList, 'search');
  if (!items.length && payload.searchList.length) throw fail('搜索返回的条目无法识别', 'SEARCH_FORMAT');
  return { items, total: number(payload.totalCount ?? payload.total), page: number(payload.pageNum) || 1,
    totalPages: number(payload.totalPages), hasMore: payload.hasMore === true };
}

export function parseSearchHtml(html) {
  const data = extractRouterData(html).loaderData?.['search_(keyword)/page'];
  if (!data || data.isSuccess === false) throw fail('来源搜索暂不可用');
  return parseSearchPayload(data);
}

function detailData(html, seriesId, playback = false) {
  const loaders = extractRouterData(html).loaderData || {};
  const data = (playback ? loaders['player_(series_id)/(vid)/page'] || loaders['player_(series_id)/page'] : loaders['player_(series_id)/page'] || loaders['player_(series_id)/(vid)/page']) || loaders.detail_page ||
    Object.values(loaders).find(value => String(value?.seriesDetail?.series_id || '') === seriesId);
  if (!data || data.isSuccess === false || String(data.seriesDetail?.series_id || '') !== seriesId ||
      data.series_id !== undefined && String(data.series_id) !== seriesId) throw fail('剧集详情与请求编号不一致', 'IDENTITY_MISMATCH');
  return data;
}

export function parseDetail(html, seriesId) {
  if (!ID.test(seriesId)) throw fail('剧集编号无效', 'INVALID_INPUT', 400);
  const data = detailData(html, seriesId);
  const raw = data.seriesDetail;
  const item = normalizeSeries(raw);
  if (!item || !Array.isArray(raw.vid_list)) throw fail('来源页面缺少剧集详情或分集列表');
  const ids = raw.vid_list.filter(value => typeof value === 'string' && EPISODE.test(value));
  const accessible = number(raw.accessible_episode_cnt, 2000);
  const total = number(raw.series_episode_info?.episode_cnt, 10000) || item.episodeCount;
  const seen = new Set();
  const episodes = ids.slice(0, 2000).flatMap((vid, index) => {
    if (seen.has(vid)) return [];
    seen.add(vid);
    const available = accessible > 0 ? index < accessible : /^v\d+_/.test(vid);
    return [{ vid, index: index + 1, webAvailable: available, availability: available ? 'available' : 'unknown' }];
  });
  if (!episodes.length) throw fail('官网暂未提供本剧的分集', 'DETAIL_UNAVAILABLE');
  const complete = total === 0 || episodes.length >= total;
  return { ...item, episodeCount: total || episodes.length, episodes, accessibleEpisodeCount: episodes.filter(row => row.webAvailable).length,
    complete, previewOnly: !complete || episodes.some(row => /^v\d+_/.test(row.vid)),
    rating: number(data.seriesSocialInfo?.rating, 10), sourceUrl: `${SITE}/detail?series_id=${seriesId}` };
}

function videoObjects(value) {
  if (Array.isArray(value)) return value.flatMap(videoObjects);
  if (!value || typeof value !== 'object') return [];
  return [...(value['@type'] === 'VideoObject' ? [value] : []), ...videoObjects(value['@graph'])];
}

function matchesPlayer(value, seriesId, vid, canonical = false) {
  try {
    const url = new URL(value);
    return url.origin === SITE && !url.username && !url.password && (url.pathname === `/player/${seriesId}/${vid}` ||
      canonical && !url.search && url.pathname === `/player/${seriesId}`);
  } catch { return false; }
}

function mediaUrl(raw) {
  const safe = publicHttpsUrl(typeof raw === 'string' ? raw.replace(/\\u0026/gi, '&').replace(/\\u002f/gi, '/').replace(/\\\//g, '/') : '');
  if (!safe) return '';
  const url = new URL(safe);
  const query = url.search.slice(1).split('&').filter(part => {
    try { return decodeURIComponent(part.split('=')[0]).toLowerCase() !== 'range'; } catch { return false; }
  }).join('&');
  url.search = query;
  return url.href;
}

export function parsePlayback(html, seriesId, vid) {
  if (!ID.test(seriesId) || !EPISODE.test(vid)) throw fail('剧集或分集编号无效', 'INVALID_INPUT', 400);
  const data = detailData(html, seriesId, true);
  if (String(data.vid || '') !== vid) throw fail('播放页面与所选分集不一致', 'IDENTITY_MISMATCH');
  const seo = data.publicVideoSeo;
  if (data.req?.pcLoginRequired === true || data.req?.pcAuthenticatedPlayback === true) throw fail('本集需要官网登录，请在红果官方应用查看', 'LOGIN_REQUIRED', 403);
  if (data.protectedPlayback === true) {
    if (data.req?.pcLoginRequired !== false || data.req?.pcAuthenticatedPlayback !== false || typeof data.req?.encryptedBrowserAllowed !== 'boolean')
      throw fail('官网未明确开放本集的游客播放', 'EPISODE_UNAVAILABLE', 403);
    if (seo?.available !== true || String(seo?.seriesId || '') !== seriesId || String(seo?.itemId || '') !== vid ||
        !Array.isArray(data.seriesDetail?.vid_list) || !data.seriesDetail.vid_list.includes(vid)) throw fail('官网未开放本集公开播放', 'EPISODE_UNAVAILABLE', 403);
    const duration = Number(seo.durationSeconds), width = Number(seo.width), height = Number(seo.height);
    if (!Number.isFinite(duration) || duration < 1 || duration > 7200 || ![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 16384)) throw fail('官网缺少可验证的分集时长或尺寸', 'EPISODE_UNAVAILABLE', 403);
    return { guest: true, seriesId, vid, duration, width, height };
  }
  if (!seo || seo.available !== true || String(seo.seriesId || '') !== seriesId || String(seo.itemId || '') !== vid) throw fail('官网未开放本集公开播放，请在官方应用查看', 'EPISODE_UNAVAILABLE', 403);
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\btype\s*=\s*["']application\/ld\+json["']/i.test(script[1])) continue;
    let json; try { json = JSON.parse(script[2]); } catch { continue; }
    for (const video of videoObjects(json)) {
      const url = mediaUrl(video.contentUrl);
      if (!url) continue;
      const target = new URL(url);
      const official = target.origin === SITE && target.pathname.startsWith('/video/public/');
      const bound = official && target.pathname.startsWith(`/video/public/${vid}/`);
      if (official && !bound) continue;
      const canonical = data.seriesDetail?.vid_list?.[0] === vid || bound;
      if (!matchesPlayer(video.url, seriesId, vid, canonical) || video['@id'] && !matchesPlayer(video['@id'], seriesId, vid, canonical)) continue;
      return { url, seriesId, vid, source: 'web' };
    }
  }
  throw fail('该分集暂无官网公开播放地址', 'NO_PLAYABLE_URL', 404);
}

export function parseGuest(payload, seriesId, vid, page) {
  if (!payload || typeof payload !== 'object' || Number(payload.base_resp?.StatusCode) !== 0) throw fail('官网暂未允许本集游客播放', 'EPISODE_UNAVAILABLE', 403);
  for (const key of ['item_id', 'vid']) if (key in payload && String(payload[key]) !== vid) throw fail('官网返回的分集身份不匹配', 'IDENTITY_MISMATCH');
  for (const key of ['series_id', 'seriesId']) if (key in payload && String(payload[key]) !== seriesId) throw fail('官网返回的剧集身份不匹配', 'IDENTITY_MISMATCH');
  for (const key of ['code', 'Code', 'error_code']) if (key in payload && Number(payload[key]) !== 0) throw fail('官网暂未允许本集游客播放', 'EPISODE_UNAVAILABLE', 403);
  for (const key of ['is_trial_video', 'is_preview', 'encrypt', 'encrypted', 'login_required']) if (key in payload && payload[key] !== false) throw fail('官网未提供可确认的完整公开片源', 'EPISODE_UNAVAILABLE', 403);
  const expiry = Number(payload.url_expire);
  if (!Number.isInteger(expiry) || expiry <= Date.now() / 1000 || expiry > 4102444800) throw fail('官网播放地址已过期或有效期无效', 'EPISODE_UNAVAILABLE', 403);
  const url = mediaUrl(payload.main_url);
  if (!url || !hostAllowed(url, MEDIA_HOSTS.filter(host => host !== 'hongguoduanju.com'))) throw fail('官网返回了不受支持的媒体服务', 'INVALID_MEDIA_URL');
  return { url, seriesId, vid, source: 'web', guestPlayback: true, expectedDurationSeconds: page.duration,
    width: page.width, height: page.height, urlExpiresAt: expiry };
}

export function seriesIdFromInput(input) {
  if (typeof input !== 'string' || input.length > 4096) return '';
  const value = input.trim();
  if (ID.test(value)) return value;
  const withoutLinks = value.replace(/https?:\/\/[^\s<>"'，。！？；、【】（）]+/gi, ' ');
  const explicit = withoutLinks.match(/(?:^|[^A-Za-z0-9_])(?:video_)?series_id["']?\s*[:=]\s*["']?([1-9]\d{0,29})(?![A-Za-z0-9_])/i);
  if (explicit) return explicit[1];
  try {
    const link = value.match(/https?:\/\/[^\s<>"'，。！？；、【】（）]+/i)?.[0]?.replace(/[),.;!]+$/, '') || value;
    const url = new URL(link);
    if (!shareAllowed(url.href)) return '';
    const direct = url.searchParams.get('video_series_id') || url.searchParams.get('series_id');
    if (ID.test(direct || '')) return direct;
    const player = url.pathname.match(/^\/player\/([1-9]\d{0,29})(?:\/|$)/);
    if (player) return player[1];
    const scheme = url.searchParams.get('schemeParams');
    if (scheme) { const match = decodeURIComponent(scheme).match(/"video_id"\s*:\s*"([1-9]\d{0,29})"/); if (match) return match[1]; }
  } catch { /* not a URL */ }
  return '';
}
