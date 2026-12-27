import test from 'node:test';
import assert from 'node:assert/strict';
import { extractRouterData, parseCatalog, parseRanking, parseSearchPayload, parseSearchHtml, parseDetail, parsePlayback, parseGuest, publicHttpsUrl, mediaAllowed, imageAllowed, seriesIdFromInput } from '../api/official.mjs';

const router = loaders => `<html><script>window._ROUTER_DATA = ${JSON.stringify({ loaderData: loaders })};</script></html>`;
const series = { series_id: '1234567890', series_name: '测试短剧', series_cover: 'https://p3-novel.byteimg.com/novel-pic/abcdefghijk~tplv-shrink:640:0.heic', series_intro: '一段简介', episode_cnt: 2, tags: ['都市', '甜宠'], vid_list: ['1111111111', '2222222222'], accessible_episode_cnt: 2 };
const page = (overrides = {}, loader = 'player_(series_id)/(vid)/page') => router({ [loader]: { series_id: '1234567890', vid: '1111111111', seriesDetail: series, publicVideoSeo: { available: true, seriesId: '1234567890', itemId: '1111111111' }, ...overrides } });
const video = (url = 'https://hongguoduanju.com/video/public/1111111111/file.mp4', player = 'https://hongguoduanju.com/player/1234567890/1111111111') => `<script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'VideoObject', contentUrl: url, url: player, '@id': player }] })}</script>`;

test('router data handles escaped quotes and balanced braces without executing scripts', () => {
  const value = extractRouterData(router({ x: { title: '带 {括号} 和 "引号"', text: 'x\\y' } }));
  assert.equal(value.loaderData.x.title, '带 {括号} 和 "引号"');
  assert.equal(value.loaderData.x.text, 'x\\y');
  assert.throws(() => extractRouterData('<script>alert(1)</script>'), /未返回/);
});

test('catalog parses real fields, deduplicates, and exposes selectors', () => {
  const html = router({ category: { categoryRoute: { contentType: 'real-drama' }, recommendList: [series, series], pagination: { pageNum: 2, totalPages: 3, total: 20 }, selectorList: [{ items: [{ selector_item_id: 'sweet', show_name: '甜宠' }] }] } });
  const value = parseCatalog(html, { category: 'real-drama', page: 2 });
  assert.equal(value.items.length, 1);
  assert.equal(value.items[0].title, '测试短剧');
  assert.equal(value.items[0].coverUrl, 'https://p3-novel.byteimg.com/novel-pic/abcdefghijk~tplv-shrink:640:0.webp');
  assert.deepEqual(value.genres, [{ slug: 'sweet', label: '甜宠' }]);
  assert.equal(value.totalPages, 3);
});

test('rank parses streamed encoded JSON and semantic HTML', () => {
  const args = ['rank_hot-drama/page', [{ key: 'content', routerDataFnName: 'p', routerDataFnArgs: [JSON.stringify({ rankList: [{ seriesId: '1234567890', title: '榜单剧', rank: 1, heatText: '12万热度' }] })] }]];
  const encoded = JSON.stringify(args).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const streamed = `<script data-fn-name="mergeLoaderData" data-fn-args="${encoded}"></script>`;
  assert.equal(parseRanking(streamed).items[0].rank, 1);
  const semantic = '<article><h2 id="rank-title-1234567890">榜单 &amp; 剧</h2><a href="/detail?series_id=1234567890">看</a><span>2</span><img src="https://p3-novel.byteimg.com/a.jpg"><p>8万热度</p></article>';
  assert.equal(parseRanking(semantic).items[0].title, '榜单 & 剧');
});

test('search parses nested video data and HTML fallback', () => {
  const payload = { searchList: [{ video_data: { series_id: '1234567890', series_title: '搜索剧', category_list: [{ name: '甜宠' }] } }], totalCount: 1 };
  assert.equal(parseSearchPayload(payload).items[0].title, '搜索剧');
  assert.equal(parseSearchHtml(router({ 'search_(keyword)/page': payload })).items[0].seriesId, '1234567890');
  assert.deepEqual(parseSearchPayload({ searchList: [] }).items, []);
});

test('detail preserves numeric and token episode order and preview state', () => {
  const value = parseDetail(router({ detail_page: { seriesDetail: series } }), '1234567890');
  assert.equal(value.episodes.length, 2);
  assert.equal(value.complete, true);
  const token = 'v1_abcdEF12_99';
  const preview = parseDetail(router({ detail_page: { seriesDetail: { ...series, vid_list: [token], episode_cnt: 100, accessible_episode_cnt: 1 } } }), '1234567890');
  assert.equal(preview.episodes[0].vid, token);
  assert.equal(preview.previewOnly, true);
  assert.equal(preview.complete, false);
  assert.throws(() => parseDetail(router({ detail_page: { seriesDetail: { ...series, series_id: '9999999999' } } }), '1234567890'), /不一致/);
});

test('playback checks episode identity and does not borrow a different episode URL', () => {
  assert.equal(parsePlayback(page() + video(), '1234567890', '1111111111').url, 'https://hongguoduanju.com/video/public/1111111111/file.mp4');
  assert.throws(() => parsePlayback(page() + video('https://hongguoduanju.com/video/public/2222222222/file.mp4'), '1234567890', '1111111111'), /暂无/);
  assert.throws(() => parsePlayback(page() + video(undefined, 'https://hongguoduanju.com/player/9999999999/1111111111'), '1234567890', '1111111111'), /暂无/);
  assert.throws(() => parsePlayback(page({ req: { pcLoginRequired: true } }) + video(), '1234567890', '1111111111'), /登录/);
});

test('guest route requires explicit flags and a full public result', () => {
  const guestPage = page({ protectedPlayback: true, req: { pcLoginRequired: false, pcAuthenticatedPlayback: false, encryptedBrowserAllowed: true }, publicVideoSeo: { available: true, seriesId: '1234567890', itemId: '1111111111', durationSeconds: 90, width: 640, height: 360 } });
  const guest = parsePlayback(guestPage, '1234567890', '1111111111');
  assert.equal(guest.guest, true);
  const payload = { base_resp: { StatusCode: 0 }, item_id: '1111111111', series_id: '1234567890', is_trial_video: false, encrypt: false, url_expire: Math.floor(Date.now() / 1000) + 300, main_url: 'https://v.qznovelvod.com/video.mp4?token=a%2Fb&Range=0-1' };
  const value = parseGuest(payload, '1234567890', '1111111111', guest);
  assert.equal(value.url, 'https://v.qznovelvod.com/video.mp4?token=a%2Fb');
  assert.throws(() => parseGuest({ ...payload, is_trial_video: true }, '1234567890', '1111111111', guest), /完整/);
  assert.throws(() => parseGuest({ ...payload, main_url: 'https://example.org/video.mp4' }, '1234567890', '1111111111', guest), /不受支持/);
});

test('URL and share guards reject credentials, private addresses and arbitrary hosts', () => {
  assert.equal(publicHttpsUrl('https://127.0.0.1/a'), '');
  assert.equal(publicHttpsUrl('https://user:pass@example.com/a'), '');
  assert.equal(publicHttpsUrl('https://example.com:8080/a'), '');
  assert.equal(publicHttpsUrl('https://0x7f000001/a'), '');
  assert.equal(mediaAllowed('https://evil.qznovelvod.com.evil.org/a'), false);
  assert.equal(mediaAllowed('https://v.qznovelvod.com/a'), true);
  assert.equal(imageAllowed('https://p3-novel.byteimg.com/a.webp'), true);
  assert.equal(seriesIdFromInput('https://hongguoduanju.com/detail?series_id=1234567890'), '1234567890');
  assert.equal(seriesIdFromInput('https://evil.com/?series_id=1234567890'), '');
  assert.equal(seriesIdFromInput('1234567890'), '1234567890');
});
