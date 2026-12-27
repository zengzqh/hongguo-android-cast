import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { accountStore } from '../api/account-store.mjs';
import { handleApi } from '../api/handler.mjs';
import { appDetail, appPlayback, parseAppDetail, parseAppModel, preserveIds, registerDevice, registeredContentKey } from '../api/app-playback.mjs';
import { CONFIG_URL, DEFAULT_POLICY, effectiveOrder, parsePolicy, playbackConfig } from '../api/playback-config.mjs';
import { decryptCenc } from '../api/cenc.mjs';
import { getMedia, identityStatus, resetIdentity, saveIdentity, saveMedia } from '../api/playback-store.mjs';

const origin = 'https://web.example';
const seriesId = '7700946421087751193', vid = '7700946421087751194';
const identity = { device_id: '9007199254740993', iid: '9007199254741993', cdid: '00000000-0000-4000-8000-000000000003', cookies: '' };
const key = '00112233445566778899aabbccddeeff';
const mediaUrl = 'https://v.qznovelvod.com/fixture.mp4';
const response = (value, headers = {}, status = 200) => new Response(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value), { status, headers });
const request = (path, { cookie, method = 'GET', body, headers = {} } = {}) => new Request(`${origin}${path}`, { method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
const cookie = value => value.headers.get('set-cookie')?.split(';')[0];
async function user(db, name) { const result = await handleApi(request('/api/auth/register', { method: 'POST', body: { email: `${name}@example.test`, password: 'PlaybackPass123!' } }), { db }); assert.equal(result.status, 200); const data = await result.json(); return { cookie: cookie(result), id: data.user.id }; }
function spade(value = key, tag = 'app_v1') { const plain = Buffer.from(`0${value}`), out = Buffer.alloc(1 + plain.length + tag.length), previous = [250, 85]; for (let i = 0; i < plain.length; i++) { out[i + 1] = ((plain[i] + 21 + i.toString(2).split('1').length - 1) & 255) ^ previous[i & 1]; previous[i & 1] = out[i + 1]; } out[0] = (48 + tag.length) ^ out[1] ^ out[2]; const seed = out[out.length - tag.length - 2] ^ out[out.length - tag.length - 1]; for (let i = 0; i < tag.length; i++) out[out.length - tag.length + i] = tag.charCodeAt(i) ^ seed; return out.toString('base64'); }
const row = (extra = {}) => ({ main_url: mediaUrl, codec_type: 'h264', vwidth: 720, vheight: 1280, definition: '720P', encrypt_info: { encrypt: false }, ...extra });
const model = (rows = [row()], outer = {}) => ({ code: 0, data: { '1004': { [vid]: { video_model: { video_list: rows }, ...outer } } } });

const box = (type, ...parts) => { const data = Buffer.concat(parts.map(part => typeof part === 'string' ? Buffer.from(part) : part)); const header = Buffer.alloc(8); header.writeUInt32BE(data.length + 8); header.write(type, 4, 4, 'ascii'); return Buffer.concat([header, data]); };
const u32 = value => { const data = Buffer.alloc(4); data.writeUInt32BE(value); return data; };
const zeros = size => Buffer.alloc(size);
function encryptedMp4() {
  const samples = [Buffer.from('first sample 123'), Buffer.from('second sample 12')];
  for (const sample of samples) if (sample.length !== 16) sample.fill(0, sample.length, 16);
  const ivs = [Buffer.from('12345678'), Buffer.from('abcdefgh')], keyBytes = Buffer.from(key, 'hex');
  const encrypted = samples.map((sample, index) => { const iv = Buffer.alloc(16); ivs[index].copy(iv); const cipher = crypto.createCipheriv('aes-128-ctr', keyBytes, iv); return Buffer.concat([cipher.update(sample), cipher.final()]); });
  const tenc = box('tenc', u32(0), Buffer.from([0, 0, 1, 8]), zeros(16));
  const sinf = box('sinf', box('frma', 'avc1'), box('schm', u32(0), 'cenc', u32(0)), box('schi', tenc));
  const stsd = box('stsd', u32(0), u32(1), box('encv', zeros(78), sinf));
  const stsz = box('stsz', u32(0), u32(16), u32(2));
  const stsc = box('stsc', u32(0), u32(1), u32(1), u32(2), u32(1));
  const stco = box('stco', u32(0), u32(1), u32(0));
  const senc = box('senc', u32(0), u32(2), ...ivs);
  const moov = box('moov', box('trak', box('mdia', box('minf', box('stbl', stsd, stsz, stsc, stco, senc)))));
  const at = moov.indexOf('stco') + 12; moov.writeUInt32BE(moov.length + 8, at);
  return { data: Buffer.concat([moov, box('mdat', ...encrypted)]), samples };
}

test('V5 classic Medusa matches the Android golden vectors', async () => {
  const vectors = JSON.parse(await readFile(new URL('../../src/native/playback-signature-v5.medusa-vectors.json', import.meta.url), 'utf8'));
  const realRandomBytes = crypto.randomBytes, realNow = Date.now, realRandom = Math.random; let randomCalls = 0;
  crypto.randomBytes = size => { randomCalls++; return Buffer.alloc(size); }; syncBuiltinESMExports(); Date.now = () => vectors[0].processStarted;
  let signer;
  try { signer = await import('../api/playback-signature.mjs?golden'); assert.equal(randomCalls, 0); signer.initializePlaybackSigner(); assert.equal(randomCalls, 2); }
  finally { crypto.randomBytes = realRandomBytes; syncBuiltinESMExports(); Date.now = realNow; }
  for (const vector of vectors) {
    const sequence = vector.randomness.map(value => (value + 0.5) / 2 ** 32); Math.random = () => sequence.shift();
    try { assert.equal(signer.medusaV5(vector.url, Buffer.alloc(0), vector.ts, vector.who), vector.medusa); assert.equal(sequence.length, 0); }
    finally { Math.random = realRandom; }
  }
});

test('V5 real-device signing, ticket selection and empty GET body remain distinct', async () => {
  const signer = await import('../api/playback-signature.mjs');
  const values = { aid: '8662', app_name: 'novelread', version_code: '74532', version_name: '7.4.5.32', channel: 'update_64', device_platform: 'android', device_type: '25053RT47C', device_brand: 'Redmi', os_version: '16', iid: identity.iid, cdid: identity.cdid, device_id: identity.device_id };
  const endpoint = 'https://api5-normal-sinfonlineb.fqnovel.com/reading/bookapi/video_tab/multi_video_model/v1/';
  const signed = signer.signPlaybackV5(endpoint, values, Buffer.alloc(0), 1793000000000, 369, true, 'zero');
  assert.equal(signer.branchClass(new URL(signed.url).search.slice(1), signed.body, 1793000000), 12);
  assert.equal(signed.headers['x-ss-stub'], 'D41D8CD98F00B204E9800998ECF8427E');
  assert.match(signed.headers['x-medusa'], /^[A-Za-z0-9+/]+={0,2}$/);
  assert.notEqual(signed.headers['x-medusa'], signer.signPlaybackV5(endpoint, values, Buffer.alloc(0), 1793000000000, 369, false, 'zero').headers['x-medusa']);
  assert.equal(signer.encodeQuery({ a: 'a b*~', b: '!' }), 'a=a%20b*~&b=%21');
});

test('numeric detail is complete, ordered and rejects mismatched or partial replies', () => {
  const value = { code: 0, data: { video_data: { series_id: seriesId, series_title: '测试完整分集', episode_cnt: 3, video_list: [{ vid: '7700946421087751196', vid_index: 3 }, { vid, vid_index: 1 }, { vid: '7700946421087751195', vid_index: 2, disable_play: true }] } } };
  const result = parseAppDetail(value, seriesId);
  assert.deepEqual(result.episodes.map(item => item.vid), [vid, '7700946421087751195', '7700946421087751196']);
  assert.equal(result.complete, true); assert.equal(result.episodes[1].locked, true);
  assert.throws(() => parseAppDetail(value, '7700946421087751199'), /不一致/);
  assert.throws(() => parseAppDetail({ ...value, data: { video_data: { ...value.data.video_data, episode_cnt: 4 } } }, seriesId), /不完整/);
  assert.throws(() => parseAppDetail({ ...value, data: { video_data: { ...value.data.video_data, video_list: [value.data.video_data.video_list[0], value.data.video_data.video_list[0]] } } }, seriesId), /重复/);
  assert.equal(JSON.parse(preserveIds(`{"vid":${vid},"device_id":9007199254740993}`)).vid, vid);
});

test('registered model decodes spade and base64 URLs, and refuses trial or implicit plaintext', () => {
  const encoded = Buffer.from(mediaUrl).toString('base64');
  const parsed = parseAppModel(model([row({ main_url: encoded, encrypt_info: { spade_a: spade() } })]), vid);
  assert.equal(parsed.url, mediaUrl); assert.equal(parsed.contentKey, key); assert.equal(parsed.source, 'app');
  assert.equal(parseAppModel(model([row()]), vid).contentKey, null);
  assert.throws(() => parseAppModel(model([row({ encrypt_info: {} })]), vid), /兼容/);
  assert.throws(() => parseAppModel(model([row({ main_url: 'https://evil.example/file.mp4' })]), vid), /兼容/);
  assert.throws(() => parseAppModel(model([row()], { is_trial_video: true }), vid), error => error.code === 'BUSINESS_REJECTED');
  assert.throws(() => parseAppModel(model([row()], { is_trial_video: 'false' }), vid), /试看状态无效/);
  assert.throws(() => registeredContentKey(spade(key, 'app_v2')), /暂不受支持/);
});

test('registration wire uses plain content type, ttEncrypt padding and retained cookie names', async () => {
  let seen, warmup, background;
  const fetch = async (url, options) => {
    if (url.includes('device_register')) {
      seen = { url, options }; const wire = Buffer.from(options.body); assert.equal(wire.subarray(0, 6).toString('hex'), '746305100000');
      const salt = Buffer.from('4dd4c2e6b83162090e52b3c7a6733ba41cb2462b829ab58a196b39db57177524f49baf7f08e8d68d26a72e37c1a95a2f1f05a51892aef2949732b62a38aadd58', 'hex');
      const seed = wire.subarray(6, 38), derived = crypto.createHash('sha512').update(Buffer.concat([crypto.createHash('sha512').update(seed).digest(), salt])).digest();
      const decipher = crypto.createDecipheriv('aes-128-cbc', derived.subarray(0, 16), derived.subarray(16, 32)); const plain = Buffer.concat([decipher.update(wire.subarray(38)), decipher.final()]);
      assert.deepEqual(plain.subarray(0, 64), crypto.createHash('sha512').update(plain.subarray(64)).digest()); assert.equal(plain[64], 0x1f); assert.equal(plain[65], 0x8b);
      return response({ device_id: identity.device_id, install_id: identity.iid }, { 'set-cookie': 'store-region=cn; Path=/, install_id=abc; Path=/, ignored=x; Path=/' });
    }
    warmup = { url, options }; return response('');
  };
  const value = await registerDevice(fetch, AbortSignal.timeout(3000), promise => { background = promise; });
  assert.equal(value.device_id, identity.device_id); assert.equal(value.iid, identity.iid); assert.equal(value.cookies, 'store-region=cn; install_id=abc'); assert.ok(background instanceof Promise); await background;
  assert.equal(seen.options.headers['Content-Type'], 'application/octet-stream'); assert.equal(seen.options.headers.Accept, undefined); assert.match(seen.options.headers['x-ss-stub'], /^[A-F0-9]{32}$/);
  await new Promise(resolve => setTimeout(resolve, 5)); assert.match(warmup.url, /bookmall\/tab/); assert.equal(warmup.options.headers.cookie, value.cookies);
});

test('runtime config is bounded, persists to D1 and falls back without replacing a good cache', async () => {
  const db = new DatabaseSync(':memory:'), store = accountStore(db); await store.ensure();
  const raw = { schema: 1, updatedAt: '2026-12-04T10:00:00Z', playback: { channel: 'auto', order: ['video_tab_alt', 'evil', 'video_tab_alt'], medusaMode: 'device', versionCode: 74532, field21: 90000 } };
  assert.deepEqual(parsePolicy(raw).order, ['video_tab_alt']); assert.equal(parsePolicy(raw).field21, DEFAULT_POLICY.field21);
  assert.deepEqual(effectiveOrder(DEFAULT_POLICY), ['player_v1_device', 'preload_device', 'preload_backup', 'video_tab_device', 'video_tab_alt']);
  const fetch = async (url, options) => { assert.equal(url, CONFIG_URL); assert.equal(options.redirect, 'manual'); return response({ encoding: 'base64', content: Buffer.from(JSON.stringify(raw)).toString('base64') }); };
  const updated = await playbackConfig(store, fetch, { manual: true }); assert.equal(updated.status.source, 'remote'); assert.deepEqual(updated.policy.order, ['video_tab_alt']);
  const failure = await playbackConfig(store, async () => response('offline', {}, 503), { manual: true }); assert.equal(failure.status.refreshed, false); assert.deepEqual(failure.policy.order, ['video_tab_alt']);
  const restored = await playbackConfig(accountStore(db), async () => { throw new Error('unexpected network'); }); assert.equal(restored.status.source, 'remote');
  const fresh = await playbackConfig(accountStore(db), async () => { throw new Error('fresh cache must not fetch'); }, { stale: true }); assert.equal(fresh.status.source, 'remote');
  const staleDb = new DatabaseSync(':memory:'), staleStore = accountStore(staleDb); await staleStore.ensure();
  const auto = await playbackConfig(staleStore, fetch, { stale: true }); assert.equal(auto.status.source, 'remote'); assert.equal(auto.status.refreshed, true); staleDb.close();
  db.close();
});

test('playback identities and media cache are isolated per logged-in account', async () => {
  const db = new DatabaseSync(':memory:'), store = accountStore(db); await store.ensure(); const a = await user(db, 'identity-a'), b = await user(db, 'identity-b');
  await saveIdentity(store, a.id, 0, identity); await saveIdentity(store, b.id, 0, { ...identity, device_id: '9007199254740994', iid: '9007199254741994' });
  await saveMedia(store, a.id, seriesId, vid, { url: mediaUrl, source: 'app', contentKey: key });
  assert.equal((await identityStatus(store, a.id)).registered, true); assert.equal((await identityStatus(store, b.id)).registered, true); assert.equal((await getMedia(store, b.id, seriesId, vid)), null);
  const status = await handleApi(request('/api/playback/identity', { cookie: a.cookie }), { db }); assert.equal((await status.json()).registered, true);
  const denied = await handleApi(request('/api/playback/identity', { cookie: a.cookie, method: 'DELETE', headers: { Origin: 'https://evil.example' } }), { db }); assert.equal(denied.status, 403);
  const reset = await handleApi(request('/api/playback/identity', { cookie: a.cookie, method: 'DELETE' }), { db }); assert.equal(reset.status, 200); assert.equal((await reset.json()).reset, true);
  assert.equal((await identityStatus(store, a.id)).registered, false); assert.equal((await identityStatus(store, b.id)).registered, true); assert.equal((await getMedia(store, a.id, seriesId, vid)), null);
  assert.equal((await resetIdentity(store, a.id)).reset, false); db.close();
});

test('signed detail and model are used before website fallback for a logged-in account', async () => {
  const db = new DatabaseSync(':memory:'), store = accountStore(db); await store.ensure(); const member = await user(db, 'signed-member'); await saveIdentity(store, member.id, 0, identity);
  const calls = [];
  const fetch = async (url, options) => { const target = new URL(url); calls.push(target.hostname + target.pathname); if (target.pathname.endsWith('/video_detail/v1/')) { assert.equal(options.method, 'POST'); assert.equal(options.headers['Content-Encoding'], 'gzip'); assert.ok(options.headers['x-medusa']); return response({ code: 0, data: { video_data: { series_id: seriesId, series_title: '完整测试剧', episode_cnt: 2, video_list: [{ vid, vid_index: 1 }, { vid: '7700946421087751195', vid_index: 2 }] } } }); } if (target.pathname.endsWith('/multi_video_model/player/v1')) return response(model()); if (target.hostname === 'hongguoduanju.com') return response('not found', {}, 404); throw new Error(`unexpected ${url}`); };
  const detail = await handleApi(request(`/api/detail/${seriesId}`, { cookie: member.cookie }), { db, fetch }); assert.equal(detail.status, 200); const detailValue = await detail.json(); assert.equal(detailValue.source, 'app'); assert.equal(detailValue.episodes.length, 2); assert.equal(detailValue.complete, true);
  const playback = await handleApi(request(`/api/playback/${seriesId}/${vid}`, { cookie: member.cookie }), { db, fetch }); assert.equal(playback.status, 200); const plan = await playback.json(); assert.equal(plan.source, 'app'); assert.equal(plan.proxyUrl, `/api/media/${seriesId}/${vid}`); assert.equal((await getMedia(store, member.id, seriesId, vid)).url, mediaUrl);
  assert.equal('url' in plan, false); assert.equal('contentKey' in plan, false);
  assert.ok(calls.some(path => path.includes('/multi_video_model/player/v1'))); db.close();
});

test('bounded CENC decrypts ISO samples and preserves offsets for browser Range', () => {
  const fixture = encryptedMp4(), output = decryptCenc(fixture.data, key);
  assert.equal(output.length, fixture.data.length); assert.equal(output.indexOf('avc1') >= 0, true); assert.equal(output.indexOf('encv'), -1); assert.equal(output.indexOf('senc'), -1);
  const dataAt = output.indexOf('mdat') + 4; assert.deepEqual(output.subarray(dataAt, dataAt + 16), fixture.samples[0]); assert.deepEqual(output.subarray(dataAt + 16, dataAt + 32), fixture.samples[1]);
  assert.throws(() => decryptCenc(Buffer.from('not mp4'), key), /文件超过|不完整/);
});

test('public playback hides private primary and variant keys on fresh and cached plans; same-origin media decrypts', async () => {
  const db = new DatabaseSync(':memory:'), store = accountStore(db); await store.ensure(); const member = await user(db, 'private-member'), other = await user(db, 'private-other'); await saveIdentity(store, member.id, 0, identity);
  const fixture = encryptedMp4(), calls = [];
  const fetch = async (url, options) => {
    const target = new URL(url); calls.push({ host: target.hostname, path: target.pathname, options });
    if (target.pathname.endsWith('/multi_video_model/player/v1')) return response(model([row({ main_url: Buffer.from(mediaUrl).toString('base64'), backup_url_list: ['https://v.qznovelvod.com/variant.mp4'], encrypt_info: { spade_a: spade() } })]));
    if (target.hostname === 'v.qznovelvod.com') { assert.equal(options.headers.range, undefined); assert.equal(options.headers['if-none-match'], undefined); return response(fixture.data, { 'content-type': 'application/octet-stream', 'content-length': String(fixture.data.length) }); }
    throw new Error(`unexpected ${url}`);
  };
  const path = `/api/playback/${seriesId}/${vid}`, media = `/api/media/${seriesId}/${vid}`;
  for (let index = 0; index < 2; index++) {
    const plan = await handleApi(request(path, { cookie: member.cookie }), { db, fetch }); assert.equal(plan.status, 200); const value = await plan.json();
    assert.equal(value.proxyUrl, media); assert.equal('url' in value, false); assert.equal('contentKey' in value, false); assert.equal('variants' in value, false); assert.equal(JSON.stringify(value).includes(key), false);
  }
  assert.equal((await getMedia(store, member.id, seriesId, vid)).content_key, key);
  const denied = await handleApi(request(media, { cookie: other.cookie }), { db, fetch: () => { throw new Error('other user should not access primary cache'); } }); assert.notEqual(denied.status, 200);
  const at = fixture.data.indexOf('mdat') + 4, headers = { Range: `bytes=${at}-${at + 15}`, 'If-None-Match': 'test-etag' };
  const first = await handleApi(request(media, { cookie: member.cookie, headers }), { db, fetch }); assert.equal(first.status, 206); assert.equal(first.headers.get('content-type'), 'video/mp4'); assert.equal(first.headers.get('content-range'), `bytes ${at}-${at + 15}/${fixture.data.length}`); assert.deepEqual(Buffer.from(await first.arrayBuffer()), fixture.samples[0]);
  const second = await handleApi(request(media, { cookie: member.cookie, headers: { Range: `bytes=${at + 16}-${at + 31}` } }), { db, fetch }); assert.equal(second.status, 206); assert.deepEqual(Buffer.from(await second.arrayBuffer()), fixture.samples[1]);
  assert.equal(calls.filter(item => item.host === 'v.qznovelvod.com').length, 1);
  const head = await handleApi(request(media, { cookie: member.cookie, method: 'HEAD' }), { db, fetch }); assert.equal(head.status, 200); assert.equal(head.headers.get('content-length'), String(fixture.data.length)); assert.equal(await head.text(), '');
  db.close();
});

test('private media variants are persisted and tried when the primary CDN fails', async () => {
  const db = new DatabaseSync(':memory:'), store = accountStore(db); await store.ensure(); const member = await user(db, 'variant-member');
  const backup = 'https://v.qznovelvod.com/backup.mp4';
  await saveMedia(store, member.id, seriesId, vid, { url: mediaUrl, source: 'app', variants: [{ url: backup, source: 'app', contentKey: key }, { url: 'https://evil.example/skip', contentKey: key }] });
  const seen = [];
  const fetch = async (url, options) => { const target = new URL(url); seen.push(target.pathname); if (target.pathname === '/fixture.mp4') return response('', {}, 404); if (target.pathname === '/backup.mp4') return response(encryptedMp4().data, { 'content-type': 'video/mp4' }); throw new Error(`unexpected ${url}`); };
  const plan = await handleApi(request(`/api/playback/${seriesId}/${vid}`, { cookie: member.cookie }), { db, fetch }); const value = await plan.json(); assert.equal(value.proxyUrl, `/api/media/${seriesId}/${vid}`); assert.equal('variants' in value, false); assert.equal('url' in value, false); assert.equal('contentKey' in value, false);
  const media = await handleApi(request(`/api/media/${seriesId}/${vid}`, { cookie: member.cookie }), { db, fetch }); assert.equal(media.status, 200); assert.deepEqual(seen, ['/fixture.mp4', '/backup.mp4']); const data = Buffer.from(await media.arrayBuffer()); assert.equal(data.indexOf('first sample 123') >= 0, true);
  db.close();
});
