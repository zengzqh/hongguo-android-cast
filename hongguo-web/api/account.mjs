import { accountStore, activeAdmins, attempt, createSession, createUser, deleteUser, getSession, listUsers, recordLogin, revokeSession, revokeSessions, setUser, updatePassword, updatePreferences, updateProfile, userByEmail, userById } from './account-store.mjs';

const COOKIE = 'hg_session';
const SESSION = 7 * 24 * 60 * 60 * 1000;
const WINDOW = 15 * 60 * 1000;
const ITERATIONS = 210_000;
const encoder = new TextEncoder();
const PUBLIC_FIELDS = ['id', 'email', 'name', 'role', 'active', 'created_at', 'updated_at', 'last_login_at'];
const DEFAULTS = { autoplay: true, speed: 1, resume: true, rememberSearch: true };
const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const STAGES = { request: '账号请求', 'database-binding': '数据库绑定', 'database-init': '数据库初始化', 'account-schema': '账号表结构', 'setup-status': '账号状态查询', 'session-lookup': '会话查询', registration: '注册', login: '登录', logout: '退出登录', account: '账号操作', admin: '管理后台', route: '接口路由' };

function http(message, status = 400, code = 'INVALID_INPUT') { return Object.assign(new Error(message), { status, code }); }

function json(value, status = 200, extra = {}) {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Pragma': 'no-cache', 'X-Content-Type-Options': 'nosniff', ...extra } });
}

function bytes(value) { return encoder.encode(value); }
function hex(value) { return Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2, '0')).join(''); }
function random(length = 32) { const data = new Uint8Array(length); crypto.getRandomValues(data); return hex(data); }
async function digest(value) { return hex(await crypto.subtle.digest('SHA-256', bytes(value))); }

function equal(a, b) { const length = Math.max(a.length, b.length); let difference = a.length ^ b.length; for (let i = 0; i < length; i++) difference |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return difference === 0; }

async function hash(password, salt = random(16)) {
  const key = await crypto.subtle.importKey('raw', bytes(password), 'PBKDF2', false, ['deriveBits']);
  const value = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes(salt), iterations: ITERATIONS, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$${ITERATIONS}$${salt}$${hex(value)}`;
}

async function verify(password, stored) {
  if (typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2' || parts[1] !== String(ITERATIONS) || !/^[a-f0-9]{32}$/.test(parts[2]) || !/^[a-f0-9]{64}$/.test(parts[3])) return false;
  return equal(await hash(password, parts[2]), stored);
}

function preferences(value) {
  let input = value;
  if (typeof input === 'string') { try { input = JSON.parse(input); } catch { input = {}; } }
  if (!input || typeof input !== 'object' || Array.isArray(input)) input = {};
  return { autoplay: typeof input.autoplay === 'boolean' ? input.autoplay : DEFAULTS.autoplay, speed: SPEEDS.includes(input.speed) ? input.speed : DEFAULTS.speed,
    resume: typeof input.resume === 'boolean' ? input.resume : DEFAULTS.resume, rememberSearch: typeof input.rememberSearch === 'boolean' ? input.rememberSearch : DEFAULTS.rememberSearch };
}

function publicUser(row) {
  if (!row) return null;
  const result = Object.fromEntries(PUBLIC_FIELDS.filter(field => field in row).map(field => [field, row[field]]));
  if ('active' in result) result.active = Boolean(result.active);
  if ('preferences' in row) result.preferences = preferences(row.preferences);
  return result;
}

function cookieToken(request) {
  const cookie = (request.headers.get('cookie') || '').split(';').map(value => value.trim()).find(value => value.startsWith(`${COOKIE}=`));
  if (!cookie) return '';
  const value = cookie.slice(COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : '';
}

function cookie(request, token = '') {
  const url = new URL(request.url);
  const secure = url.protocol === 'https:' || request.headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https';
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? Math.floor(SESSION / 1000) : 0}${secure ? '; Secure' : ''}`;
}

export function sameOrigin(request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  if (!origin) return true;
  try { const given = new URL(origin); const forwarded = request.headers.get('x-forwarded-host')?.split(',')[0].trim(); const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim(); return given.host === url.host || !!(forwarded && given.host === forwarded && (!forwardedProto || given.protocol === `${forwardedProto}:`)); } catch { return false; }
}

async function body(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw http('请求格式无效，请使用 JSON。', 415, 'INVALID_CONTENT_TYPE');
  if (Number(request.headers.get('content-length') || 0) > 16_384) throw http('请求内容过大。', 413, 'PAYLOAD_TOO_LARGE');
  const reader = request.body?.getReader();
  if (!reader) throw http('请求内容无效。');
  const chunks = []; let size = 0;
  try { while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 16_384) { await reader.cancel().catch(() => {}); throw http('请求内容过大。', 413, 'PAYLOAD_TOO_LARGE'); } chunks.push(value); } } finally { reader.releaseLock(); }
  const result = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  try { const value = JSON.parse(new TextDecoder().decode(result)); if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(); return value; }
  catch { throw http('请求内容不是有效的 JSON。'); }
}

function email(value) {
  if (typeof value !== 'string') throw http('请输入有效的邮箱地址。');
  const normalized = value.trim().toLowerCase();
  if (normalized.length > 254 || /[\u0000-\u001f\u007f]/.test(normalized) || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(normalized)) throw http('请输入有效的邮箱地址。');
  return normalized;
}

function name(value, fallback = '') {
  if (value === undefined || value === null || value === '') value = Array.from(fallback).slice(0, 32).join('');
  if (typeof value !== 'string') throw http('昵称格式无效。');
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (!normalized || normalized.length > 32 || /[\u0000-\u001f\u007f]/.test(normalized)) throw http('昵称需为 1 至 32 个字符。');
  return normalized;
}

function password(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128 || !value.trim()) throw http('密码需为 8 至 128 个字符。');
  return value;
}

function role(value) { if (!['user', 'admin'].includes(value)) throw http('用户角色无效。'); return value; }

function id(value) { if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value || '')) throw http('用户编号无效。'); return value.toLowerCase(); }

async function current(store, request, now) {
  const token = cookieToken(request);
  if (!token) return { user: null, token: '' };
  return { user: await getSession(store, await digest(token), now), token };
}

function requireUser(user) { if (!user) throw http('请先登录。', 401, 'UNAUTHORIZED'); if (!user.active) throw http('账号已停用，请联系管理员。', 403, 'ACCOUNT_DISABLED'); }
function requireAdmin(user) { requireUser(user); if (user.role !== 'admin') throw http('只有管理员可以访问此页面。', 403, 'FORBIDDEN'); }

function validDatabase(database) { return database && typeof database.prepare === 'function' && (typeof database.batch === 'function' || typeof database.exec === 'function'); }
function databaseError(reason) {
  if (reason === 'DB_NOT_BOUND') return { error: '账号服务尚未配置，请在 Cloudflare Pages 的 Production 绑定 D1 数据库（变量名 DB），然后重新部署。', code: 'ACCOUNT_UNAVAILABLE', reason, configured: false, registrationReady: false };
  if (reason === 'DB_INVALID_BINDING') return { error: 'D1 绑定无效，请确认 DB 是 D1 数据库绑定，不是普通环境变量。', code: 'ACCOUNT_UNAVAILABLE', reason, configured: false, registrationReady: false };
  if (reason === 'DB_SCHEMA_MISMATCH') return { error: '账号数据库结构不完整，请检查 D1 迁移或旧表结构后重试。', code: 'ACCOUNT_UNAVAILABLE', reason, configured: false, registrationReady: false };
  return { error: '账号数据库初始化失败，请检查 D1 绑定及数据库迁移后重试。', code: 'ACCOUNT_UNAVAILABLE', reason, configured: false, registrationReady: false };
}

async function validateAccountSchema(store) {
  try {
    await store.query('SELECT u.id, u.email, u.name, u.password_hash, u.role, u.active, u.preferences, u.created_at, u.updated_at, u.last_login_at, s.token_hash, s.user_id, s.expires_at, s.created_at, a.key, a.count, a.reset_at FROM web_users u LEFT JOIN web_sessions s ON 0 LEFT JOIN web_auth_attempts a ON 0 LIMIT 0').all();
    return true;
  } catch (error) { console.error('Account schema validation failed', error); return false; }
}

export async function contentAccount(request, options = {}) {
  if (!cookieToken(request)) throw http('请先登录。', 401, 'UNAUTHORIZED');
  const database = typeof options.getDb === 'function' ? await options.getDb() : options.db || options.env?.DB;
  if (!database) throw http(databaseError('DB_NOT_BOUND').error, 503, 'ACCOUNT_UNAVAILABLE');
  if (!validDatabase(database)) throw http(databaseError('DB_INVALID_BINDING').error, 503, 'ACCOUNT_UNAVAILABLE');
  const store = accountStore(database);
  try { await store.ensure(); } catch { throw http(databaseError('DB_INIT_FAILED').error, 503, 'ACCOUNT_UNAVAILABLE'); }
  const session = await current(store, request, Date.now());
  requireUser(session.user);
  return { user: session.user, store };
}

function client(request) { return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'; }

async function limit(store, request, key, maximum, now) {
  let value;
  try {
    value = await attempt(store, await digest(`${key}:${client(request)}`), now, WINDOW);
    if (value?.count == null || value?.reset_at == null || !Number.isFinite(Number(value.count)) || !Number.isFinite(Number(value.reset_at))) throw new Error('Account rate limit row missing');
  } catch (error) {
    console.error('Account rate limit query failed', { operation: key, method: request.method, path: new URL(request.url).pathname }, error);
    const failure = http('账号请求检查暂时不可用，请稍后重试或查看 Pages Functions 日志。', 503, 'ACCOUNT_UNAVAILABLE');
    Object.assign(failure, { reason: 'AUTH_RATE_LIMIT_FAILED', stage: 'rate-limit', configured: true, registrationReady: false }); throw failure;
  }
  if (Number(value.count) > maximum) { const retry = Math.max(1, Math.ceil((Number(value.reset_at) - now) / 1000)); const error = http('操作过于频繁，请稍后重试。', 429, 'RATE_LIMITED'); error.retry = retry; throw error; }
}

async function sessionReply(store, request, user, now, existing = '') {
  if (existing) await revokeSession(store, await digest(existing));
  const token = random();
  await createSession(store, await digest(token), user.id, now, SESSION);
  return json({ user: publicUser(user) }, 200, { 'Set-Cookie': cookie(request, token) });
}

async function setupStatus(store, setupToken) {
  const admins = await activeAdmins(store);
  return { setupRequired: admins === 0, setupConfigured: typeof setupToken === 'string' && setupToken.length >= 16 };
}

async function register(store, request, setupToken, now) {
  await limit(store, request, 'register', 12, now);
  const data = await body(request);
  const address = email(data.email), display = name(data.name, address.split('@')[0]), pass = password(data.password);
  const adminToken = typeof data.setupToken === 'string' ? data.setupToken.trim() : '';
  let userRole = 'user';
  if (adminToken) {
    if (!setupToken || setupToken.length < 16 || !equal(await digest(adminToken), await digest(setupToken))) throw http('管理员初始化密钥无效。', 403, 'INVALID_SETUP_TOKEN');
    if (await activeAdmins(store)) throw http('管理员已初始化，请使用普通注册。', 409, 'ALREADY_INITIALIZED');
    userRole = 'admin';
  }
  const user = { id: crypto.randomUUID(), email: address, name: display, passwordHash: await hash(pass), role: userRole, bootstrap: Boolean(adminToken), now };
  if (!await createUser(store, user)) {
    if (adminToken && await activeAdmins(store)) throw http('管理员已初始化，请使用普通注册。', 409, 'ALREADY_INITIALIZED');
    throw http('该邮箱已被注册。', 409, 'EMAIL_EXISTS');
  }
  await recordLogin(store, user.id, now);
  return sessionReply(store, request, await userById(store, user.id), now);
}

async function login(store, request, now) {
  await limit(store, request, 'login', 15, now);
  const data = await body(request), address = email(data.email), pass = password(data.password);
  const user = await userByEmail(store, address);
  const valid = await verify(pass, user?.password_hash || 'pbkdf2$210000$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000');
  if (!user || !valid) throw http('邮箱或密码错误。', 401, 'INVALID_CREDENTIALS');
  if (!user.active) throw http('账号已停用，请联系管理员。', 403, 'ACCOUNT_DISABLED');
  await recordLogin(store, user.id, now);
  const existing = cookieToken(request);
  return sessionReply(store, request, await userById(store, user.id), now, existing);
}

async function patchUser(store, currentUser, target, data, now) {
  if (target.id === currentUser.id && (data.role === 'user' || data.active === false)) throw http('不能停用或降级当前登录的管理员。', 409, 'SELF_CHANGE');
  const values = {};
  if (data.role !== undefined) values.role = role(data.role);
  if (data.active !== undefined) { if (typeof data.active !== 'boolean') throw http('用户状态无效。'); values.active = data.active; }
  if (!Object.keys(values).length) throw http('未提供需要修改的内容。');
  if (!await setUser(store, target.id, values, now)) throw http('至少需要保留一位启用中的管理员。', 409, 'LAST_ADMIN');
  if (values.active === false || values.role === 'user') await revokeSessions(store, target.id);
  return json({ user: publicUser(await userById(store, target.id)) });
}

export async function handleAccountApi(request, options = {}) {
  const url = new URL(request.url), path = url.pathname.replace(/\/$/, ''), now = Date.now(); let stage = 'request';
  try {
    if (path === '/api/auth/register' && request.method !== 'POST') return json({ error: '注册接口仅支持 POST；请打开网页 /#register，通过注册表单提交。', code: 'METHOD_NOT_ALLOWED', method: request.method, path }, 405, { Allow: 'POST' });
    if (!['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'].includes(request.method)) throw http('不支持该请求方式。', 405, 'METHOD_NOT_ALLOWED');
    if (!['GET', 'HEAD'].includes(request.method) && !sameOrigin(request)) throw http('跨站请求被拒绝。', 403, 'CSRF');
    stage = 'database-binding';
    const database = typeof options.getDb === 'function' ? await options.getDb() : options.db || options.env?.DB;
    const setupToken = options.setupToken ?? options.env?.ADMIN_SETUP_TOKEN ?? '';
    if (!database) return json(databaseError('DB_NOT_BOUND'), 503);
    if (!validDatabase(database)) return json(databaseError('DB_INVALID_BINDING'), 503);
    const store = accountStore(database);
    stage = 'database-init';
    try { await store.ensure(); } catch (error) { console.error('Account database initialization failed', error); return json(databaseError('DB_INIT_FAILED'), 503); }
    stage = 'account-schema';
    if (path === '/api/auth/status' && ['GET', 'HEAD'].includes(request.method)) { if (!await validateAccountSchema(store)) return json(databaseError('DB_SCHEMA_MISMATCH'), 503); stage = 'setup-status'; return json({ configured: true, registrationReady: true, ...await setupStatus(store, setupToken) }); }
    if (path === '/api/auth/session' && ['GET', 'HEAD'].includes(request.method)) {
      if (!await validateAccountSchema(store)) return json(databaseError('DB_SCHEMA_MISMATCH'), 503);
      stage = 'setup-status'; const status = await setupStatus(store, setupToken), token = cookieToken(request);
      let session = { user: null, token: '' };
      if (token) {
        stage = 'session-lookup';
        try { session = await current(store, request, now); }
        catch (error) { console.error('Account session lookup failed', error); return json({ configured: true, registrationReady: true, user: null, ...status, sessionRestored: false }, 200, { 'Set-Cookie': cookie(request) }); }
      }
      return json({ configured: true, registrationReady: true, user: publicUser(session.user), ...status }, 200, token && !session.user ? { 'Set-Cookie': cookie(request) } : {});
    }
    if (path === '/api/auth/register' && request.method === 'POST') { if (!await validateAccountSchema(store)) return json(databaseError('DB_SCHEMA_MISMATCH'), 503); stage = 'registration'; return await register(store, request, setupToken, now); }
    if (path === '/api/auth/login' && request.method === 'POST') { if (!await validateAccountSchema(store)) return json(databaseError('DB_SCHEMA_MISMATCH'), 503); stage = 'login'; return await login(store, request, now); }
    if (path === '/api/auth/logout' && request.method === 'POST') { stage = 'logout'; const session = await current(store, request, now); if (session.token) await revokeSession(store, await digest(session.token)); return json({ ok: true }, 200, { 'Set-Cookie': cookie(request) }); }
    if (path === '/api/account' || path.startsWith('/api/account/')) {
      stage = 'account'; const session = await current(store, request, now); requireUser(session.user);
      if (path === '/api/account' && request.method === 'GET') return json({ user: publicUser(session.user) });
      if (path === '/api/account/profile' && request.method === 'PATCH') { const data = await body(request); await updateProfile(store, session.user.id, name(data.name), now); return json({ user: publicUser(await userById(store, session.user.id)) }); }
      if (path === '/api/account/preferences' && request.method === 'PATCH') { const data = await body(request); const value = preferences({ ...preferences(session.user.preferences), ...data }); await updatePreferences(store, session.user.id, value, now); return json({ user: publicUser(await userById(store, session.user.id)) }); }
      if (path === '/api/account/password' && request.method === 'POST') { const data = await body(request), next = password(data.newPassword); if (!await verify(typeof data.currentPassword === 'string' ? data.currentPassword : '', session.user.password_hash)) throw http('当前密码不正确。', 400, 'INVALID_PASSWORD'); await updatePassword(store, session.user.id, await hash(next), now); return sessionReply(store, request, await userById(store, session.user.id), now); }
      throw http('接口不存在。', 404, 'NOT_FOUND');
    }
    if (path === '/api/admin' || path.startsWith('/api/admin/')) {
      stage = 'admin'; const session = await current(store, request, now); requireAdmin(session.user);
      if (path === '/api/admin/users' && request.method === 'GET') {
        const search = (url.searchParams.get('q') || '').trim(); if (search.length > 100) throw http('搜索词不能超过 100 字。');
        const raw = url.searchParams.get('page') || '1'; if (!/^[1-9]\d{0,3}$/.test(raw) || Number(raw) > 1000) throw http('页码无效。');
        const page = Number(raw), limit = 20, data = await listUsers(store, search, (page - 1) * limit, limit);
        return json({ items: data.items.map(publicUser), total: data.total, page, totalPages: Math.max(1, Math.ceil(data.total / limit)), stats: data.stats });
      }
      if (path === '/api/admin/users' && request.method === 'POST') { const data = await body(request), address = email(data.email), display = name(data.name, address.split('@')[0]), pass = password(data.password), userRole = role(data.role || 'user'); const user = { id: crypto.randomUUID(), email: address, name: display, passwordHash: await hash(pass), role: userRole, now }; if (!await createUser(store, user)) throw http('该邮箱已被注册。', 409, 'EMAIL_EXISTS'); return json({ user: publicUser(await userById(store, user.id)) }, 201); }
      const match = /^\/api\/admin\/users\/([^/]+)(?:\/(reset-password))?$/.exec(path);
      if (match) {
        const target = await userById(store, id(match[1])); if (!target) throw http('用户不存在。', 404, 'NOT_FOUND');
        if (match[2] === 'reset-password' && request.method === 'POST') { if (target.id === session.user.id) throw http('请在设置中修改自己的密码。', 409, 'SELF_CHANGE'); const data = await body(request); await updatePassword(store, target.id, await hash(password(data.password)), now); return json({ ok: true }); }
        if (!match[2] && request.method === 'PATCH') return patchUser(store, session.user, target, await body(request), now);
        if (!match[2] && request.method === 'DELETE') { if (target.id === session.user.id) throw http('不能删除当前登录的管理员。', 409, 'SELF_CHANGE'); if (!await deleteUser(store, target.id)) throw http('至少需要保留一位启用中的管理员。', 409, 'LAST_ADMIN'); return json({ ok: true }); }
      }
      throw http('接口不存在。', 404, 'NOT_FOUND');
    }
    stage = 'route'; return json({ error: '接口不存在。', code: 'NOT_FOUND', method: request.method, path }, 404);
  } catch (error) {
    if (error?.status) return json({ error: error.message, code: error.code, ...(error.reason ? { reason: error.reason } : {}), ...(error.stage ? { stage: error.stage, method: request.method, path } : {}), ...(error.configured !== undefined ? { configured: error.configured } : {}), ...(error.registrationReady !== undefined ? { registrationReady: error.registrationReady } : {}) }, error.status, error.retry ? { 'Retry-After': String(error.retry) } : {});
    console.error('Account API failed', { method: request.method, path, stage }, error);
    return json({ error: `账号服务暂时不可用（${STAGES[stage] || stage}），请检查 D1 绑定及 Pages Functions 日志。`, code: 'ACCOUNT_UNAVAILABLE', reason: 'ACCOUNT_SERVICE_ERROR', configured: false, registrationReady: false, stage, method: request.method, path }, 503);
  }
}
