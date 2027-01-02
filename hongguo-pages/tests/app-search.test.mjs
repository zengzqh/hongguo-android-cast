import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appSearch, packSearchCursor, parseAppSearch, searchCursor, unpackSearchCursor } from '../api/app-search.mjs';
import { APP_SEARCH_API, searchBranch, searchHash, signedAppSearch } from '../api/app-search-signature.mjs';

const identity = { device_id: '7000000000000000001', iid: '7000000000000000002', cdid: '00000000-0000-4000-8000-000000000003' };
const cursor = { search_id: 'sid-1', passback: 'pb-1', next_offset: 20 };
const tab = data => ({ code: 0, data: { search_tabs: [{ tab_type: '11', data, has_more: true, ...cursor }] } });
const cell = (id, title = '总裁的秘密') => ({ book_id: '9000000000000000001', search_high_light: { title: { text: title } }, video_data: [{ series_id: id, title: 'ignored', cover: 'https://p3-novel.byteimg.com/novel-pic/abcdefgh~tplv-shrink:640:0.heic', episode_cnt: 80, series_intro: '简介', category_list: [{ name: '都市' }] }] });

test('App search signing matches the registered Android 7.2.2.32 wire vectors', () => {
  const old = Math.random; Math.random = () => 0.25;
  try {
    const signed = signedAppSearch({ keyword: '总裁', page: 2, cursor, identity, now: 1792543545000, nonce: 'AAAAAAAAAAAAAAAAAAAAAAAA', started: 1792543500000 });
    const query = new URL(signed.url).searchParams;
    assert.equal(signed.url.split('?')[0], APP_SEARCH_API);
    assert.equal(query.get('query'), '总裁'); assert.equal(query.get('offset'), '20'); assert.equal(query.get('search_id'), 'sid-1'); assert.equal(query.get('passback'), 'pb-1'); assert.equal(query.get('_rticket'), '1792543545007');
    assert.equal(searchBranch(signed.url.split('?')[1], 1792543545), 0);
    assert.equal(searchHash(signed.url.split('?')[1], 1792543545).toString('hex'), '1c355f63a1b8e6d80347632f42f5d809deb62d1c');
    assert.equal(signed.headers['x-gorgon'], '8404004040018e0863ae6d3ff2d66235404121f54839fdf42185');
    assert.equal(signed.headers['x-helios'], 'AAAAQErgiBLy/pKWnDGYt6Xx3gHlYrNwGsGtI+hn8Ro1cDwL');
    assert.equal(createHash('sha256').update(signed.headers['x-medusa']).digest('hex'), '3a9d8842ee197999de9eaa015ae3a8e2c6289c1f49cb6856d7d28288b5f00811');
  } finally { Math.random = old; }
});

test('App search parses nested tabs, preserves large IDs and strips highlight markup', () => {
  const id = '7694610112064801854';
  const result = parseAppSearch(tab([cell(id, '<em>总裁</em>的秘密'), cell(id), { book_id: '123', video_data: [] }]), { keyword: '总裁' });
  assert.equal(result.source, 'app'); assert.equal(result.items.length, 1);
  assert.deepEqual(result.items[0], { seriesId: id, title: '总裁的秘密', coverUrl: 'https://p3-novel.byteimg.com/novel-pic/abcdefgh~tplv-shrink:640:0.webp', description: '简介', episodeCount: 80, episodeLabel: '', tags: ['都市'] });
  assert.equal(result.hasMore, true); assert.deepEqual(searchCursor(result.cursor, '总裁', 2), cursor);
  assert.equal(searchCursor(result.cursor, '另一词', 2), null); assert.equal(searchCursor(result.cursor, '总裁', 3), null); assert.equal(searchCursor('invalid', '总裁', 2), null);
});

test('App search reads all nested videos, canonical titles and outer IDs without recommendations', () => {
  const id = '7694610112064801854', second = '7694610112064801855', third = '7694610112064801856';
  const data = [
    { video_data: [{ series_id: id, title: '搜索别名', video_detail: { series_id_str: id, series_title: '总裁的完整标题', series_cover: 'https://p3-novel.byteimg.com/novel-pic/abcdefgh~tplv-shrink:640:0.heic', episode_cnt: 90, category_schema: '[{"name":"都市"}]' } }, { series_id: second, title: '第二部总裁剧' }] },
    { lynx_data: JSON.stringify({ cell_data: [{ search_result_id: third, video_data: [{ title: '嵌套总裁剧' }] }, { cell_type: 'recommend', video_data: [{ series_id: '7694610112064801857', title: '总裁推荐不应出现' }] }] }) },
    { cell_name: '热门推荐', video_data: [{ series_id: '7694610112064801858', title: '另一个总裁推荐' }] },
  ];
  const result = parseAppSearch({ code: 0, search_tabs: [{ tab_type: 11, data, has_more: false }] }, { keyword: '总裁' });
  assert.deepEqual(result.items.map(item => item.seriesId), [id, second, third]);
  assert.equal(result.items[0].title, '总裁的完整标题'); assert.equal(result.items[0].episodeCount, 90); assert.deepEqual(result.items[0].tags, ['都市']);
  assert.equal(result.items[0].coverUrl, 'https://p3-novel.byteimg.com/novel-pic/abcdefgh~tplv-shrink:640:0.webp');
  assert.equal(result.items[2].title, '嵌套总裁剧');
});

test('App search distinguishes explicit empty results from bad schemas and business errors', () => {
  assert.deepEqual(parseAppSearch({ code: 0, search_tabs: [{ tab_type: 11, data: [], has_more: false }] }).items, []);
  assert.deepEqual(parseAppSearch({ code: 0, search_tabs: [{ tab_type: 11, data: [{ book_id: '123', video_data: [] }], has_more: false }] }).items, []);
  for (const value of [{ code: 7 }, { code: 0, search_tabs: [] }, { code: 0, search_tabs: [{ tab_type: 11 }] }, tab([{ video_data: [{ title: '没有 ID' }] }])]) assert.throws(() => parseAppSearch(value), /暂不可用|异常|无法识别|暂未/);
  const inferred = parseAppSearch({ search_tabs: [{ tab_type: 11, data: [cell('7694610112064801854')], next_offset: 20 }] }, { keyword: '总裁' });
  assert.equal(inferred.hasMore, true); assert.deepEqual(searchCursor(inferred.cursor, '总裁', 2), { next_offset: 20 });
  const final = parseAppSearch({ search_tabs: [{ tab_type: 11, data: [cell('7694610112064801854')], has_more: false, next_offset: 40 }] }, { page: 2, keyword: '总裁' });
  assert.equal(final.hasMore, false); assert.equal(final.cursor, undefined);
  assert.throws(() => parseAppSearch({ search_tabs: [{ tab_type: 11, data: [], has_more: true, next_offset: 20 }] }, { keyword: '总裁' }), /分页/);
});

test('search cursors encrypt anonymous identities for cross-instance pagination and reject tampering', async () => {
  const raw = parseAppSearch(tab([cell('7694610112064801854')]), { keyword: '总裁' }).cursor;
  const token = await packSearchCursor(raw, '总裁', 2, { ...identity, cookies: 'install_id=private' }, 3, 'password', 'session');
  assert.ok(token.startsWith('v1_')); assert.equal(token.includes(identity.device_id), false); assert.equal(token.includes('private'), false);
  assert.deepEqual(await unpackSearchCursor(token, '总裁', 2, 'password', 'session'), { cursor, identity: { ...identity, cookies: 'install_id=private' }, generation: 3 });
  assert.equal(await unpackSearchCursor(token, '总裁', 2, 'wrong', 'session'), null);
  assert.equal(await unpackSearchCursor(token, '总裁', 2, 'password', 'another-session'), null);
  assert.equal(await unpackSearchCursor(token, '另一词', 2, 'password', 'session'), null);
  assert.equal(await unpackSearchCursor(token.slice(0, -3) + 'abc', '总裁', 2, 'password', 'session'), null);
});

test('App search sends registered identity and preserves large numeric wire IDs without redirects', async () => {
  const raw = '{"code":0,"search_tabs":[{"tab_type":11,"data":[{"video_data":[{"series_id":7694610112064801854,"title":"总裁的秘密"}]}],"search_id":7694610112064801855,"has_more":true,"next_offset":20}]}';
  const result = await appSearch(async (url, options) => { const query = new URL(url).searchParams; assert.equal(query.get('device_id'), identity.device_id); assert.equal(query.get('iid'), identity.iid); assert.equal(query.get('cdid'), identity.cdid); assert.equal(options.redirect, 'manual'); assert.ok(options.headers['x-medusa']); return new Response(raw); }, identity, '总裁', 1, null, new AbortController().signal);
  assert.equal(result.items[0].seriesId, '7694610112064801854'); assert.equal(searchCursor(result.cursor, '总裁', 2).search_id, '7694610112064801855');
  await assert.rejects(appSearch(() => { throw new Error('must not run'); }, identity, '总裁', 2, null), /游标/);
  await assert.rejects(appSearch(async () => new Response('', { status: 302, headers: { location: 'https://evil.example/' } }), identity, '总裁', 1, null), /HTTP 302/);
});
