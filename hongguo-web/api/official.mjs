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
      else if (char === '\\') escaped = true;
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
  const video = kind === 'search' ? raw.video_data : null;
  const data = Array.isArray(video) ? video.find(item => item && typeof item === 'object' && (item.series_id || item.seriesId) && (item.series_name || item.series_title || item.title)) || video.find(item => item && typeof item === 'object' && (item.series_id || item.seriesId || item.series_title || item.title)) || raw : video && typeof video === 'object' && Object.keys(video).length ? video : raw;
  const seriesId = String(data.series_id || data.seriesId || (kind === 'search' ? raw.series_id || raw.seriesId || raw.keyword : '') || '');
  const title = text(data.series_name || data.series_title || data.title || (kind === 'search' ? raw.series_name || raw.series_title || raw.title || raw.name : ''), 200);
  if (!ID.test(seriesId) || !title) return null;
  const count = number(data.episode_cnt ?? data.episode_count ?? data.episodeCount ?? (kind === 'search' ? raw.episode_cnt ?? raw.episode_count ?? raw.episodeCount : undefined), 10000) || (Array.isArray(data.episodeVids) ? data.episodeVids.length : 0);
  const label = text(data.episode_right_text || data.episode_label || data.episodeLabel, 80);
  const rank = number(data.rank, 10000);
  const heat = text(data.heatText || data.heat, 60);
  return {
    seriesId, title, coverUrl: webpCover(data.series_cover || data.cover || data.coverUrl || (kind === 'search' ? data.cover_url || raw.series_cover || raw.cover || raw.coverUrl || raw.cover_url : '')),
    description: text(data.series_intro || data.description || (kind === 'search' ? raw.series_intro || raw.description : '')), episodeCount: count, episodeLabel: label,
    tags: tagsOf(data.tags || data.category_list || (kind === 'search' ? raw.tags || raw.category_list : undefined)), ...(rank ? { rank } : {}), ...(heat ? { heat } : {}),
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

function searchData(value, depth = 0) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || depth > 5) return null;
  for (const key of ['code', 'error_code', 'statusCode']) {
    if (value[key] != null && ![0, '0', 200, '200'].includes(value[key])) throw fail('搜索服务暂不可用', 'SEARCH_UNAVAILABLE');
  }
  if (value.isSuccess === false || value.success === false) throw fail('搜索服务暂不可用', 'SEARCH_UNAVAILABLE');
  if (Array.isArray(value.searchList) || Array.isArray(value.search_list) || Array.isArray(value.searchResults)) return value;
  for (const key of ['data', 'result', 'payload', 'searchData', 'searchResult']) {
    const nested = searchData(value[key], depth + 1);
    if (nested) return nested;
  }
  return null;
}

export function parseSearchPayload(payload, { page = 1, requireExplicitEmpty = false } = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw fail('搜索返回异常数据', 'SEARCH_FORMAT');
  const data = searchData(payload);
  if (!data) throw fail('搜索返回异常数据', 'SEARCH_FORMAT');
  const list = data.searchList || data.search_list || data.searchResults;
  const items = unique(list, 'search');
  if (!items.length && list.length) throw fail('搜索返回的条目无法识别', 'SEARCH_FORMAT');
  const pagination = data.pagination || payload.pagination || {};
  const current = number(data.pageNum ?? data.page ?? pagination.pageNum ?? pagination.page ?? payload.pageNum ?? payload.page, 1000);
  if (current && current !== page) throw fail('搜索返回的页码与请求不一致', 'SEARCH_PAGE_MISMATCH');
  const total = number(data.totalCount ?? data.total ?? pagination.totalCount ?? pagination.total ?? payload.totalCount ?? payload.total);
  const totalPages = number(data.totalPages ?? pagination.totalPages ?? payload.totalPages, 1000);
  const explicit = [data.totalCount, data.total, pagination.totalCount, pagination.total, payload.totalCount, payload.total].some(value => value === 0 || value === '0') || current > 0 && [data.hasMore, data.has_more, pagination.hasMore, payload.hasMore].some(value => value === false || value === 'false');
  if (requireExplicitEmpty && !items.length && !explicit) throw fail('搜索接口未确认空结果', 'SEARCH_FORMAT');
  return { items, total, page: current || page, totalPages, hasMore: (data.hasMore ?? data.has_more ?? pagination.hasMore ?? payload.hasMore) === true };
}

function searchRouter(html) {
  try {
    const loaders = extractRouterData(html).loaderData || {};
    const named = loaders['search_(keyword)/page'] || Object.entries(loaders).find(([key]) => /^search(?:_|\/)|\/search\//i.test(key))?.[1];
    if (named) { const data = searchData(named); if (data) return data; }
    for (const value of Object.values(loaders)) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        try { const data = searchData(value); if (data) return data; } catch (error) { if (error?.code !== 'SEARCH_UNAVAILABLE') throw error; }
      }
    }
  } catch { /* streamed or semantic search below */ }
  for (const script of String(html).matchAll(/<script\b([^>]*)>/gi)) {
    if (!/data-fn-name=["']mergeLoaderData["']/.test(script[1])) continue;
    const encoded = script[1].match(/data-fn-args=(?:"([^"]*)"|'([^']*)')/);
    if (!encoded) continue;
    try {
      const args = JSON.parse(decodeHtml(encoded[1] ?? encoded[2]));
      if (!/^search(?:_|\/)|\/search\//i.test(String(args[0])) || !Array.isArray(args[1])) continue;
      for (const entry of args[1]) {
        if (entry?.key !== 'content' || entry?.routerDataFnName !== 'p') continue;
        const raw = entry.routerDataFnArgs?.[0], value = typeof raw === 'string' ? JSON.parse(raw) : raw;
        const data = searchData(value); if (data) return data;
      }
    } catch { /* another streamed route or semantic search may still contain results */ }
  }
  return null;
}

function recommendationHeading(value) { return /^(?:为你)?(?:推荐|热门推荐|热播推荐|猜你喜欢|相关推荐|热门短剧|热门榜单|更多推荐|更多短剧|热门|更多)(?:短剧|列表)?$/.test(searchTitle(value)); }
function beforeRecommendations(value) {
  for (const heading of value.matchAll(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/gi)) if (recommendationHeading(heading[1])) return value.slice(0, heading.index);
  return value;
}
function searchScope(html) {
  const opening = /<(section|div|main|ul|ol)\b[^>]*(?:aria-label|class|id|data-testid)=["'][^"']*(?:search[-_ ]?(?:results?|list)(?![A-Za-z0-9_]|[-_ ](?:list[-_ ])?(?:item|card|entry))|搜索结果)[^"']*["'][^>]*>/gi;
  for (const match of html.matchAll(opening)) {
    const from = match.index + match[0].length, tag = match[1], tail = html.slice(from), pattern = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    let depth = 1, scoped = tail;
    for (const candidate of tail.matchAll(pattern)) {
      if (candidate[1]) depth--; else if (!/\/>$/.test(candidate[0])) depth++;
      if (!depth) { scoped = tail.slice(0, candidate.index); break; }
    }
    return beforeRecommendations(scoped);
  }
  const heading = /<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/gi;
  for (const match of html.matchAll(heading)) if (/搜索结果|搜索到|相关短剧/.test(plain(match[1]))) return beforeRecommendations(html.slice(match.index + match[0].length));
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
  if (/搜索结果|搜索到|相关短剧/.test(plain(title))) return beforeRecommendations(html);
  return '';
}

function searchTitle(value) { return decodeHtml(String(value || '').replace(/<br\s*\/?\s*>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim(); }

function matchingTitle(title, keyword) {
  const normalize = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  const terms = String(keyword || '').normalize('NFKC').trim().toLowerCase().split(/[\s\p{P}\p{S}]+/u).filter(Boolean);
  const clean = normalize(title);
  return !!clean && (!terms.length || terms.every(term => clean.includes(term)) || clean.includes(normalize(keyword)));
}

export function parseSearchHtml(html, { keyword = '', page = 1 } = {}) {
  if (typeof html !== 'string' || !html.trim() || html.length > MAX_HTML) throw fail('来源搜索暂不可用', 'SEARCH_UNAVAILABLE');
  const data = searchRouter(html);
  if (data) return parseSearchPayload(data, { page });
  if (page !== 1) throw fail('来源搜索未返回指定页码', 'SEARCH_PAGE_MISMATCH');
  const scope = searchScope(html), items = [];
  const hrefId = value => { try { const url = new URL(decodeHtml(value), SITE); if (url.origin === SITE) return url.pathname === '/detail' ? url.searchParams.get('series_id') || '' : url.pathname.match(/^\/player\/([1-9]\d{0,29})(?:\/|$)/)?.[1] || ''; } catch { /* unrelated link */ } return ''; };
  for (const article of scope.matchAll(/<(article|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const body = article[2], links = [...body.matchAll(/<a\b[^>]*\bhref=(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi)];
    const link = links.find(candidate => ID.test(hrefId(candidate[1] ?? candidate[2])));
    if (!link) continue;
    const id = hrefId(link[1] ?? link[2]);
    const heading = body.match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i);
    const image = body.match(/<img\b[^>]*>/i)?.[0] || '', cover = image.match(/\bsrc=(?:"([^"]*)"|'([^']*)')/i), alt = image.match(/\balt=(?:"([^"]*)"|'([^']*)')/i);
    const title = searchTitle(heading?.[1] || (alt?.[1] ?? alt?.[2]) || link[3]);
    if (!title || /^(?:播放正片|详情|查看|第\s*\d+\s*集|\d+)$/.test(title) || /推荐|广告|猜你喜欢/.test(title) || /(?:recommend|advert|guess)[-_ ]?(?:card|item|list)/i.test(article[0].match(/^<[^>]+>/)?.[0] || '')) continue;
    const count = plain(body).match(/(?:全|共|更新至|更新到)?\s*(\d{1,5})\s*集/);
    items.push({ seriesId: id, title, cover: cover ? decodeHtml(cover[1] ?? cover[2]) : '', episodeCount: count?.[1] || 0 });
  }
  if (!items.length && scope) for (const link of scope.matchAll(/<a\b[^>]*\bhref=(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi)) {
    let id = '';
    try { const url = new URL(decodeHtml(link[1] ?? link[2]), SITE); if (url.origin === SITE) id = url.pathname === '/detail' ? url.searchParams.get('series_id') || '' : url.pathname.match(/^\/player\/([1-9]\d{0,29})(?:\/|$)/)?.[1] || ''; } catch { continue; }
    const title = searchTitle(link[3]);
    if (ID.test(id) && title && !/^(?:播放正片|详情|查看|第\s*\d+\s*集|\d+)$/.test(title) && matchingTitle(title, keyword)) items.push({ seriesId: id, title });
  }
  const normalized = unique(items, 'search');
  if (!normalized.length) {
    if (scope && /没有找到|未找到|暂无相关|没有相关|未搜到|没有搜到|搜索结果为空|无搜索结果/.test(plain(scope))) return { items: [], total: 0, page, totalPages: 0, hasMore: false };
    throw fail('来源搜索暂不可用，未返回相关短剧', 'SEARCH_UNAVAILABLE');
  }
  return { items: normalized, total: 0, page, totalPages: 0, hasMore: false };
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
  if (seo && (seo.available === false || seo.seriesId != null && String(seo.seriesId) !== seriesId || seo.itemId != null && String(seo.itemId) !== vid)) throw fail('官网未开放本集公开播放，请在官方应用查看', 'EPISODE_UNAVAILABLE', 403);
  if (seo?.available === true && (String(seo.seriesId || '') !== seriesId || String(seo.itemId || '') !== vid)) throw fail('官网未开放本集公开播放，请在官方应用查看', 'EPISODE_UNAVAILABLE', 403);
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
