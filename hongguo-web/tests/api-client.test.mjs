import assert from 'node:assert/strict';
import test from 'node:test';
import { api } from '../src/api.js';

const withFetch = async (fetcher, action) => {
  const previous = globalThis.fetch;
  globalThis.fetch = fetcher;
  try { return await action(); } finally { globalThis.fetch = previous; }
};

test('API client preserves service diagnostics from JSON', async () => {
  await withFetch(async () => new Response(JSON.stringify({ error: '访问密码尚未配置', code: 'ACCOUNT_UNAVAILABLE', reason: 'PASSWORD_NOT_CONFIGURED' }), { status: 503, headers: { 'Content-Type': 'application/json' } }), async () => {
    await assert.rejects(api('auth/status'), error => error.message === '访问密码尚未配置' && error.status === 503 && error.code === 'ACCOUNT_UNAVAILABLE' && error.reason === 'PASSWORD_NOT_CONFIGURED');
  });
});

test('API client preserves method, path and failure stage for auth route diagnostics', async () => {
  await withFetch(async () => new Response(JSON.stringify({ error: '接口不存在。', code: 'NOT_FOUND', method: 'POST', path: '/api/auth/unknown' }), { status: 404, headers: { 'Content-Type': 'application/json' } }), async () => {
    await assert.rejects(api('auth/unknown', { method: 'POST' }), error => error.status === 404 && error.code === 'NOT_FOUND' && error.method === 'POST' && error.path === '/api/auth/unknown');
  });
  await withFetch(async () => new Response(JSON.stringify({ error: '访问服务暂时不可用。', code: 'ACCOUNT_UNAVAILABLE', reason: 'ACCESS_SERVICE_ERROR', stage: 'login' }), { status: 503, headers: { 'Content-Type': 'application/json' } }), async () => {
    await assert.rejects(api('auth/login', { method: 'POST' }), error => error.status === 503 && error.reason === 'ACCESS_SERVICE_ERROR' && error.stage === 'login');
  });
});

test('API client distinguishes missing Functions, HTML failures and network failures', async () => {
  await withFetch(async () => new Response('<html>Not found</html>', { status: 404 }), async () => {
    await assert.rejects(api('auth/session'), error => error.status === 404 && error.code === 'API_NOT_FOUND' && /Pages Functions/.test(error.message));
  });
  await withFetch(async () => new Response('<html>Unavailable</html>', { status: 503 }), async () => {
    await assert.rejects(api('auth/login'), error => error.status === 503 && error.code === 'INVALID_API_RESPONSE' && /部署日志/.test(error.message));
  });
  await withFetch(async () => { throw new TypeError('fetch failed'); }, async () => {
    await assert.rejects(api('auth/session'), error => error.code === 'NETWORK_ERROR' && /网络/.test(error.message));
  });
  await withFetch(async () => { throw new DOMException('aborted', 'AbortError'); }, async () => {
    await assert.rejects(api('catalog'), error => error.name === 'AbortError');
  });
});
