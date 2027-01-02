import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { handleApi as rawHandleApi } from '../api/handler.mjs';
import { fixtureSession, TEST_PASSWORD, ORIGIN } from './fixtures.mjs';
import { LIVE_PROVINCES, LIVE_PUBLIC, TVBOX_PRESETS, parseCmsEpisodes, parseCmsList, parseM3u, parseTvBoxConfig, publicUrl, rewritePlaylist } from '../api/live-core.mjs';

let cookie = '';
const handleApi = (request, options = {}) => rawHandleApi(request, { env: { SITE_PASSWORD: TEST_PASSWORD }, ...options });
const get = (path, headers = {}) => new Request(`${ORIGIN}${path}`, { headers: { Cookie: cookie, ...headers } });
before(async () => { cookie = (await fixtureSession()).cookie; });

test('publicUrl accepts public http(s) and refuses private, local and credentialed targets', () => {
  assert.equal(publicUrl('https://example.com/a.m3u8'), 'https://example.com/a.m3u8');
  for (const value of [
    'http://127.0.0.1/x', 'http://10.1.2.3/x', 'http://192.168.1.1/x', 'http://172.16.0.9/x', 'http://169.254.169.254/latest',
    'http://100.64.0.1/x', 'http://[::1]/x', 'http://localhost/x', 'http://router.lan/x', 'http://2130706433/x', 'http://0x7f.1/x',
    'file:///etc/passwd', 'ftp://example.com/x', 'https://user:pw@example.com/x', 'http://nodot/x', 'http://1.2.3.999/x',
  ]) assert.equal(publicUrl(value), '', value);
});

test('M3U parsing keeps name, group, logo and drops non-http channels', () => {
  const text = '\uFEFF#EXTM3U\n#EXTINF:-1 tvg-logo="https://img.example.com/a.png" group-title="央视",CCTV-1\nhttps://live.example.com/cctv1.m3u8\n#EXTINF:-1 group-title="卫视",无效\nrtsp://10.0.0.1/x\n#EXTINF:-1,无分组\n#EXTGRP:地方\nhttps://live.example.com/local.ts\n';
  const { channels } = parseM3u(text);
  assert.deepEqual(channels.map(row => [row.name, row.group, row.url]), [
    ['CCTV-1', '央视', 'https://live.example.com/cctv1.m3u8'],
    ['无分组', '地方', 'https://live.example.com/local.ts'],
  ]);
  assert.equal(channels[0].logo, 'https://img.example.com/a.png');
});

test('HLS playlists are rewritten so segments, keys and variants go through the proxy', () => {
  const text = '#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin"\n#EXTINF:4,\nseg/1.ts\nhttps://cdn.example.com/2.ts\n#EXT-X-STREAM-INF:BANDWIDTH=1\nhttp://127.0.0.1/private.m3u8\n';
  const out = rewritePlaylist(text, 'https://video.example.com/path/index.m3u8', target => `/proxy?u=${encodeURIComponent(target)}`);
  assert.match(out, /URI="\/proxy\?u=https%3A%2F%2Fvideo\.example\.com%2Fpath%2Fkey\.bin"/);
  assert.match(out, /\/proxy\?u=https%3A%2F%2Fvideo\.example\.com%2Fpath%2Fseg%2F1\.ts/);
  assert.match(out, /\/proxy\?u=https%3A%2F%2Fcdn\.example\.com%2F2\.ts/);
  assert.doesNotMatch(out, /127\.0\.0\.1/);
});

test('CMS list and detail payloads are normalized, play groups split into episodes', () => {
  const list = parseCmsList({ page: '2', pagecount: 9, total: 90, class: [{ type_id: 1, type_name: '短剧' }], list: [{ vod_id: 7, vod_name: '测试剧', vod_pic: 'https://img.example.com/p.jpg', vod_remarks: '全10集', type_name: '短剧' }, { vod_name: '无编号' }] });
  assert.equal(list.page, 2); assert.equal(list.items.length, 1); assert.equal(list.items[0].id, '7'); assert.equal(list.categories[0].name, '短剧');
  const sources = parseCmsEpisodes({ vod_play_from: 'ffm3u8$$$lzm3u8', vod_play_url: '第1集$https://v.example.com/1.m3u8#第2集$https://v.example.com/2.m3u8$$$HD$https://v.example.com/h.m3u8' });
  assert.deepEqual(sources.map(row => [row.name, row.episodes.length]), [['ffm3u8', 2], ['lzm3u8', 1]]);
  assert.equal(sources[1].episodes[0].url, 'https://v.example.com/h.m3u8');
});

test('TVBox config: only JSON-API type 1 sites are marked playable', () => {
  const parsed = parseTvBoxConfig(JSON.stringify({ sites: [
    { key: 'a', name: '甲', type: 1, api: 'https://api.example.com/provide/vod' },
    { key: 'b', name: '乙', type: 0, api: 'https://xml.example.com/api.php' },
    { key: 'c', name: '丙', type: 3, api: 'csp_Spider' },
    { key: 'd', name: '丁', type: 1, api: 'http://127.0.0.1/api' },
  ] }));
  assert.equal(parsed.sites.filter(site => site.supported).length, 1);
  assert.match(parsed.sites[1].reason, /XML/);
  assert.match(parsed.sites[2].reason, /JS\/Jar/);
  assert.equal(parseTvBoxConfig('not json'), null);
});

test('live routes require the site session', async () => {
  const response = await handleApi(new Request(`${ORIGIN}/api/live/m3u?url=${encodeURIComponent('https://example.com/a.m3u')}`));
  assert.notEqual(response.status, 200);
});

test('live routes refuse private upstreams before any request is made', async () => {
  let calls = 0;
  const fetch = async () => { calls++; return new Response('x'); };
  const response = await handleApi(get(`/api/live/stream?url=${encodeURIComponent('http://192.168.0.1/admin')}`), { fetch });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, 'URL_REFUSED');
  assert.equal(calls, 0);
});

test('redirects into the local network are refused', async () => {
  const fetch = async () => new Response(null, { status: 302, headers: { location: 'http://10.0.0.5/secret' } });
  const response = await handleApi(get(`/api/live/stream?url=${encodeURIComponent('https://media.example.com/a.mp4')}`), { fetch });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).code, 'UPSTREAM_REDIRECT_REFUSED');
});

test('M3U route returns channels and stream route rewrites a playlist through the proxy', async () => {
  const fetch = async url => {
    if (url === 'https://live.example.com/list.m3u') return new Response('#EXTM3U\n#EXTINF:-1,频道A\nhttps://live.example.com/a.m3u8\n', { headers: { 'content-type': 'audio/x-mpegurl' } });
    if (url === 'https://live.example.com/a.m3u8') return new Response('#EXTM3U\n#EXTINF:4,\nseg.ts\n', { headers: { 'content-type': 'application/vnd.apple.mpegurl' } });
    return new Response('no', { status: 404 });
  };
  const m3u = await handleApi(get(`/api/live/m3u?url=${encodeURIComponent('https://live.example.com/list.m3u')}`), { fetch });
  assert.equal(m3u.status, 200);
  assert.equal((await m3u.json()).channels[0].name, '频道A');
  const stream = await handleApi(get(`/api/live/stream?url=${encodeURIComponent('https://live.example.com/a.m3u8')}`), { fetch });
  const body = await stream.text();
  assert.match(body, /\/api\/live\/stream\?url=https%3A%2F%2Flive\.example\.com%2Fseg\.ts/);
});

test('CMS detail route proxies the upstream JSON and returns episodes', async () => {
  const fetch = async url => {
    assert.match(url, /ac=detail/); assert.match(url, /ids=55/);
    return new Response(JSON.stringify({ list: [{ vod_id: 55, vod_name: '样片', vod_play_from: 'src', vod_play_url: '第1集$https://v.example.com/1.m3u8' }] }), { headers: { 'content-type': 'application/json' } });
  };
  const response = await handleApi(get(`/api/cms/detail?api=${encodeURIComponent('https://cms.example.com/api.php/provide/vod/')}&id=55`), { fetch });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.title, '样片'); assert.equal(data.sources[0].episodes[0].url, 'https://v.example.com/1.m3u8');
});

test('CMS play lines: direct media lines come before HTML share pages, TVBox @Referer is kept', () => {
  const sources = parseCmsEpisodes({ vod_play_from: 'feifan$$$ffm3u8', vod_play_url: '第1集$https://share.example.com/p1.html#第2集$https://share.example.com/p2.html$$$第1集$https://cdn.example.com/1/index.m3u8@Referer=https://site.example.com/' });
  assert.deepEqual(sources.map(row => row.name), ['ffm3u8', 'feifan']);
  assert.equal(sources[0].episodes[0].url, 'https://cdn.example.com/1/index.m3u8');
  assert.equal(sources[0].episodes[0].referer, 'https://site.example.com/');
  assert.equal(sources[1].episodes[0].referer, '');
});

test('stream route forwards a public Referer and refuses a private one', async () => {
  const seen = [];
  const fetch = async (url, init) => { seen.push(init.headers); return new Response('#EXTM3U\n#EXTINF:4,\nseg.ts\n', { headers: { 'content-type': 'application/vnd.apple.mpegurl' } }); };
  const target = encodeURIComponent('https://cdn.example.com/1/index.m3u8');
  const withRef = await handleApi(get(`/api/live/stream?url=${target}&ref=${encodeURIComponent('https://site.example.com/')}`), { fetch });
  assert.match(await withRef.text(), /ref=https%3A%2F%2Fsite\.example\.com%2F/, 'segments keep the referer');
  assert.equal(seen[0].Referer, 'https://site.example.com/');
  await handleApi(get(`/api/live/stream?url=${target}&ref=${encodeURIComponent('http://192.168.1.9/')}`), { fetch });
  assert.equal(seen[1].Referer, undefined, 'private referer is not forwarded');
});

test('built-in live and TVBox lists match the app: 4 public playlists, 55 province/ISP playlists, 6 TVBox presets', () => {
  assert.equal(LIVE_PUBLIC.length, 4);
  assert.equal(LIVE_PROVINCES.length, 55);
  assert.equal(new Set(LIVE_PROVINCES.map(row => row.province)).size, 29);
  assert.ok(LIVE_PROVINCES.every(row => publicUrl(row.url)), 'every built-in playlist is a public URL');
  assert.equal(TVBOX_PRESETS.length, 6);
  assert.ok(TVBOX_PRESETS.every(row => publicUrl(row.url)), 'every built-in TVBox preset is a public URL');
});

test('CMS covers: relative art is resolved against the API host, unsafe art is dropped', () => {
  const list = parseCmsList({ list: [{ vod_id: 1, vod_name: '甲', vod_pic: '/upload/a.jpg' }, { vod_id: 2, vod_name: '乙', vod_pic: 'http://192.168.1.2/b.jpg' }] }, 'https://api.example.com/api.php/provide/vod/');
  assert.equal(list.items[0].cover, 'https://api.example.com/upload/a.jpg');
  assert.equal(list.items[1].cover, '');
});

test('CMS list without covers fills them from one batched detail request', async () => {
  const calls = [];
  const fetch = async url => {
    calls.push(url);
    if (url.includes('ac=detail')) return new Response(JSON.stringify({ list: [{ vod_id: 11, vod_pic: 'https://img.example.com/11.jpg' }] }), { headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ page: 1, pagecount: 1, list: [{ vod_id: 11, vod_name: '无图' }, { vod_id: 12, vod_name: '有图', vod_pic: 'https://img.example.com/12.jpg' }] }), { headers: { 'content-type': 'application/json' } });
  };
  const response = await handleApi(get(`/api/cms/list?api=${encodeURIComponent('https://cms.example.com/api.php/provide/vod/')}&pg=1`), { fetch });
  const body = await response.json();
  assert.equal(body.items[0].cover, 'https://img.example.com/11.jpg');
  assert.equal(body.items[1].cover, 'https://img.example.com/12.jpg');
  assert.equal(calls.filter(url => url.includes('ac=detail')).length, 1, 'one batched detail call');
});
