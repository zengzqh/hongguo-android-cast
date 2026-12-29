import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { handleApi as rawHandleApi } from '../api/handler.mjs';
import { fixtureSession, TEST_PASSWORD } from './fixtures.mjs';
import { saveIdentity } from '../api/playback-store.mjs';
import { APP_SEARCH_API } from '../api/app-search-signature.mjs';
import { packSearchCursor } from '../api/app-search.mjs';

let sessionCookie = '';
const handleApi = (request, options = {}) => rawHandleApi(request, { env: { SITE_PASSWORD: TEST_PASSWORD }, ...options });
const request = (path, options = {}) => new Request(`https://web.example${path}`, { ...options, headers: { Cookie: sessionCookie, ...options.headers } });
before(async () => { const fixture = await fixtureSession(); sessionCookie = fixture.cookie; });
const router = loaders => `<script>window._ROUTER_DATA = ${JSON.stringify({ loaderData: loaders })};</script>`;
const series = (id, vid) => ({ series_id: id, series_name: `测试${id}`, episode_cnt: 1, vid_list: [vid], accessible_episode_cnt: 1 });
const playback = (id, vid) => router({ 'player_(series_id)/(vid)/page': { series_id: id, vid, seriesDetail: series(id, vid), publicVideoSeo: { seriesId: id, itemId: vid, available: true } } }) + `<script type="application/ld+json">${JSON.stringify({ '@type': 'VideoObject', contentUrl: `https://hongguoduanju.com/video/public/${vid}/file.mp4`, url: `https://hongguoduanju.com/player/${id}/${vid}` })}</script>`;
const response = (body, headers = {}, status = 200) => new Response(body, { status, headers });

function fake(routes) {
  return async (url, options) => {
    const target = new URL(url);
    const key = `${target.hostname}${target.pathname}${target.search}`;
    const handler = routes[key];
    if (!handler) throw new Error(`Unexpected upstream: ${key}`);
    return typeof handler === 'function' ? handler(options) : handler;
  };
}

test('anonymous catalog, detail, playback, media, cover and configuration are gated', async () => {
  for (const path of ['/api/catalog', '/api/search?q=test', '/api/detail/1234567890', '/api/playback/1234567890/1111111111', '/api/media/1234567890/1111111111', '/api/cover?url=https://hongguoduanju.com/a.jpg', '/api/resolve?url=1234567890', '/api/playback/config', '/api/playback/identity']) {
    const response = await handleApi(new Request(`https://web.example${path}`), { fetch: () => { throw new Error('anonymous upstream request'); } });
    assert.equal(response.status, 401, path); assert.equal((await response.json()).code, 'UNAUTHORIZED'); assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('API returns catalog and search JSON, never an arbitrary proxy', async () => {
  const fetch = fake({
    'hongguoduanju.com/category/real-drama?page=41': response(router({ category: { categoryRoute: { contentType: 'real-drama' }, recommendList: [series('7777777777', '1111111111')] } })),
    'hongguoduanju.com/api/search/result?aid=8662&query=unique-test&page=1': response(JSON.stringify({ searchList: [{ video_data: { series_id: '8888888888', series_title: '唯一搜索' } }] })),
  });
  const catalog = await handleApi(request('/api/catalog?category=real-drama&page=41'), { fetch });
  assert.equal(catalog.status, 200);
  assert.equal((await catalog.json()).items[0].seriesId, '7777777777');
  const search = await handleApi(request('/api/search?q=unique-test'), { fetch });
  assert.equal((await search.json()).items[0].title, '唯一搜索');
  assert.equal((await handleApi(request('/api/cover?url=https://127.0.0.1/a'), { fetch })).status, 400);
  assert.equal((await handleApi(request('/api/catalog?category=../../etc'), { fetch })).status, 400);
  assert.equal((await handleApi(request('/api/missing'), { fetch })).status, 404);
  assert.equal((await handleApi(request('/api/search', { method: 'POST' }), { fetch })).status, 405);
});

test('web search prefers the App, carries its cursor across pages and keeps a valid empty result', async () => {
  const fixture = await fixtureSession();
  assert.equal(await saveIdentity(fixture.user.id, 0, { device_id: '7000000000000000001', iid: '7000000000000000002', cdid: '00000000-0000-4000-8000-000000000003' }), true);
  const get = path => request(path, { headers: { Cookie: fixture.cookie } });
  const calls = [];
  const fetch = async (url, options) => {
    const target = new URL(url); calls.push(target);
    if (target.hostname === 'hongguoduanju.com') return response(JSON.stringify({ searchList: [], totalCount: 0 }));
    assert.equal(target.origin + target.pathname, APP_SEARCH_API); assert.equal(options.redirect, 'manual'); assert.ok(options.headers['x-medusa']);
    const keyword = target.searchParams.get('query'), page = target.searchParams.get('offset') === '20' ? 2 : 1;
    if (keyword === '应用优先测试' && page === 2) { assert.equal(target.searchParams.get('search_id'), 'sid-web'); assert.equal(target.searchParams.get('passback'), 'pb-web'); }
    const data = keyword === '应用空结果测试' ? [] : [{ search_high_light: { title: { text: page === 1 ? '应用优先测试第一集' : '应用优先测试第二集' } }, video_data: [{ series_id: page === 1 ? '7694610112064801854' : '7694610112064801855', title: 'ignored' }] }];
    return response(JSON.stringify({ code: 0, data: { search_tabs: [{ tab_type: 11, data, has_more: page === 1 && keyword !== '应用空结果测试', search_id: 'sid-web', passback: 'pb-web', next_offset: 20 }] } }));
  };
  const first = await handleApi(get(`/api/search?q=${encodeURIComponent('应用优先测试')}`), { fetch });
  assert.equal(first.status, 200); const data = await first.json(); assert.equal(data.source, 'app'); assert.equal(data.items[0].seriesId, '7694610112064801854'); assert.ok(data.cursor);
  const second = await handleApi(get(`/api/search?${new URLSearchParams({ q: '应用优先测试', page: '2', cursor: data.cursor })}`), { fetch });
  assert.equal(second.status, 200); const next = await second.json(); assert.equal(next.items[0].seriesId, '7694610112064801855'); assert.equal(next.hasMore, false);
  const empty = await handleApi(get(`/api/search?q=${encodeURIComponent('应用空结果测试')}`), { fetch });
  assert.equal(empty.status, 200); assert.deepEqual((await empty.json()).items, []); assert.equal(calls.length, 4);
});

test('web App search resumes a cursor on a fresh instance without registering a different identity', async () => {
  const fixture = await fixtureSession(), identity = { device_id: '7000000000000000006', iid: '7000000000000000007', cdid: '00000000-0000-4000-8000-000000000008' };
  const raw = Buffer.from(JSON.stringify({ keyword: '跨实例搜索', page: 2, search_id: 'sid-fresh', passback: 'pb-fresh', next_offset: 20 })).toString('base64url');
  const cursor = await packSearchCursor(raw, '跨实例搜索', 2, identity, 0, TEST_PASSWORD, fixture.user.id);
  const fetch = async (url, options) => {
    const target = new URL(url); assert.equal(target.origin + target.pathname, APP_SEARCH_API, 'a fresh instance must not register a different identity');
    assert.equal(target.searchParams.get('device_id'), identity.device_id); assert.equal(target.searchParams.get('search_id'), 'sid-fresh'); assert.equal(target.searchParams.get('offset'), '20'); assert.ok(options.headers['x-medusa']);
    return response(JSON.stringify({ code: 0, search_tabs: [{ tab_type: 11, data: [], has_more: false }] }));
  };
  const result = await handleApi(request(`/api/search?${new URLSearchParams({ q: '跨实例搜索', page: '2', cursor })}`, { headers: { Cookie: fixture.cookie } }), { fetch });
  assert.equal(result.status, 200); assert.deepEqual((await result.json()).items, []);
});

test('web search checks the website when the App returns an empty first page', async () => {
  const fixture = await fixtureSession();
  await saveIdentity(fixture.user.id, 0, { device_id: '7000000000000000008', iid: '7000000000000000009', cdid: '00000000-0000-4000-8000-000000000010' });
  const calls = [];
  const fetch = async url => {
    const target = new URL(url); calls.push(target.pathname);
    if (target.origin + target.pathname === APP_SEARCH_API) return response(JSON.stringify({ code: 0, search_tabs: [{ tab_type: 11, data: [], has_more: false }] }));
    if (target.pathname === '/api/search/result') return response(JSON.stringify({ searchList: [], pageNum: 1 }));
    if (target.pathname === '/search/' + encodeURIComponent('总裁')) return response('<title>总裁搜索结果 - 红果短剧</title><article><h2>霍太太别想逃</h2><a href="/detail?series_id=7711648178499488792">霍太太别想逃</a></article>');
    throw new Error(`unexpected ${url}`);
  };
  const result = await handleApi(request('/api/search?q=%E6%80%BB%E8%A3%81', { headers: { Cookie: fixture.cookie } }), { fetch });
  assert.equal(result.status, 200); assert.deepEqual((await result.json()).items.map(item => item.seriesId), ['7711648178499488792']);
  assert.equal(calls.filter(path => path.startsWith('/search/')).length, 1);
});

test('web search falls back to the official API and HTML without returning recommendations', async () => {
  const fixture = await fixtureSession();
  await saveIdentity(fixture.user.id, 0, { device_id: '7000000000000000003', iid: '7000000000000000004', cdid: '00000000-0000-4000-8000-000000000005' });
  const get = path => request(path, { headers: { Cookie: fixture.cookie } });
  const calls = [];
  const fetch = async (url) => {
    const target = new URL(url); calls.push(target.origin + target.pathname);
    if (target.origin + target.pathname === APP_SEARCH_API) return response('unavailable', {}, 503);
    if (target.pathname === '/api/search/result') {
      if (target.searchParams.get('query') === '官网回退测试') return response(JSON.stringify({ code: 0, data: { searchList: [{ keyword: '7694610112064801856', name: '官网回退测试' }], totalCount: 1 } }));
      if (target.searchParams.get('query') === '总裁HTML') return response(JSON.stringify({ code: 0, unexpected: true }));
      return response(JSON.stringify({ searchList: [], pageNum: 1 }));
    }
    if (target.pathname === '/search/' + encodeURIComponent('总裁HTML')) return response('<h1>总裁HTML搜索结果</h1><section aria-label="搜索结果"><article><h2>总裁HTML的秘密</h2><a href="/detail?series_id=7694610112064801857">总裁HTML的秘密</a></article><article><a href="/detail?series_id=9999999999">无关推荐</a></article></section><h2>热门推荐</h2><article><a href="/detail?series_id=8888888888">总裁HTML推荐</a></article>');
    throw new Error(`Unexpected upstream: ${target.href}`);
  };
  const api = await handleApi(get(`/api/search?q=${encodeURIComponent('官网回退测试')}`), { fetch }); assert.equal(api.status, 200); assert.equal((await api.json()).items[0].seriesId, '7694610112064801856');
  const html = await handleApi(get(`/api/search?q=${encodeURIComponent('总裁HTML')}`), { fetch }); assert.equal(html.status, 200); assert.deepEqual((await html.json()).items.map(item => item.seriesId), ['7694610112064801857']);
  const page = await handleApi(get(`/api/search?q=${encodeURIComponent('分页不重复')}&page=2`), { fetch }); assert.equal(page.status, 502); assert.equal((await page.json()).code, 'SEARCH_PAGE_MISMATCH');
  assert.equal(calls.filter(path => path.startsWith('https://hongguoduanju.com/search/')).length, 1);
});

test('website fallback maps a numeric App episode to the same official preview index', async () => {
  const fixture = await fixtureSession(), id = '7694610112064801854', first = '7700000000000000001', vid = '7700000000000000002', token1 = 'v1_abcdefghi12345678', token2 = 'v1_OeBAUb7KrMe-hI_1wGCY8uXSWuU';
  await saveIdentity(fixture.user.id, 0, { device_id: '7000000000000000010', iid: '7000000000000000011', cdid: '00000000-0000-4000-8000-000000000012' });
  const calls = [];
  const fetch = async url => {
    const target = new URL(url); calls.push(target.href);
    if (target.pathname.endsWith('/multi_video_model/player/v1') || target.pathname.endsWith('/multi_video_model/preload/v1') || target.pathname.endsWith('/video_tab/multi_video_model/v1/')) return response('', {}, 503);
    if (target.pathname.endsWith('/video_detail/v1/')) return response(JSON.stringify({ code: 0, data: { video_data: { series_id: id, series_title: '映射测试剧', episode_cnt: 2, video_list: [{ vid: first, vid_index: 1 }, { vid, vid_index: 2 }] } } }));
    if (target.hostname === 'hongguoduanju.com' && (target.pathname === `/player/${id}` || target.pathname === '/detail')) return response(router({ 'player_(series_id)/page': { series_id: id, seriesDetail: { series_id: id, series_name: '映射测试剧', episode_cnt: 2, accessible_episode_cnt: 2, vid_list: [token1, token2] } } }));
    if (target.hostname === 'hongguoduanju.com' && (target.pathname === `/player/${id}/${vid}` || target.pathname === `/player/_/${vid}`)) return response('not found', {}, 404);
    if (target.hostname === 'hongguoduanju.com' && target.pathname === `/player/${id}/${token2}`) return response(playback(id, token2));
    if (target.hostname === 'hongguoduanju.com' && target.pathname === `/video/public/${token2}/file.mp4`) return response('video', { 'Content-Type': 'video/mp4' });
    throw new Error(`unexpected ${url}`);
  };
  const result = await handleApi(request(`/api/playback/${id}/${vid}`, { headers: { Cookie: fixture.cookie } }), { fetch });
  assert.equal(result.status, 200); const plan = await result.json(); assert.equal(plan.source, 'web'); assert.equal(plan.vid, vid); assert.equal(plan.proxyUrl, `/api/media/${id}/${vid}`); assert.ok(plan.mediaToken);
  assert.ok(calls.some(url => url.endsWith(`/player/${id}/${token2}`))); assert.ok(!calls.some(url => url.endsWith(`/player/${id}/${token1}`)));
  const media = await handleApi(request(`/api/media/${id}/${vid}?token=${plan.mediaToken}`, { headers: { Cookie: fixture.cookie } }), { fetch }); assert.equal(media.status, 200); assert.equal(await media.text(), 'video');
});

test('an App trial can fall back to a verified official full episode', async () => {
  const fixture = await fixtureSession(), id = '7694610112064801855', vid = '7700000000000000012';
  await saveIdentity(fixture.user.id, 0, { device_id: '7000000000000000016', iid: '7000000000000000017', cdid: '00000000-0000-4000-8000-000000000018' });
  const fetch = async url => {
    const target = new URL(url);
    if (target.pathname.endsWith('/multi_video_model/player/v1')) return response(JSON.stringify({ code: 0, data: { '1004': { [vid]: { video_model: { is_trial_video: true } } } } }));
    if (target.pathname.endsWith('/video_detail/v1/')) return response('', {}, 503);
    if (target.hostname === 'hongguoduanju.com' && target.pathname === `/player/${id}/${vid}`) return response(playback(id, vid));
    if (target.hostname === 'hongguoduanju.com' && target.pathname === `/player/_/${vid}`) return response('', {}, 404);
    if (target.hostname === 'hongguoduanju.com' && (target.pathname === `/player/${id}` || target.pathname === '/detail')) return response('', {}, 404);
    throw new Error(`unexpected ${url}`);
  };
  const result = await handleApi(request(`/api/playback/${id}/${vid}`, { headers: { Cookie: fixture.cookie } }), { fetch });
  assert.equal(result.status, 200); const plan = await result.json(); assert.equal(plan.source, 'web'); assert.equal(plan.vid, vid); assert.ok(plan.mediaToken);
});

test('upstream transport errors are surfaced as a Chinese network diagnostic', async () => {
  const fixture = await fixtureSession();
  await saveIdentity(fixture.user.id, 0, { device_id: '7000000000000000013', iid: '7000000000000000014', cdid: '00000000-0000-4000-8000-000000000015' });
  const result = await handleApi(request('/api/search?q=network-test', { headers: { Cookie: fixture.cookie } }), { fetch: async () => { throw new TypeError('fetch failed'); } });
  assert.equal(result.status, 502); const data = await result.json(); assert.equal(data.code, 'UPSTREAM_NETWORK'); assert.match(data.error, /上游连接失败/);
});

test('detail uses whichever official route succeeds', async () => {
  const id = '7654321098', vid = '1231231231';
  const fetch = fake({
    [`hongguoduanju.com/player/${id}`]: response('blocked', {}, 503),
    [`hongguoduanju.com/detail?series_id=${id}`]: response(router({ detail_page: { seriesDetail: series(id, vid) } })),
  });
  const value = await handleApi(request(`/api/detail/${id}`), { fetch });
  assert.equal(value.status, 200);
  assert.equal((await value.json()).episodes[0].vid, vid);
});

test('media proxy forwards Range and manual redirects only to known CDNs', async () => {
  const id = '6543210987', vid = '9876543210';
  const fetch = fake({
    [`hongguoduanju.com/player/${id}/${vid}`]: response(playback(id, vid)),
    [`hongguoduanju.com/player/_/${vid}`]: response('not found', {}, 404),
    [`hongguoduanju.com/video/public/${vid}/file.mp4`]: options => { assert.equal(options.headers.range, 'bytes=0-3'); return response('', { location: 'https://v.qznovelvod.com/file.mp4?token=a%2Fb' }, 302); },
    'v.qznovelvod.com/file.mp4?token=a%2Fb': options => { assert.equal(options.headers.range, 'bytes=0-3'); return response('data', { 'content-type': 'video/mp4', 'content-range': 'bytes 0-3/8', 'accept-ranges': 'bytes', 'content-length': '4' }, 206); },
  });
  const value = await handleApi(request(`/api/media/${id}/${vid}?download=1`, { headers: { Range: 'bytes=0-3' } }), { fetch });
  assert.equal(value.status, 206);
  assert.equal(value.headers.get('content-range'), 'bytes 0-3/8');
  assert.match(value.headers.get('content-disposition'), /attachment/);
  assert.equal(await value.text(), 'data');
});

test('media refuses unsafe redirects and share only follows allowed official hosts', async () => {
  const id = '5432109876', vid = '8765432109';
  const fetch = fake({
    [`hongguoduanju.com/player/${id}/${vid}`]: response(playback(id, vid)),
    [`hongguoduanju.com/player/_/${vid}`]: response('not found', {}, 404),
    [`hongguoduanju.com/video/public/${vid}/file.mp4`]: response('', { location: 'https://127.0.0.1/private' }, 302),
    's.hongguoduanju.com/share': response('', { location: 'https://evil.example/redirect' }, 302),
  });
  const media = await handleApi(request(`/api/media/${id}/${vid}`), { fetch });
  assert.equal(media.status, 400);
  assert.match((await media.json()).error, /不受支持/);
  const share = await handleApi(request('/api/resolve?url=https://s.hongguoduanju.com/share'), { fetch });
  assert.equal(share.status, 400);
});
