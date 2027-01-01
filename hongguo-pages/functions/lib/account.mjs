export const ACCESS_PASSWORD = globalThis.ACCESS_PASSWORD || '';

export function accessPassword(options) {
  return typeof options?.accessPassword === 'string' ? options.accessPassword : ACCESS_PASSWORD;
}

export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const url = new URL(request.url);
    return origin === `${url.protocol}//${url.host}`;
  } catch {
    return false;
  }
}

export async function contentAccount(request, options) {
  const password = accessPassword(options);
  if (!password) throw new Error('访问密码未配置');
  return { user: { id: 'web-user', password }, background: options.waitUntil };
}

export async function handleAccountApi(request, options) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');
  const password = accessPassword(options);

  if (path === '/api/auth/login' && request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const inputPassword = body.password || '';
    if (inputPassword === password) {
      return new Response(JSON.stringify({ user: { id: 'web-user' } }), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
      });
    }
    return new Response(JSON.stringify({ error: '密码错误', code: 'INVALID_PASSWORD' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  }

  if (path === '/api/auth/logout' && request.method === 'POST') {
    return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  if (path === '/api/auth/status' && request.method === 'GET') {
    return new Response(JSON.stringify({ configured: true }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  if (path === '/api/auth/session' && request.method === 'GET') {
    return new Response(JSON.stringify({ user: { id: 'web-user' } }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  return new Response(JSON.stringify({ error: '接口不存在' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
}