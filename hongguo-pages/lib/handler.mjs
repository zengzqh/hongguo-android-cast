// SPDX-License-Identifier: GPL-3.0-only
// Unified handler for Cloudflare Functions

import { appSearch, parseSearch, searchCursor } from './app-search.mjs';
import { appDetail, appPlayback, getAppIdentity, parseAppDetail, parseAppModel, registeredContentKey, clearPlaybackRotation } from './app-playback.mjs';
import { ensureIdentity, identityRow, markIdentity, resetIdentity } from './playback-store.mjs';
import { playbackConfig, refreshPlaybackConfig } from './playback-config.mjs';
import { unwrapToken, wrapToken } from './playback-token.mjs';
import { cencDecrypt, CENC_MAX_DECRYPT } from './cenc.mjs';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Forwarded-For',
  'Access-Control-Max-Age': '86400'
};

function corsHeaders(extra = {}) { return { ...CORS_HEADERS, ...extra }; }

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(headers) } });
}

function errorResponse(message, code = 'INTERNAL_ERROR', status = 500, headers = {}) {
  return jsonResponse({ error: { message, code } }, status, headers);
}

function getUserId(request, env) {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const ip = forwarded.split(',')[0].trim() || 'unknown';
  const ua = request.headers.get('user-agent') || '';
  return btoa(`${ip}:${ua}`).replace(/[+/=]/g, '').slice(0, 32);
}

function parseBody(request) {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return request.json().catch(() => ({}));
  if (contentType.includes('application/x-www-form-urlencoded')) return request.formData().then(fd => Object.fromEntries(fd));
  return Promise.resolve({});
}

async function searchHandler(request, env, fetcher, userId) {
  const url = new URL(request.url);
  const q = url.searchParams.get('q') || url.searchParams.get('query') || '';
  const cursor = url.searchParams.get('cursor') || '';
  const page = Math.min(Math.max(Number(url.searchParams.get('page') || '1'), 1), 50);
  if (!q.trim()) return errorResponse('搜索关键词不能为空', 'INVALID_INPUT', 400);
  try {
    const identity = await getAppIdentity(fetcher, userId, env, AbortSignal.timeout(8000), true);
    const parsedCursor = cursor ? JSON.parse(atob(cursor.replace(/-/g, '+').replace(/_/g, '/'))) : null;
    const result = await appSearch(fetcher, identity.identity, q.trim(), page, parsedCursor, AbortSignal.timeout(10000));
    const encodedCursor = result.cursor ? btoa(JSON.stringify(result.cursor)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '') : null;
    return jsonResponse({ ...result, cursor: encodedCursor });
  } catch (error) {
    return errorResponse(error.message || '搜索失败', error.code || 'SEARCH_FAILED', error.status || 500);
  }
}

async function detailHandler(request, env, fetcher, userId) {
  const url = new URL(request.url);
  const seriesId = url.searchParams.get('series_id') || url.searchParams.get('id') || '';
  if (!/^[1-9]\d{0,29}$/.test(seriesId)) return errorResponse('剧集编号无效', 'INVALID_INPUT', 400);
  try {
    const config = await playbackConfig(fetcher, { signal: AbortSignal.timeout(5000) });
    const result = await appDetail(fetcher, await getAppIdentity(fetcher, userId, env, true), seriesId, config.policy, AbortSignal.timeout(10000));
    return jsonResponse(result);
  } catch (error) {
    return errorResponse(error.message || '获取详情失败', error.code || 'DETAIL_FAILED', error.status || 500);
  }
}

async function playbackHandler(request, env, fetcher, userId) {
  const url = new URL(request.url);
  const vid = url.searchParams.get('vid') || url.searchParams.get('video_id') || '';
  const seriesId = url.searchParams.get('series_id') || '';
  if (!/^v\d+_[A-Za-z0-9_-]{8,128}$/.test(vid)) return errorResponse('分集编号无效', 'INVALID_INPUT', 400);
  try {
    const config = await playbackConfig(fetcher, { signal: AbortSignal.timeout(5000) });
    const result = await appPlayback(fetcher, userId, vid, config.policy, AbortSignal.timeout(15000), true);
    const mediaToken = await wrapToken(env, { 
      url: result.url, 
      contentKey: result.contentKey, 
      codec: result.codec, 
      userAgent: result.userAgent, 
      vid: result.vid, 
      variants: result.variants, 
      width: result.width, 
      height: result.height, 
      quality: result.quality 
    }, 3600);
    // Return format expected by frontend: proxyUrl + mediaToken
    return jsonResponse({ 
      proxyUrl: '/api/media/stream', 
      mediaToken: mediaToken,
      source: result.source || 'app',
      ...(result.variants ? { variants: result.variants } : {})
    });
  } catch (error) {
    return errorResponse(error.message || '获取播放信息失败', error.code || 'PLAYBACK_FAILED', error.status || 500);
  }
}

async function tokenHandler(request, env, fetcher, userId) {
  const body = await parseBody(request);
  const token = body.token || '';
  if (!token) return errorResponse('Token 不能为空', 'INVALID_INPUT', 400);
  try {
    const payload = await unwrapToken(env, token);
    if (!payload || typeof payload !== 'object') return errorResponse('Token 无效或已过期', 'TOKEN_INVALID', 400);
    return jsonResponse(payload);
  } catch (error) {
    return errorResponse(error.message || 'Token 解析失败', 'TOKEN_INVALID', 400);
  }
}

async function cencHandler(request, env, fetcher, userId) {
  const url = new URL(request.url);
  const encUrl = url.searchParams.get('url') || '';
  const key = url.searchParams.get('key') || '';
  const offset = Number(url.searchParams.get('offset') || '0');
  const length = Math.min(Number(url.searchParams.get('length') || CENC_MAX_DECRYPT), CENC_MAX_DECRYPT);
  if (!encUrl || !publicHttpsUrl(encUrl)) return errorResponse('加密视频地址无效', 'INVALID_INPUT', 400);
  if (!key || !/^[0-9a-f]{32}$/i.test(key)) return errorResponse('解密密钥无效', 'INVALID_INPUT', 400);
  try {
    const rangeHeader = request.headers.get('range');
    const result = await cencDecrypt(encUrl, key, offset, length, rangeHeader);
    const headers = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', ...corsHeaders() };
    if (result.contentLength) headers['Content-Length'] = String(result.contentLength);
    if (result.contentRange) headers['Content-Range'] = result.contentRange;
    return new Response(result.body, { status: result.status, headers });
  } catch (error) {
    return errorResponse(error.message || 'CENC 解密失败', error.code || 'CENC_FAILED', error.status || 500);
  }
}

async function identityHandler(request, env, fetcher, userId) {
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || '';
  try {
    switch (action) {
      case 'get': {
        const identity = await identityRow(userId, env);
        return jsonResponse(identity ? { identity } : {});
      }
      case 'reset': {
        await resetIdentity(userId, env);
        return jsonResponse({ success: true });
      }
      case 'rotate': {
        clearPlaybackRotation(userId);
        await resetIdentity(userId, env);
        const identity = await ensureIdentity(userId, async () => {
          const { registerDevice } = await import('./app-playback.mjs');
          return registerDevice(fetcher, AbortSignal.timeout(8000), true);
        }, env);
        return jsonResponse({ success: true, identity: identity.identity });
      }
      default:
        return errorResponse('未知操作', 'INVALID_INPUT', 400);
    }
  } catch (error) {
    return errorResponse(error.message || '身份操作失败', error.code || 'IDENTITY_FAILED', error.status || 500);
  }
}

async function configHandler(request, env, fetcher, userId) {
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || '';
  try {
    switch (action) {
      case 'get': {
        const config = await playbackConfig(fetcher, { signal: AbortSignal.timeout(5000) });
        return jsonResponse(config);
      }
      case 'refresh': {
        const config = await refreshPlaybackConfig(fetcher, { signal: AbortSignal.timeout(5000) });
        return jsonResponse(config);
      }
      default:
        return errorResponse('未知操作', 'INVALID_INPUT', 400);
    }
  } catch (error) {
    return errorResponse(error.message || '配置操作失败', error.code || 'CONFIG_FAILED', error.status || 500);
  }
}

function publicHttpsUrl(url, maxLen = 4096) {
  if (typeof url !== 'string' || !url.length || url.length > maxLen) return false;
  try { const u = new URL(url); return u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash && ['fqnovel.com', 'snssdk.com'].some(d => u.hostname === d || u.hostname.endsWith('.' + d)); } catch { return false; }
}

const ROUTES = [
  { method: 'GET', path: '/api/search', handler: searchHandler },
  { method: 'GET', path: '/api/detail', handler: detailHandler },
  { method: 'GET', path: '/api/playback', handler: playbackHandler },
  { method: 'POST', path: '/api/token', handler: tokenHandler },
  { method: 'GET', path: '/api/cenc', handler: cencHandler },
  { method: 'GET', path: '/api/identity', handler: identityHandler },
  { method: 'GET', path: '/api/config', handler: configHandler },
  { method: 'DELETE', path: '/api/playback/identity', handler: (req, env, fetcher, userId) => identityHandler(new Request(req.url.replace('/playback/identity', '/identity?action=reset'), { method: 'GET' }), env, fetcher, userId) },
  { method: 'GET', path: '/api/playback/config', handler: (req, env, fetcher, userId) => configHandler(new Request(req.url.replace('/playback/config', '/config?action=refresh'), { method: 'GET' }), env, fetcher, userId) },
];

export async function handler(request, env, fetcher) {
  const url = new URL(request.url);
  const userId = getUserId(request, env);
  
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders() });
  
  for (const route of ROUTES) {
    if (request.method === route.method && url.pathname === route.path) {
      try {
        return await route.handler(request, env, fetcher, userId);
      } catch (error) {
        return errorResponse(error.message || '处理请求时发生错误', 'HANDLER_ERROR', 500);
      }
    }
  }
  
  return errorResponse('接口不存在', 'NOT_FOUND', 404);
}

export { searchHandler, detailHandler, playbackHandler, tokenHandler, cencHandler, identityHandler, configHandler };