const COOKIE = 'hg_session';
const SESSION = 7 * 24 * 60 * 60;
const WINDOW = 15 * 60 * 1000;
const MAX_ATTEMPTS = 15;
const encoder = new TextEncoder();
const attempts = new Map();
const revoked = new Map();
const ID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function http(message, status = 400, code = 'INVALID_INPUT') { return Object.assign(new Error(message), { status, code }); }

function json(value, status = 200, extra = {}) {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Pragma': 'no-cache', 'X-Content-Type-Options': 'nosniff', ...extra } });
}

function bytes(value) { return encoder.encode(value); }
function hex(value) { return Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2, '0')).join(''); }
function equal(a, b) { if (a.length !== b.length) return false; let difference = 0; for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index); return difference === 0; }
async function digest(value) { return hex(await crypto.subtle.digest('SHA-256', bytes(value))); }

export function accessPassword(options = {}) {
  const env = options.env ?? (typeof process === 'undefined' ? {} : process.env);
  const value = env.SITE_PASSWORD ?? env.WEB_PASSWORD;
  return typeof value === 'string' && value.trim() && value.length <= 256 ? value : '';
}

function unavailable() { return { error: '访问密码尚未配置。请在 Cloudflare Pages 的 Production 环境变量中设置 SITE_PASSWORD，然后重新部署。', code: 'ACCOUNT_UNAVAILABLE', reason: 'PASSWORD_NOT_CONFIGURED', configured: false, registrationReady: false, registrationOpen: false }; }
function status() { return { configured: true, registrationReady: true, registrationOpen: false, setupRequired: false, setupConfigured: true, mode: 'password' }; }

export function sameOrigin(request) {
  const url = new URL(request.url), origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  if (!origin) return true;
  try {
    const given = new URL(origin), forwarded = request.headers.get('x-forwarded-host')?.split(',')[0].trim(), forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
    if (given.host === url.host && given.protocol === url.protocol) return true;
    return !!(forwarded && given.host === forwarded && given.protocol === `${forwardedProto || url.protocol.slice(0, -1)}:`);
  } catch { return false; }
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

function cookieToken(request) {
  const cookie = (request.headers.get('cookie') || '').split(';').map(value => value.trim()).find(value => value.startsWith(`${COOKIE}=`));
  return cookie ? cookie.slice(COOKIE.length + 1) : '';
}

function cookie(request, token = '') {
  const url = new URL(request.url), secure = url.protocol === 'https:' || request.headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https';
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION : 0}${secure ? '; Secure' : ''}`;
}

async function signingKey(password) {
  return crypto.subtle.importKey('raw', bytes(`hongguo-web-access:${password}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function signature(password, value) { return hex(await crypto.subtle.sign('HMAC', await signingKey(password), bytes(value))); }

async function token(password, now = Date.now()) {
  const id = crypto.randomUUID(), expires = Math.floor(now / 1000) + SESSION, value = `v1.${expires}.${id}`;
  return `${value}.${await signature(password, value)}`;
}

async function session(request, password, now = Date.now()) {
  const raw = cookieToken(request), parts = raw.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1' || !/^\d{10,13}$/.test(parts[1]) || !ID.test(parts[2]) || !/^[a-f0-9]{64}$/.test(parts[3])) return null;
  const expires = Number(parts[1]);
  if (!Number.isSafeInteger(expires) || expires <= Math.floor(now / 1000) || expires > Math.floor(now / 1000) + SESSION + 60) return null;
  const expected = await signature(password, `v1.${expires}.${parts[2]}`);
  if (!equal(expected, parts[3]) || (revoked.get(parts[3]) || 0) > now) return null;
  return { id: parts[2], name: '访客', role: 'viewer', active: true };
}

function client(request) { return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'; }

function limit(request, now) {
  const key = client(request), entry = attempts.get(key);
  if (entry && entry.resetAt <= now) attempts.delete(key);
  if (attempts.size >= 1000) { for (const [candidate, value] of attempts) if (value.resetAt <= now) attempts.delete(candidate); if (attempts.size >= 1000) attempts.delete(attempts.keys().next().value); }
  const current = attempts.get(key) || { count: 0, resetAt: now + WINDOW };
  if (current.count >= MAX_ATTEMPTS) { const retry = Math.max(1, Math.ceil((current.resetAt - now) / 1000)); const error = http('尝试次数过多，请稍后再试。', 429, 'RATE_LIMITED'); error.retry = retry; throw error; }
  current.count++; attempts.set(key, current);
  return () => attempts.delete(key);
}

export async function contentAccount(request, options = {}) {
  const password = accessPassword(options);
  if (!password) throw Object.assign(http(unavailable().error, 503, 'ACCOUNT_UNAVAILABLE'), { reason: 'PASSWORD_NOT_CONFIGURED' });
  const user = await session(request, password);
  if (!user) throw http('请先输入访问密码。', 401, 'UNAUTHORIZED');
  return { user };
}

export async function handleAccountApi(request, options = {}) {
  const url = new URL(request.url), path = url.pathname.replace(/\/$/, ''), now = Date.now();
  try {
    if (path === '/api/auth/register') return json({ error: '此版本不提供注册。', code: 'REGISTRATION_DISABLED', registrationOpen: false }, 403);
    if (!['GET', 'HEAD', 'POST'].includes(request.method)) throw http('不支持该请求方式。', 405, 'METHOD_NOT_ALLOWED');
    if (!['GET', 'HEAD'].includes(request.method) && !sameOrigin(request)) throw http('跨站请求被拒绝。', 403, 'CSRF');
    if (path === '/api/auth/status' && ['GET', 'HEAD'].includes(request.method)) return accessPassword(options) ? json(status()) : json(unavailable(), 503);
    if (path === '/api/auth/session' && ['GET', 'HEAD'].includes(request.method)) {
      const password = accessPassword(options);
      if (!password) return json(unavailable(), 503);
      const user = await session(request, password, now);
      return json({ ...status(), user }, 200, cookieToken(request) && !user ? { 'Set-Cookie': cookie(request) } : {});
    }
    if (path === '/api/auth/login' && request.method === 'POST') {
      const password = accessPassword(options);
      if (!password) return json(unavailable(), 503);
      const success = limit(request, now), data = await body(request);
      if (typeof data.password !== 'string' || data.password.length > 256 || !data.password.trim()) throw http('请输入访问密码。');
      if (!equal(await digest(data.password), await digest(password))) throw http('访问密码错误。', 401, 'INVALID_CREDENTIALS');
      success();
      const value = await token(password, now), user = await session(new Request(request.url, { headers: { Cookie: `${COOKIE}=${value}` } }), password, now);
      return json({ user }, 200, { 'Set-Cookie': cookie(request, value) });
    }
    if (path === '/api/auth/logout' && request.method === 'POST') {
      const password = accessPassword(options), raw = cookieToken(request);
      if (password && await session(request, password, now)) {
        for (const [key, expiry] of revoked) if (expiry <= now) revoked.delete(key);
        if (revoked.size >= 1000) revoked.delete(revoked.keys().next().value);
        revoked.set(raw.split('.')[3], Number(raw.split('.')[1]) * 1000);
      }
      return json({ ok: true }, 200, { 'Set-Cookie': cookie(request) });
    }
    return json({ error: '接口不存在。', code: 'NOT_FOUND', method: request.method, path }, 404);
  } catch (error) {
    if (error?.status) return json({ error: error.message, code: error.code, ...(error.retry ? { retry: error.retry } : {}) }, error.status, error.retry ? { 'Retry-After': String(error.retry) } : {});
    console.error('Access API failed', { method: request.method, path }, error);
    return json({ error: '访问服务暂时不可用，请稍后重试。', code: 'ACCOUNT_UNAVAILABLE', reason: 'ACCESS_SERVICE_ERROR', configured: false, registrationReady: false }, 503);
  }
}
