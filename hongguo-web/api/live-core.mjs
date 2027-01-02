// Pure parsers shared by the server (api/live.mjs) and the browser pages. No I/O here.

export const MAX_CHANNELS = 5000;
export const MAX_PLAYLIST = 4 * 1024 * 1024;
export const MAX_CONFIG = 2 * 1024 * 1024;

// Built-in film sources: the "精选直连仓" pack shipped in the app (TvBoxPresets.builtinMacCmsJson),
// 20 Apple CMS (maccms) JSON sites. Same ids, names and API URLs as the app.
export const CMS_PRESETS = Object.freeze([
  { id: "hnzy", name: "红牛资源", api: "https://www.hongniuzy2.com/api.php/provide/vod/" },
  { id: "modu", name: "魔都资源", api: "https://www.mdzyapi.com/api.php/provide/vod/" },
  { id: "zy360", name: "360资源", api: "https://360zy.com/api.php/provide/vod/" },
  { id: "ryzy", name: "如意资源", api: "https://cj.rycjapi.com/api.php/provide/vod/" },
  { id: "jyzy", name: "金鹰资源", api: "https://jyzyapi.com/provide/vod/" },
  { id: "yhzy", name: "樱花资源", api: "https://m3u8.apiyhzy.com/api.php/provide/vod/" },
  { id: "ikun", name: "爱坤资源", api: "https://ikunzyapi.com/api.php/provide/vod/" },
  { id: "ffzy", name: "非凡资源", api: "https://cj.ffzyapi.com/api.php/provide/vod/" },
  { id: "lzzy", name: "量子资源", api: "https://cj.lziapi.com/api.php/provide/vod/" },
  { id: "bfzy", name: "暴风资源", api: "https://bfzyapi.com/api.php/provide/vod/" },
  { id: "jszy", name: "极速资源", api: "https://jszyapi.com/api.php/provide/vod/" },
  { id: "snzy", name: "索尼资源", api: "https://suoniapi.com/api.php/provide/vod/" },
  { id: "wjzy", name: "无尽资源", api: "https://api.wujinapi.me/api.php/provide/vod/" },
  { id: "zdzy", name: "最大资源", api: "https://api.zuidapi.com/api.php/provide/vod/" },
  { id: "gszy", name: "光速资源", api: "https://api.guangsuapi.com/api.php/provide/vod/" },
  { id: "sdzy", name: "闪电资源", api: "https://sdzyapi.com/api.php/provide/vod/" },
  { id: "hhzy", name: "豪华资源", api: "https://hhzyapi.com/api.php/provide/vod/" },
  { id: "sbzy", name: "速播资源", api: "https://subocaiji.com/api.php/provide/vod/" },
  { id: "mtzy", name: "茅台资源", api: "https://caiji.maotaizy.cc/api.php/provide/vod/" },
  { id: "dytt", name: "电影天堂", api: "https://caiji.dyttzyapi.com/api.php/provide/vod/" },
]);

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

// Only public http(s) URLs with a dotted host name. IP literals in private, loopback, link-local or
// reserved ranges and all IPv6 literals are refused so the proxy cannot reach the local network.
export function publicUrl(value, max = 4096) {
  if (typeof value !== 'string' || !value || value.length > max || /[\s\\]/.test(value)) return '';
  let url;
  try { url = new URL(value); } catch { return ''; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host.startsWith('[') || !host.includes('.')) return '';
  if (/(^|\.)(localhost|local|internal|lan|home|test|invalid|example|onion)$/.test(host)) return '';
  const labels = host.split('.');
  if (labels.some(label => !/^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(label))) return '';
  if (/^(?:\d+|0x[\da-f]+)$/.test(labels.at(-1))) {
    const match = IPV4.exec(host);
    if (!match) return '';
    const [a, b] = match.slice(1).map(Number);
    if (match.slice(1).some(part => Number(part) > 255)) return '';
    if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19))) return '';
  }
  url.hash = '';
  return url.href;
}

// #EXTINF:-1 tvg-id="x" tvg-logo="y" group-title="z",Name  followed by the stream URL.
export function parseM3u(text, limit = MAX_CHANNELS) {
  const channels = [];
  let pending = null;
  let truncated = false;
  for (const raw of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF')) {
      const comma = line.indexOf(',');
      const attrs = line.slice(0, comma < 0 ? line.length : comma);
      const attr = name => {
        const match = new RegExp(`${name}="([^"]*)"`, 'i').exec(attrs);
        return match ? match[1].trim() : '';
      };
      pending = {
        name: (comma < 0 ? '' : line.slice(comma + 1)).trim() || attr('tvg-name') || '未命名频道',
        group: attr('group-title') || '未分组',
        logo: publicUrl(attr('tvg-logo')) || '',
      };
    } else if (line.startsWith('#EXTGRP:') && pending) {
      pending.group = line.slice(8).trim() || pending.group;
    } else if (!line.startsWith('#')) {
      const url = publicUrl(line);
      if (url) {
        if (channels.length >= limit) { truncated = true; break; }
        channels.push({ name: pending?.name || '未命名频道', group: pending?.group || '未分组', logo: pending?.logo || '', url });
      }
      pending = null;
    }
  }
  return { channels, truncated };
}

// Rewrites an HLS playlist so every segment, key, map and variant URI goes back through the proxy.
// `base` is the final (post-redirect) playlist URL; `proxy` builds the local proxy path for a URL.
export function rewritePlaylist(text, base, proxy) {
  const resolve = value => {
    try { return publicUrl(new URL(value, base).href); } catch { return ''; }
  };
  return String(text || '').split(/\r?\n/).map(line => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    if (trimmed.startsWith('#')) {
      return line.replace(/URI="([^"]+)"/g, (match, uri) => {
        const target = resolve(uri);
        return target ? `URI="${proxy(target)}"` : 'URI=""';
      });
    }
    const target = resolve(trimmed);
    return target ? proxy(target) : '#EXT-X-PROGRAM-DATE-TIME:refused';
  }).join('\n');
}

const decode = value => {
  try { return decodeURIComponent(String(value || '')); } catch { return String(value || ''); }
};

// Apple CMS list/detail payloads (ac=list, ac=detail). Returns normalized items.
export function parseCmsList(value) {
  if (!value || typeof value !== 'object') return null;
  const rows = Array.isArray(value.list) ? value.list : [];
  return {
    page: Number(value.page) || 1,
    pageCount: Number(value.pagecount) || 0,
    total: Number(value.total) || rows.length,
    categories: (Array.isArray(value.class) ? value.class : []).slice(0, 80).map(row => ({ id: String(row.type_id ?? ''), name: String(row.type_name || '') })).filter(row => row.id && row.name),
    items: rows.slice(0, 200).map(row => ({
      id: String(row.vod_id ?? ''),
      title: String(row.vod_name || '').trim(),
      cover: publicUrl(String(row.vod_pic || '')),
      remarks: String(row.vod_remarks || ''),
      category: String(row.type_name || ''),
      year: String(row.vod_year || ''),
      area: String(row.vod_area || ''),
      actor: String(row.vod_actor || '').slice(0, 120),
    })).filter(row => row.id && row.title),
  };
}

// vod_play_from "a$$$b" pairs with vod_play_url "第1集$u1#第2集$u2$$$第1集$u3".
export function parseCmsEpisodes(row) {
  if (!row || typeof row !== 'object') return [];
  const froms = String(row.vod_play_from || '').split('$$$');
  const groups = String(row.vod_play_url || '').split('$$$');
  const sources = [];
  groups.forEach((group, index) => {
    const episodes = [];
    for (const part of group.split('#')) {
      const split = part.indexOf('$');
      const name = split < 0 ? '' : decode(part.slice(0, split)).trim();
      const url = publicUrl(split < 0 ? part.trim() : part.slice(split + 1).trim());
      if (url) episodes.push({ name: name || `第${episodes.length + 1}集`, url });
    }
    if (episodes.length) sources.push({ name: String(froms[index] || `线路${sources.length + 1}`).trim(), episodes: episodes.slice(0, 500) });
  });
  return sources;
}

// TVBox configuration (JSON). Only JSON-API sites (type 1) are playable here; XML (type 0),
// JS/JAR spiders (type 3+) need native runtimes and are reported as unsupported.
export function parseTvBoxConfig(text) {
  let config;
  try { config = JSON.parse(String(text || '').replace(/^\uFEFF/, '')); } catch { return null; }
  if (!config || typeof config !== 'object' || !Array.isArray(config.sites)) return null;
  const sites = config.sites.slice(0, 400).map(site => {
    const type = Number(site?.type);
    const api = publicUrl(String(site?.api || ''));
    const supported = type === 1 && Boolean(api);
    return {
      key: String(site?.key || ''),
      name: String(site?.name || site?.key || '未命名站点'),
      type: Number.isFinite(type) ? type : -1,
      api,
      supported,
      reason: supported ? '' : type === 1 ? '接口地址不可用' : type === 0 ? 'XML 接口暂不支持' : '需要 JS/Jar 爬虫，网页端暂不支持',
    };
  }).filter(site => site.key);
  return { sites, spiderCount: config.sites.length - sites.length, total: config.sites.length };
}
