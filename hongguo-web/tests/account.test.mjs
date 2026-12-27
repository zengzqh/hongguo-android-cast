import test from 'node:test';
import assert from 'node:assert/strict';
import { handleApi } from '../api/handler.mjs';
import { accessPassword } from '../api/account.mjs';
import { TEST_PASSWORD } from './fixtures.mjs';

const origin = 'https://web.example';
const password = TEST_PASSWORD;
const configured = { SITE_PASSWORD: password };
const request = (path, { method = 'GET', body, cookie, originHeader = origin, headers = {}, raw } = {}) => new Request(`${origin}${path}`, { method, headers: { ...(body === undefined && raw === undefined ? {} : { 'Content-Type': 'application/json' }), ...(originHeader ? { Origin: originHeader } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, ...(body === undefined && raw === undefined ? {} : { body: raw ?? JSON.stringify(body) }) });
const call = (path, options = {}, env = configured) => handleApi(request(path, options), { env, fetch: () => { throw new Error('unexpected upstream request'); } });
const cookie = response => response.headers.get('set-cookie')?.split(';')[0];
const login = (value = password, options = {}, env = configured) => call('/api/auth/login', { method: 'POST', body: { password: value }, ...options }, env);

test('missing password fails closed without D1 or a default password', async () => {
  assert.equal(accessPassword({ env: {} }), '');
  assert.equal(accessPassword({ env: { SITE_PASSWORD: '  ' } }), '');
  assert.equal(accessPassword({ env: { SITE_PASSWORD: '', WEB_PASSWORD: 'fallback' } }), '');
  assert.equal(accessPassword({ env: { WEB_PASSWORD: 'alias' } }), 'alias');
  for (const path of ['/api/auth/status', '/api/auth/session', '/api/catalog']) {
    const response = await call(path, {}, {});
    assert.equal(response.status, 503, path);
    const value = await response.json(); assert.equal(value.code, 'ACCOUNT_UNAVAILABLE'); assert.equal(value.reason, 'PASSWORD_NOT_CONFIGURED'); assert.match(value.error, /SITE_PASSWORD/); assert.doesNotMatch(JSON.stringify(value), /D1|数据库/);
  }
  const response = await login(password, {}, {}); assert.equal(response.status, 503); assert.equal(cookie(response), undefined);
});

test('status is public and password-only login creates a signed secure session', async () => {
  const status = await call('/api/auth/status'); assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), { configured: true, registrationReady: true, registrationOpen: false, setupRequired: false, setupConfigured: true, mode: 'password' });
  const anonymous = await call('/api/auth/session'); assert.equal((await anonymous.json()).user, null);
  const wrong = await login('wrong-password'); assert.equal(wrong.status, 401); assert.equal((await wrong.json()).code, 'INVALID_CREDENTIALS'); assert.equal(cookie(wrong), undefined);
  const response = await login(); assert.equal(response.status, 200);
  const value = await response.json(); assert.equal(value.user.name, '访客'); assert.equal(value.user.role, 'viewer'); assert.equal(value.user.email, undefined); assert.equal(value.user.preferences, undefined); assert.equal(JSON.stringify(value).includes(password), false);
  const header = response.headers.get('set-cookie'); assert.match(header, /HttpOnly/); assert.match(header, /Secure/); assert.match(header, /SameSite=Lax/); assert.match(header, /Max-Age=604800/); assert.match(header, /Path=\//); assert.doesNotMatch(header, /SITE_PASSWORD|StrongPass/);
  const restored = await call('/api/auth/session', { cookie: cookie(response) }); assert.equal(restored.status, 200); assert.equal((await restored.json()).user.id, value.user.id);
  const other = await login(); assert.notEqual((await other.json()).user.id, value.user.id);
});

test('only password is needed; registration and account/admin routes are unavailable', async () => {
  for (const method of ['GET', 'HEAD', 'POST', 'PATCH']) {
    const response = await call('/api/auth/register', { method, ...(method === 'PATCH' || method === 'POST' ? { body: {} } : {}) }); assert.equal(response.status, 403); assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  for (const path of ['/api/account', '/api/account/profile', '/api/account/password', '/api/admin/users']) {
    const response = await call(path); assert.equal(response.status, 404, path); assert.equal((await response.json()).code, 'NOT_FOUND');
  }
  const response = await call('/api/auth/login', { method: 'POST', body: { email: 'ignored@example.test', password } }); assert.equal(response.status, 200); assert.equal((await response.json()).user.email, undefined);
  const unknown = await call('/api/auth/unknown', { method: 'POST' }); assert.equal(unknown.status, 404); assert.deepEqual(await unknown.json(), { error: '接口不存在。', code: 'NOT_FOUND', method: 'POST', path: '/api/auth/unknown' });
});

test('content routes require a valid cookie and never expose password or fetch upstream anonymously', async () => {
  for (const path of ['/api/catalog', '/api/search?q=test', '/api/detail/1234567890', '/api/playback/1234567890/1111111111', '/api/media/1234567890/1111111111', '/api/cover?url=https://hongguoduanju.com/a.jpg', '/api/resolve?url=1234567890', '/api/playback/config', '/api/playback/identity']) {
    const response = await call(path); assert.equal(response.status, 401, path); assert.equal((await response.json()).code, 'UNAUTHORIZED'); assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  const response = await login(), token = cookie(response), forged = token.replace(/.$/, token.endsWith('0') ? '1' : '0');
  assert.equal((await call('/api/auth/session', { cookie: forged })).status, 200);
  assert.equal((await (await call('/api/auth/session', { cookie: forged })).json()).user, null);
  assert.equal((await call('/api/catalog', { cookie: forged })).status, 401);
  const expired = token.replace(/v1\.\d+\./, 'v1.1000000000.'); assert.equal((await call('/api/catalog', { cookie: expired })).status, 401);
});

test('changing the environment password invalidates old sessions without storing accounts', async () => {
  const first = await login(), token = cookie(first);
  assert.equal((await (await call('/api/auth/session', { cookie: token })).json()).user.id, (await first.clone().json()).user.id);
  const newPassword = 'NewSitePassword456!';
  const changed = await call('/api/auth/session', { cookie: token }, { SITE_PASSWORD: newPassword }); assert.equal((await changed.json()).user, null); assert.match(changed.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await call('/api/catalog', { cookie: token }, { SITE_PASSWORD: newPassword })).status, 401);
  assert.equal((await login(password, {}, { SITE_PASSWORD: newPassword })).status, 401);
  assert.equal((await login(newPassword, {}, { SITE_PASSWORD: newPassword })).status, 200);
});

test('logout clears the cookie and revokes that token in the current instance', async () => {
  const response = await login(), token = cookie(response);
  const logout = await call('/api/auth/logout', { method: 'POST', cookie: token }); assert.equal(logout.status, 200); assert.match(logout.headers.get('set-cookie'), /Max-Age=0/); assert.match(logout.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await (await call('/api/auth/session', { cookie: token })).json()).user, null);
  assert.equal((await call('/api/catalog', { cookie: token })).status, 401);
  assert.equal((await login()).status, 200);
});

test('CSRF, forwarded origin, JSON limits and IP rate limiting are enforced', async () => {
  const csrf = await login(password, { originHeader: 'https://evil.example' }); assert.equal(csrf.status, 403); assert.equal((await csrf.json()).code, 'CSRF');
  const downgrade = await login(password, { originHeader: 'http://web.example' }); assert.equal(downgrade.status, 403);
  const forwarded = await login(password, { originHeader: 'https://public.example', headers: { 'X-Forwarded-Host': 'public.example', 'X-Forwarded-Proto': 'https' } }); assert.equal(forwarded.status, 200);
  const forwardedDowngrade = await login(password, { originHeader: 'http://public.example', headers: { 'X-Forwarded-Host': 'public.example', 'X-Forwarded-Proto': 'https' } }); assert.equal(forwardedDowngrade.status, 403);
  const invalid = await login('', { headers: { 'CF-Connecting-IP': '198.51.100.1' } }); assert.equal(invalid.status, 400);
  const wrongType = await call('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'CF-Connecting-IP': '198.51.100.2' }, body: { password } }); assert.equal(wrongType.status, 415);
  const malformed = await call('/api/auth/login', { method: 'POST', headers: { 'CF-Connecting-IP': '198.51.100.3' }, raw: '{broken' }); assert.equal(malformed.status, 400);
  const oversized = await call('/api/auth/login', { method: 'POST', headers: { 'CF-Connecting-IP': '198.51.100.4' }, raw: JSON.stringify({ password: 'a'.repeat(17000) }) }); assert.equal(oversized.status, 413);
  for (let index = 0; index < 15; index++) assert.equal((await login('wrong', { headers: { 'CF-Connecting-IP': '198.51.100.5' } })).status, 401);
  const limited = await login('wrong', { headers: { 'CF-Connecting-IP': '198.51.100.5' } }); assert.equal(limited.status, 429); assert.ok(limited.headers.get('retry-after')); assert.equal((await limited.json()).code, 'RATE_LIMITED');
  assert.equal((await login(password, { headers: { 'CF-Connecting-IP': '198.51.100.6' } })).status, 200);
});
