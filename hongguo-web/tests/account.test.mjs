import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { handleApi } from '../api/handler.mjs';
import { SCHEMA } from '../api/schema.mjs';
import { accountStore, updatePassword, updatePreferences, updateProfile, userByEmail } from '../api/account-store.mjs';
import { BUILTIN_ADMIN } from '../api/builtin-admin.mjs';
import { fixtureAdmin, fixtureHash, TEST_PASSWORD } from './fixtures.mjs';

const password = TEST_PASSWORD;
const origin = 'https://web.example';
const request = (path, { method = 'GET', body, cookie, originHeader = origin, headers = {} } = {}) => new Request(`${origin}${path}`, { method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(originHeader ? { Origin: originHeader } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const call = (db, path, options = {}) => handleApi(request(path, options), { db });
const cookie = response => response.headers.get('set-cookie')?.split(';')[0];
const login = (db, email, pass = password) => call(db, '/api/auth/login', { method: 'POST', body: { email, password: pass } });
const admin = db => fixtureAdmin(db);
const register = async (db, email, extra = {}) => { const owner = await admin(db); const created = await call(db, '/api/admin/users', { method: 'POST', cookie: owner.cookie, body: { email, name: email.split('@')[0], password, ...extra } }); return created.status === 201 ? login(db, email, extra.password || password) : created; };

function d1Like(native, options = {}) {
  return {
    prepare(sql) { return { bind(...params) { const statement = native.prepare(sql); return { first: async () => { if (options.failAttemptRead && sql.startsWith('SELECT count, reset_at FROM web_auth_attempts')) throw new Error('private attempt read failure'); if (options.failStatus && sql.includes('SELECT COUNT(*) AS count FROM web_users WHERE role')) throw new Error('private status failure'); return options.noMutationRows && /^\s*(INSERT|UPDATE|DELETE)\b/i.test(sql) ? null : statement.get(...params) || null; }, all: async () => ({ results: statement.all(...params) }), run: async () => { if (options.failCleanup && sql.startsWith('DELETE FROM web_auth_attempts')) throw new Error('private cleanup failure'); return { meta: { changes: Number(statement.run(...params).changes || 0) } }; } }; } }; },
    batch(statements) { return Promise.all(statements.map(statement => statement.bind().run())); },
  };
}

test('SQL migration matches the Cloudflare schema and D1 adapter initializes it', async () => {
  const migration = (await Promise.all([readFile(new URL('../migrations/0001_accounts.sql', import.meta.url), 'utf8'), readFile(new URL('../migrations/0002_playback.sql', import.meta.url), 'utf8'), readFile(new URL('../migrations/0003_admin_bootstrap.sql', import.meta.url), 'utf8')])).join('\n');
  const clean = value => value.replace(/;\s*$/g, '').replace(/\s+/g, ' ').trim();
  assert.deepEqual(migration.split(';').map(clean).filter(Boolean), SCHEMA.map(clean));
  const native = new DatabaseSync(':memory:');
  const response = await call(d1Like(native), '/api/auth/status');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { configured: true, registrationReady: true, setupRequired: false, setupConfigured: false, registrationOpen: false });
  native.close();
});

test('public registration is disabled and administrator-created sessions are secure', async () => {
  const db = new DatabaseSync(':memory:');
  const status = await call(db, '/api/auth/status');
  assert.deepEqual(await status.json(), { configured: true, registrationReady: true, setupRequired: false, setupConfigured: false, registrationOpen: false });
  const denied = await call(db, '/api/auth/register', { method: 'POST', body: { email: 'public@example.test', password, role: 'admin', setupToken: 'wrong-secret' } });
  assert.equal(denied.status, 403); assert.equal((await denied.json()).code, 'REGISTRATION_DISABLED');
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM web_users WHERE email = ?').get('public@example.test').total, 0);
  const ordinary = await register(db, 'ordinary@example.test');
  assert.equal(ordinary.status, 200);
  const ordinaryData = await ordinary.json();
  assert.equal(ordinaryData.user.role, 'user');
  assert.equal('password_hash' in ordinaryData.user, false);
  assert.equal('passwordHash' in ordinaryData.user, false);
  assert.match(ordinary.headers.get('set-cookie'), /HttpOnly/);
  assert.match(ordinary.headers.get('set-cookie'), /Secure/);
  assert.match(ordinary.headers.get('set-cookie'), /SameSite=Lax/);
  const first = await admin(db);
  assert.equal(first.user.role, 'admin'); assert.equal(first.user.name, BUILTIN_ADMIN.name);
  const session = await call(db, '/api/auth/session', { cookie: first.cookie });
  assert.equal((await session.json()).user.email, BUILTIN_ADMIN.email);
  const duplicate = await register(db, 'ORDINARY@example.test');
  assert.equal(duplicate.status, 409);
  const logout = await call(db, '/api/auth/logout', { method: 'POST', cookie: first.cookie });
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await (await call(db, '/api/auth/session', { cookie: first.cookie })).json()).user, null);
  db.close();
});

test('builtin administrator is seeded once and later password changes persist', async () => {
  const native = new DatabaseSync(':memory:'); const store = accountStore(native); await store.ensure();
  const seeded = await userByEmail(store, BUILTIN_ADMIN.email); assert.equal(seeded.name, BUILTIN_ADMIN.name); assert.equal(seeded.role, 'admin'); assert.equal(seeded.active, 1); assert.equal(seeded.password_hash, BUILTIN_ADMIN.passwordHash); assert.match(seeded.password_hash, /^pbkdf2\$210000\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
  const changed = fixtureHash('ChangedSeed123!'); await updatePassword(store, seeded.id, changed, Date.now());
  await updateProfile(store, seeded.id, '新管理员昵称', Date.now()); await updatePreferences(store, seeded.id, { speed: 1.5 }, Date.now());
  const wrapper = { prepare(sql) { return native.prepare(sql); }, exec(sql) { return native.exec(sql); } };
  await accountStore(wrapper).ensure();
  const persisted = await userByEmail(accountStore(wrapper), BUILTIN_ADMIN.email);
  assert.equal(persisted.password_hash, changed); assert.equal(persisted.name, '新管理员昵称'); assert.equal(persisted.preferences, '{"speed":1.5}');
  assert.equal(native.prepare('SELECT COUNT(*) AS total FROM web_account_bootstrap').get().total, 1);
  native.close();
});

test('builtin administrator preserves an existing admin account on first deployment', async () => {
  const db = new DatabaseSync(':memory:'); for (const statement of SCHEMA) db.exec(statement);
  const old = fixtureHash('OldAdmin123!'), preferences = '{"speed":1.5}', id = crypto.randomUUID(), tokenHash = 'a'.repeat(64); db.prepare('INSERT INTO web_users (id, email, name, password_hash, role, active, preferences, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)').run(id, BUILTIN_ADMIN.email.toUpperCase(), '旧昵称', old, 'admin', preferences, 1, 1);
  db.prepare('INSERT INTO web_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(tokenHash, id, Date.now() + 60_000, 1);
  const store = accountStore(db); await store.ensure(); const seeded = await userByEmail(store, BUILTIN_ADMIN.email);
  assert.equal(seeded.name, '旧昵称'); assert.equal(seeded.role, 'admin'); assert.equal(seeded.password_hash, old); assert.equal(seeded.preferences, preferences);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM web_users WHERE email = ? COLLATE NOCASE').get(BUILTIN_ADMIN.email).total, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM web_account_bootstrap').get().total, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM web_sessions WHERE token_hash = ?').get(tokenHash).total, 1);
  assert.equal((await login(db, BUILTIN_ADMIN.email, 'OldAdmin123!')).status, 200);
  db.close();
});

test('an ordinary account with the builtin email is not overwritten or silently promoted', async () => {
  const db = new DatabaseSync(':memory:'); for (const statement of SCHEMA) db.exec(statement);
  const old = fixtureHash('OldMember123!'), preferences = '{"resume":false}'; db.prepare('INSERT INTO web_users (id, email, name, password_hash, role, active, preferences, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)').run(crypto.randomUUID(), BUILTIN_ADMIN.email.toUpperCase(), '旧昵称', old, 'user', preferences, 1, 1);
  const store = accountStore(db); await store.ensure(); const existing = await userByEmail(store, BUILTIN_ADMIN.email);
  assert.equal(existing.name, '旧昵称'); assert.equal(existing.role, 'user'); assert.equal(existing.password_hash, old); assert.equal(existing.preferences, preferences);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM web_users WHERE email = ? COLLATE NOCASE').get(BUILTIN_ADMIN.email).total, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM web_account_bootstrap').get().total, 0);
  const status = await call(db, '/api/auth/status'); assert.equal(status.status, 200); const data = await status.json(); assert.equal(data.configured, true); assert.equal(data.setupRequired, true); assert.equal(data.bootstrapError, 'BUILTIN_ADMIN_EMAIL_CONFLICT'); assert.match(data.bootstrapMessage, /原账号未修改/);
  const loginResult = await login(db, BUILTIN_ADMIN.email, 'OldMember123!'); assert.equal(loginResult.status, 200); assert.equal((await loginResult.json()).user.role, 'user');
  assert.equal((await call(db, '/api/admin/users', { cookie: cookie(loginResult) })).status, 403);
  db.close();
});

test('admin can search, create, disable, reset, delete and protect the last administrator', async () => {
  const db = new DatabaseSync(':memory:');
  const owner = await admin(db);
  const denied = await call(db, '/api/admin/users');
  assert.equal(denied.status, 401);
  const ordinary = await register(db, 'member@example.test', { name: 'Member' });
  const ordinaryCookie = cookie(ordinary), member = (await ordinary.json()).user;
  assert.equal((await call(db, '/api/admin/users', { cookie: ordinaryCookie })).status, 403);
  assert.equal((await call(db, '/api/admin/users', { method: 'POST', cookie: ordinaryCookie, body: { email: 'forbidden@example.test', name: 'Forbidden', password } })).status, 403);
  const listed = await call(db, '/api/admin/users?q=member', { cookie: owner.cookie });
  assert.equal(listed.status, 200);
  const data = await listed.json();
  assert.equal(data.total, 1); assert.equal(data.items[0].id, member.id); assert.equal('password_hash' in data.items[0], false);
  const created = await call(db, '/api/admin/users', { method: 'POST', cookie: owner.cookie, body: { email: 'created@example.test', name: 'Created', password, role: 'user' } });
  assert.equal(created.status, 201);
  const createdUser = (await created.json()).user;
  const disabled = await call(db, `/api/admin/users/${member.id}`, { method: 'PATCH', cookie: owner.cookie, body: { active: false } });
  assert.equal(disabled.status, 200); assert.equal((await disabled.json()).user.active, false);
  assert.equal((await (await call(db, '/api/auth/session', { cookie: ordinaryCookie })).json()).user, null);
  assert.equal((await login(db, member.email)).status, 403);
  assert.equal((await call(db, `/api/admin/users/${member.id}`, { method: 'PATCH', cookie: owner.cookie, body: { active: true } })).status, 200);
  assert.equal((await call(db, `/api/admin/users/${member.id}/reset-password`, { method: 'POST', cookie: owner.cookie, body: { password: 'ChangedPass123!' } })).status, 200);
  assert.equal((await login(db, member.email)).status, 401);
  assert.equal((await login(db, member.email, 'ChangedPass123!')).status, 200);
  assert.equal((await call(db, `/api/admin/users/${owner.user.id}`, { method: 'PATCH', cookie: owner.cookie, body: { role: 'user' } })).status, 409);
  assert.equal((await call(db, `/api/admin/users/${owner.user.id}`, { method: 'DELETE', cookie: owner.cookie })).status, 409);
  assert.equal((await call(db, `/api/admin/users/${owner.user.id}/reset-password`, { method: 'POST', cookie: owner.cookie, body: { password } })).status, 409);
  const promoted = await call(db, `/api/admin/users/${createdUser.id}`, { method: 'PATCH', cookie: owner.cookie, body: { role: 'admin' } });
  assert.equal(promoted.status, 200);
  assert.equal((await call(db, `/api/admin/users/${createdUser.id}`, { method: 'PATCH', cookie: owner.cookie, body: { role: 'user' } })).status, 200);
  assert.equal((await call(db, `/api/admin/users/${createdUser.id}`, { method: 'DELETE', cookie: owner.cookie })).status, 200);
  assert.equal((await call(db, `/api/admin/users/${createdUser.id}`, { method: 'DELETE', cookie: owner.cookie })).status, 404);
  db.close();
});

test('profile, account preferences and password updates are authenticated and revoke sessions', async () => {
  const db = new DatabaseSync(':memory:');
  const registered = await register(db, 'profile@example.test');
  const sessionCookie = cookie(registered);
  assert.equal((await call(db, '/api/account')).status, 401);
  const updated = await call(db, '/api/account/profile', { method: 'PATCH', cookie: sessionCookie, body: { name: '新昵称' } });
  assert.equal((await updated.json()).user.name, '新昵称');
  const pref = await call(db, '/api/account/preferences', { method: 'PATCH', cookie: sessionCookie, body: { speed: 1.5, autoplay: false, resume: false, rememberSearch: false } });
  assert.deepEqual((await pref.json()).user.preferences, { speed: 1.5, autoplay: false, resume: false, rememberSearch: false });
  const invalid = await call(db, '/api/account/preferences', { method: 'PATCH', cookie: sessionCookie, body: { speed: 99, autoplay: 'false' } });
  assert.deepEqual((await invalid.json()).user.preferences, { speed: 1, autoplay: true, resume: false, rememberSearch: false });
  const old = await login(db, 'profile@example.test'); const oldCookie = cookie(old);
  const wrong = await call(db, '/api/account/password', { method: 'POST', cookie: sessionCookie, body: { currentPassword: 'wrong-password', newPassword: 'DifferentPass123!' } });
  assert.equal(wrong.status, 400);
  const changed = await call(db, '/api/account/password', { method: 'POST', cookie: sessionCookie, body: { currentPassword: password, newPassword: 'DifferentPass123!' } });
  assert.equal(changed.status, 200);
  assert.notEqual(cookie(changed), sessionCookie);
  assert.equal((await (await call(db, '/api/auth/session', { cookie: oldCookie })).json()).user, null);
  assert.equal((await (await call(db, '/api/auth/session', { cookie: cookie(changed) })).json()).user.name, '新昵称');
  assert.equal((await login(db, 'profile@example.test')).status, 401);
  assert.equal((await login(db, 'profile@example.test', 'DifferentPass123!')).status, 200);
  db.close();
});

test('public registration endpoint is disabled for all supported methods', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const get = await call(db, '/api/auth/register'); assert.equal(get.status, 403);
    assert.deepEqual(await get.json(), { error: '公开注册已关闭，请联系管理员添加账号。', code: 'REGISTRATION_DISABLED', registrationOpen: false });
    assert.equal((await call(db, '/api/auth/register', { method: 'HEAD' })).status, 403);
    assert.equal((await call(db, '/api/auth/register', { method: 'PATCH' })).status, 403);
    const post = await call(db, '/api/auth/register', { method: 'POST', body: { email: 'route@example.test', password } }); assert.equal(post.status, 403); assert.equal((await post.json()).code, 'REGISTRATION_DISABLED');
    assert.equal((await call(db, '/api/auth/register/', { method: 'POST', body: { email: 'trailing@example.test', password } })).status, 403);
    const missing = await call(db, '/api/auth/unknown', { method: 'POST' }); assert.equal(missing.status, 404); assert.deepEqual(await missing.json(), { error: '接口不存在。', code: 'NOT_FOUND', method: 'POST', path: '/api/auth/unknown' });
  } finally { db.close(); }
});

test('D1 login rate limiting does not depend on mutation rows or cleanup succeeding', async () => {
  const native = new DatabaseSync(':memory:'); const db = d1Like(native, { noMutationRows: true, failCleanup: true });
  const originalRandom = Math.random, originalWarn = console.warn; Math.random = () => 0; console.warn = () => {};
  try {
    assert.equal((await call(db, '/api/auth/status')).status, 200);
    const first = await register(db, 'd1-first@example.test'); assert.equal(first.status, 200); assert.equal((await first.json()).user.role, 'user');
    const second = await register(db, 'd1-second@example.test'); assert.equal(second.status, 200);
    assert.equal(native.prepare('SELECT count FROM web_auth_attempts').get().count, 2);
  } finally { Math.random = originalRandom; console.warn = originalWarn; native.close(); }
});

test('login rate limit failures and generic status failures expose safe stages', async () => {
  const native = new DatabaseSync(':memory:'); const db = d1Like(native, { failAttemptRead: true, failStatus: true });
  const originalError = console.error; console.error = () => {};
  try {
    const loginFailure = await login(db, 'failure@example.test'); assert.equal(loginFailure.status, 503);
    const data = await loginFailure.json(); assert.equal(data.reason, 'AUTH_RATE_LIMIT_FAILED'); assert.equal(data.stage, 'rate-limit'); assert.equal(data.configured, true); assert.equal(data.registrationReady, false); assert.match(data.error, /账号请求检查/); assert.doesNotMatch(JSON.stringify(data), /private/);
    assert.equal(native.prepare('SELECT COUNT(*) AS total FROM web_users WHERE email = ?').get('failure@example.test').total, 0);
    const status = await call(db, '/api/auth/status'); assert.equal(status.status, 503); const statusData = await status.json(); assert.equal(statusData.reason, 'ACCOUNT_SERVICE_ERROR'); assert.equal(statusData.stage, 'setup-status'); assert.equal(statusData.method, 'GET'); assert.equal(statusData.path, '/api/auth/status'); assert.match(statusData.error, /账号状态查询/); assert.doesNotMatch(JSON.stringify(statusData), /private/);
  } finally { console.error = originalError; native.close(); }
});

test('CSRF, invalid data, rate limits and missing database are handled explicitly', async () => {
  const db = new DatabaseSync(':memory:');
  const csrf = await call(db, '/api/auth/login', { method: 'POST', originHeader: 'https://evil.example', body: { email: 'x@example.test', password } });
  assert.equal(csrf.status, 403); assert.equal((await csrf.json()).code, 'CSRF');
  const downgrade = await call(db, '/api/auth/login', { method: 'POST', originHeader: 'http://web.example', body: { email: 'x@example.test', password } });
  assert.equal(downgrade.status, 403); assert.equal((await downgrade.json()).code, 'CSRF');
  const forwarded = await call(db, '/api/auth/login', { method: 'POST', originHeader: 'https://public.example', headers: { 'X-Forwarded-Host': 'public.example', 'X-Forwarded-Proto': 'https' }, body: { email: 'invalid', password } });
  assert.equal(forwarded.status, 400);
  const forwardedDowngrade = await call(db, '/api/auth/login', { method: 'POST', originHeader: 'http://public.example', headers: { 'X-Forwarded-Host': 'public.example', 'X-Forwarded-Proto': 'https' }, body: { email: 'invalid', password } });
  assert.equal(forwardedDowngrade.status, 403); assert.equal((await forwardedDowngrade.json()).code, 'CSRF');
  const directWithForwarded = await call(db, '/api/auth/login', { method: 'POST', headers: { 'X-Forwarded-Host': 'internal.example', 'X-Forwarded-Proto': 'https' }, body: { email: 'invalid', password } });
  assert.equal(directWithForwarded.status, 400);
  const invalid = await call(db, '/api/auth/login', { method: 'POST', body: { email: 'invalid', password } });
  assert.equal(invalid.status, 400);
  const wrongType = await call(db, '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: { email: 'x@example.test', password } });
  assert.equal(wrongType.status, 415);
  db.exec('DELETE FROM web_auth_attempts');
  for (let index = 0; index < 15; index++) assert.equal((await call(db, '/api/auth/login', { method: 'POST', body: { email: 'invalid', password } })).status, 400);
  const limited = await call(db, '/api/auth/login', { method: 'POST', body: { email: 'invalid', password } });
  assert.equal(limited.status, 429); assert.ok(limited.headers.get('retry-after'));
  const missing = await handleApi(request('/api/auth/session'));
  assert.equal(missing.status, 503); const missingData = await missing.json(); assert.equal(missingData.code, 'ACCOUNT_UNAVAILABLE'); assert.equal(missingData.reason, 'DB_NOT_BOUND'); assert.equal(missingData.registrationReady, false);
  db.close();
});

test('session lookup failure does not make a configured account service unavailable', async () => {
  const native = new DatabaseSync(':memory:');
  const db = { prepare(sql) { if (sql.includes('FROM web_sessions s JOIN web_users u')) throw new Error('session lookup failed'); return native.prepare(sql); }, exec(sql) { return native.exec(sql); } };
  assert.equal((await call(db, '/api/auth/status')).status, 200);
  const previous = console.error; console.error = () => {};
  try {
    const response = await call(db, '/api/auth/session', { cookie: `hg_session=${'a'.repeat(64)}` });
    assert.equal(response.status, 200); const data = await response.json(); assert.equal(data.configured, true); assert.equal(data.user, null); assert.equal(data.sessionRestored, false); assert.match(response.headers.get('set-cookie'), /Max-Age=0/);
    assert.equal((await call(db, '/api/auth/status')).status, 200);
  } finally { console.error = previous; native.close(); }
});

test('status and login validate all account tables before reporting readiness', async () => {
  const db = new DatabaseSync(':memory:');
  assert.equal((await call(db, '/api/auth/status')).status, 200);
  db.exec('DROP TABLE web_auth_attempts');
  const previous = console.error; console.error = () => {};
  try {
    const status = await call(db, '/api/auth/status'); assert.equal(status.status, 503); assert.equal((await status.json()).reason, 'DB_SCHEMA_MISMATCH');
    const loginFailure = await login(db, 'schema@example.test'); assert.equal(loginFailure.status, 503); assert.equal((await loginFailure.json()).reason, 'DB_SCHEMA_MISMATCH');
    assert.equal(db.prepare('SELECT COUNT(*) AS total FROM web_users WHERE email = ?').get('schema@example.test').total, 0);
  } finally { console.error = previous; db.close(); }
});

test('account service distinguishes invalid and failed D1 bindings without exposing internals', async () => {
  const invalid = await handleApi(request('/api/auth/status'), { env: { DB: 'not-a-d1-binding' } });
  assert.equal(invalid.status, 503); const invalidData = await invalid.json(); assert.equal(invalidData.reason, 'DB_INVALID_BINDING'); assert.match(invalidData.error, /不是普通环境变量/);
  const failedDb = { prepare() { return {}; }, batch() { return Promise.reject(new Error('private database detail')); } };
  const previous = console.error; console.error = () => {};
  try {
    const failed = await handleApi(request('/api/auth/status'), { env: { DB: failedDb } });
    assert.equal(failed.status, 503); const failedData = await failed.json(); assert.equal(failedData.reason, 'DB_INIT_FAILED'); assert.match(failedData.error, /迁移/); assert.doesNotMatch(JSON.stringify(failedData), /private database detail/);
  } finally { console.error = previous; }
});
