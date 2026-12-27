import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { handleApi as rawHandleApi } from '../api/handler.mjs';

const db = new DatabaseSync(':memory:');
let sessionCookie = '';
const handleApi = (request, options = {}) => rawHandleApi(request, { db, ...options });
const request = (path, options = {}) => new Request(`https://web.example${path}`, { ...options, headers: { Cookie: sessionCookie, ...options.headers } });
before(async () => { const response = await handleApi(new Request('https://web.example/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'handler@example.test', password: 'HandlerPass123!' }) })); assert.equal(response.status, 200); sessionCookie = response.headers.get('set-cookie').split(';')[0]; });
after(() => db.close());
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
