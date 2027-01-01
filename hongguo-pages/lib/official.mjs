export const SITE = 'https://hongguoduanju.com';
export const UA = 'Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
export const CATEGORIES = ['real-drama', 'comic-drama', 'ai-drama'];
export const BOARDS = ['hot-drama', 'hot-real-drama', 'hot-comic-drama', 'hot-ai-drama'];
export const ID = /^[1-9]\d{0,29}$/;
export const EPISODE = /^[1-9]\d{0,29}$/;

export function fail(message, code, status = 502) {
  const err = new Error(message);
  err.code = code;
  err.status = status;
  return err;
}

export function publicHttpsUrl(url, maxLen = 4096) {
  if (typeof url !== 'string' || url.length > maxLen) return '';
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u.href : '';
  } catch { return ''; }
}

export function mediaAllowed(url) {
  if (!publicHttpsUrl(url)) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return ['hongguoduanju.com', 'fqnovelpic.com', 'qznovelpic.com', 'byteimg.com', 'fqnovel.com', 'snssdk.com', 'vip.12655.com'].some(d => host === d || host.endsWith('.' + d));
  } catch { return false; }
}

export function imageAllowed(url) {
  return mediaAllowed(url);
}

export function shareAllowed(url) {
  if (!publicHttpsUrl(url)) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return ['hongguoduanju.com', 'novelquickapp.com', 'changdunovel.com', 'fqnovel.com', 'snssdk.com'].some(d => host === d || host.endsWith('.' + d));
  } catch { return false; }
}

export function parseCatalog(html, { category, page, genre }) {
  const items = [];
  const genreMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (genreMatch) {
    try {
      const data = JSON.parse(genreMatch[1]);
      const genres = data.props?.pageProps?.genres?.map(g => ({ slug: g.slug, label: g.name })) || [];
      return { items, genres, total: data.props?.pageProps?.total || 0, page, totalPages: data.props?.pageProps?.totalPages || 1 };
    } catch { }
  }
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match;
    while ((match = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match[1], coverUrl: match[2], title: match[3].replace(/&amp;/g, '&'), episodeCount: 0, tags: [], heat: '' });
    }
  }
  return { items, genres: [], total: 0, page, totalPages: 1 };
}

export function parseRanking(html, { category, page }) {
  const items = [];
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match;
    let rank = 1;
    while ((match = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match[1], coverUrl: match[2], title: match[3].replace(/&amp;/g, '&'), episodeCount: 0, tags: [], heat: '', rank: rank++ });
    }
  }
  return { items, total: items.length, page, totalPages: 1 };
}

export function parseSearchPayload(payload, { page, requireExplicitEmpty }) {
  const items = [];
  if (payload?.data?.list) {
    for (const item of payload.data.list) {
      items.push({
        seriesId: String(item.series_id || item.video_series_id || ''),
        coverUrl: item.cover_url || item.cover || '',
        title: item.title || item.name || '',
        episodeCount: item.episode_count || item.total_episode || 0,
        tags: item.tags || [],
        heat: item.heat || item.play_count || ''
      });
    }
  }
  return { items, cursor: payload.data?.cursor || '', hasMore: !!payload.data?.has_more, total: payload.data?.total || 0, page };
}

export function parseSearchHtml(html, { keyword, page }) {
  const items = [];
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match;
    while ((match = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match[1], coverUrl: match[2], title: match[3].replace(/&amp;/g, '&'), episodeCount: 0, tags: [], heat: '' });
    }
  }
  return { items, cursor: '', hasMore: items.length > 0, total: items.length, page };
}

export function parseDetail(html, seriesId) {
  const episodes = [];
  const epMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (epMatch) {
    try {
      const data = JSON.parse(epMatch[1]);
      const epList = data.props?.pageProps?.episodeList || data.props?.pageProps?.episodes || [];
      for (const ep of epList) {
        episodes.push({ vid: String(ep.video_id || ep.vid || ''), index: ep.index || ep.episode_index || 0, title: ep.title || `第 ${ep.index || 0} 集` });
      }
      return {
        seriesId,
        title: data.props?.pageProps?.title || data.props?.pageProps?.seriesInfo?.title || '未命名短剧',
        coverUrl: data.props?.pageProps?.cover_url || data.props?.pageProps?.seriesInfo?.cover_url || '',
        episodeCount: data.props?.pageProps?.total_episode || episodes.length,
        episodeLabel: data.props?.pageProps?.episode_label || '',
        tags: data.props?.pageProps?.tags || [],
        description: data.props?.pageProps?.description || data.props?.pageProps?.seriesInfo?.description || '',
        sourceUrl: data.props?.pageProps?.sourceUrl || `https://hongguoduanju.com/detail?series_id=${seriesId}`,
        episodes,
        previewOnly: !data.props?.pageProps?.isComplete
      };
    } catch { }
  }
  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  const coverMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
  const descMatch = html.match(/<meta name="description" content="([^"]+)"/);
  return {
    seriesId,
    title: titleMatch ? titleMatch[1].replace(' - 红果短剧', '') : '未命名短剧',
    coverUrl: coverMatch ? coverMatch[1] : '',
    episodeCount: 0,
    tags: [],
    description: descMatch ? descMatch[1] : '',
    sourceUrl: `https://hongguoduanju.com/detail?series_id=${seriesId}`,
    episodes: [],
    previewOnly: true
  };
}

export function parsePlayback(html, seriesId, vid) {
  const urlMatch = html.match(/<video[^>]+src="([^"]+)"/) || html.match(/src:\s*["']([^"']+)["']/);
  const url = urlMatch ? urlMatch[1] : '';
  return { seriesId, vid, url, guestPlayback: !url, quality: '1080p', codec: 'h264', width: 1920, height: 1080, expectedDurationSeconds: 0, urlExpiresAt: Date.now() + 3600000 };
}

export function parseGuest(payload, seriesId, vid, fallback) {
  return { ...fallback, url: payload.url || fallback.url, guestPlayback: true };
}

export function seriesIdFromInput(input) {
  const value = String(input || '').trim();
  if (ID.test(value)) return value;
  try {
    const url = new URL(value);
    const direct = url.searchParams.get('video_series_id') || url.searchParams.get('series_id');
    if (ID.test(direct || '')) return direct;
    const player = url.pathname.match(/^\/player\/([1-9]\d{0,29})(?:\/|$)/);
    if (player) return player[1];
  } catch { }
  return '';
}