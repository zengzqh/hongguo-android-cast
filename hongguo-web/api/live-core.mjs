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

// Built-in live (IPTV) sources, the same list the app ships in IptvDefaults: 4 public M3U playlists and
// 55 province/ISP unicast playlists from this project's iptv/isp folder. Users pick them; none are added by hand.
export const LIVE_PUBLIC = Object.freeze([
  { id: "vbskycn", name: "vbskycn IPTV4", url: "https://raw.githubusercontent.com/vbskycn/iptv/master/tv/iptv4.m3u" },
  { id: "guovin", name: "Guovin IPTV-API", url: "https://raw.githubusercontent.com/Guovin/iptv-api/gd/output/result.m3u" },
  { id: "meroser", name: "Meroser IPTV", url: "https://raw.githubusercontent.com/Meroser/IPTV/main/IPTV-demo.m3u" },
  { id: "fanmingming", name: "Fanmingming Live", url: "https://raw.githubusercontent.com/fanmingming/live/main/tv/m3u/ipv6.m3u" },
]);

export const LIVE_PROVINCES = Object.freeze([
  { province: "北京", isp: "telecom", name: "北京电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/beijing-telecom.m3u" },
  { province: "北京", isp: "unicom", name: "北京联通单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/beijing-unicom.m3u" },
  { province: "北京", isp: "mobile", name: "北京移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/beijing-mobile.m3u" },
  { province: "上海", isp: "unicom", name: "上海联通单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/shanghai-unicom.m3u" },
  { province: "上海", isp: "mobile", name: "上海移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/shanghai-mobile.m3u" },
  { province: "重庆", isp: "telecom", name: "重庆电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/chongqing-telecom.m3u" },
  { province: "重庆", isp: "broadcast", name: "重庆广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/chongqing-broadcast.m3u" },
  { province: "河北", isp: "mobile", name: "河北移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/hebei-mobile.m3u" },
  { province: "山西", isp: "mobile", name: "山西移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/shanxi-mobile.m3u" },
  { province: "内蒙古", isp: "mobile", name: "内蒙古移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/neimenggu-mobile.m3u" },
  { province: "辽宁", isp: "mobile", name: "辽宁移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/liaoning-mobile.m3u" },
  { province: "辽宁", isp: "broadcast", name: "辽宁广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/liaoning-broadcast.m3u" },
  { province: "吉林", isp: "mobile", name: "吉林移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/jilin-mobile.m3u" },
  { province: "黑龙江", isp: "mobile", name: "黑龙江移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/heilongjiang-mobile.m3u" },
  { province: "江苏", isp: "telecom", name: "江苏电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/jiangsu-telecom.m3u" },
  { province: "江苏", isp: "unicom", name: "江苏联通单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/jiangsu-unicom.m3u" },
  { province: "江苏", isp: "mobile", name: "江苏移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/jiangsu-mobile.m3u" },
  { province: "浙江", isp: "unicom", name: "浙江联通单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/zhejiang-unicom.m3u" },
  { province: "浙江", isp: "mobile", name: "浙江移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/zhejiang-mobile.m3u" },
  { province: "浙江", isp: "broadcast", name: "浙江广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/zhejiang-broadcast.m3u" },
  { province: "安徽", isp: "telecom", name: "安徽电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/anhui-telecom.m3u" },
  { province: "安徽", isp: "mobile", name: "安徽移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/anhui-mobile.m3u" },
  { province: "安徽", isp: "broadcast", name: "安徽广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/anhui-broadcast.m3u" },
  { province: "福建", isp: "telecom", name: "福建电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/fujian-telecom.m3u" },
  { province: "福建", isp: "mobile", name: "福建移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/fujian-mobile.m3u" },
  { province: "福建", isp: "broadcast", name: "福建广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/fujian-broadcast.m3u" },
  { province: "江西", isp: "telecom", name: "江西电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/jiangxi-telecom.m3u" },
  { province: "江西", isp: "mobile", name: "江西移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/jiangxi-mobile.m3u" },
  { province: "江西", isp: "broadcast", name: "江西广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/jiangxi-broadcast.m3u" },
  { province: "山东", isp: "telecom", name: "山东电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/shandong-telecom.m3u" },
  { province: "山东", isp: "unicom", name: "山东联通单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/shandong-unicom.m3u" },
  { province: "山东", isp: "mobile", name: "山东移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/shandong-mobile.m3u" },
  { province: "河南", isp: "telecom", name: "河南电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/henan-telecom.m3u" },
  { province: "河南", isp: "mobile", name: "河南移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/henan-mobile.m3u" },
  { province: "湖北", isp: "mobile", name: "湖北移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/hubei-mobile.m3u" },
  { province: "湖南", isp: "mobile", name: "湖南移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/hunan-mobile.m3u" },
  { province: "湖南", isp: "broadcast", name: "湖南广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/hunan-broadcast.m3u" },
  { province: "广东", isp: "unicom", name: "广东联通单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/guangdong-unicom.m3u" },
  { province: "广东", isp: "mobile", name: "广东移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/guangdong-mobile.m3u" },
  { province: "广东", isp: "broadcast", name: "广东广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/guangdong-broadcast.m3u" },
  { province: "广西", isp: "mobile", name: "广西移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/guangxi-mobile.m3u" },
  { province: "四川", isp: "telecom", name: "四川电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/sichuan-telecom.m3u" },
  { province: "四川", isp: "unicom", name: "四川联通单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/sichuan-unicom.m3u" },
  { province: "四川", isp: "mobile", name: "四川移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/sichuan-mobile.m3u" },
  { province: "贵州", isp: "telecom", name: "贵州电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/guizhou-telecom.m3u" },
  { province: "贵州", isp: "mobile", name: "贵州移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/guizhou-mobile.m3u" },
  { province: "云南", isp: "mobile", name: "云南移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/yunnan-mobile.m3u" },
  { province: "西藏", isp: "mobile", name: "西藏移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/xizang-mobile.m3u" },
  { province: "陕西", isp: "mobile", name: "陕西移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/shaanxi-mobile.m3u" },
  { province: "陕西", isp: "broadcast", name: "陕西广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/shaanxi-broadcast.m3u" },
  { province: "甘肃", isp: "mobile", name: "甘肃移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/gansu-mobile.m3u" },
  { province: "青海", isp: "mobile", name: "青海移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/qinghai-mobile.m3u" },
  { province: "宁夏", isp: "broadcast", name: "宁夏广电单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/ningxia-broadcast.m3u" },
  { province: "新疆", isp: "telecom", name: "新疆电信单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/xinjiang-telecom.m3u" },
  { province: "新疆", isp: "mobile", name: "新疆移动单播", url: "https://raw.githubusercontent.com/skydeadpeng/hongguo-android-cast/main/iptv/isp/xinjiang-mobile.m3u" },
]);

// Built-in TVBox configurations (the app's TvBoxPresets). Sites marked needsJar need a JS/Jar runtime,
// so only their JSON-API (type 1) sites can be used on the web.
export const TVBOX_PRESETS = Object.freeze([
  { id: "fantaiying", name: "饭太硬", url: "http://www.饭太硬.net/tv", tag: "网盘4K · 需Jar", needsJar: true, isMulti: false },
  { id: "xiaosa", name: "潇洒", url: "https://qist.wyfc.qzz.io/xiaosa/api.json", tag: "网盘4K · HTTPS", needsJar: true, isMulti: false },
  { id: "moyuer", name: "摸鱼儿", url: "http://我不是.摸鱼儿.top", tag: "网盘4K · 需Jar", needsJar: true, isMulti: false },
  { id: "nanfeng", name: "南风 XC", url: "https://raw.githubusercontent.com/yoursmile66/TVBox/main/XC.json", tag: "综合仓 · 含直播", needsJar: true, isMulti: false },
  { id: "tvboxorg_multi", name: "TVboxorg 多仓", url: "https://raw.githubusercontent.com/TVboxorg/TVbox/main/dist/tvbox.json", tag: "多仓 · 21线", needsJar: false, isMulti: true },
  { id: "noimank_multi", name: "noimank 多仓", url: "https://raw.githubusercontent.com/noimank/tvbox/main/tvboxmuti.json", tag: "多仓 · 15线", needsJar: false, isMulti: true },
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
// Cover art may be relative to the API host (some maccms sites return "/upload/..."), so resolve it first.
export function coverUrl(value, base = '') {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try { return publicUrl(base ? new URL(raw, base).href : raw); } catch { return ''; }
}

export function parseCmsList(value, base = '') {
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
      cover: coverUrl(row.vod_pic, base),
      remarks: String(row.vod_remarks || ''),
      category: String(row.type_name || ''),
      year: String(row.vod_year || ''),
      area: String(row.vod_area || ''),
      actor: String(row.vod_actor || '').slice(0, 120),
    })).filter(row => row.id && row.title),
  };
}

const DIRECT_MEDIA = /\.(?:m3u8|mp4|flv|m3u)(?:$|[?#])/i;

// TVBox play entries may carry "@Referer=..." / "@User-Agent=..." suffixes. Only a public Referer is kept.
export function splitPlayEntry(raw) {
  const text = String(raw || '').trim();
  const suffix = /@(?:referer|user-agent|headers)=/i.exec(text);
  const clean = suffix ? text.slice(0, suffix.index) : text;
  const referer = /@referer=([^@\s]+)/i.exec(text);
  return { url: clean.trim(), referer: referer ? publicUrl(referer[1]) : '' };
}

// vod_play_from "a$$$b" pairs with vod_play_url "第1集$u1#第2集$u2$$$第1集$u3".
// Like the Android app, lines that carry direct media (.m3u8/.mp4) come before HTML share-page lines.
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
      const entry = splitPlayEntry(split < 0 ? part : part.slice(split + 1));
      const url = publicUrl(entry.url);
      if (url) episodes.push({ name: name || `第${episodes.length + 1}集`, url, referer: entry.referer });
    }
    if (episodes.length) sources.push({ name: String(froms[index] || `线路${sources.length + 1}`).trim(), episodes: episodes.slice(0, 500) });
  });
  const direct = sources.filter(line => line.episodes.some(episode => DIRECT_MEDIA.test(episode.url)));
  const rest = sources.filter(line => !direct.includes(line));
  return [...direct, ...rest];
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
