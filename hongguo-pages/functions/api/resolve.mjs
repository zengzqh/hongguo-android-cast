// SPDX-License-Identifier: GPL-3.0-only
// Resolve share URL to series ID for Cloudflare Functions

import { handler } from '../../../lib/handler.mjs';
import { seriesIdFromInput } from '../../../lib/official.mjs';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const shareUrl = url.searchParams.get('url');
  
  if (!shareUrl) {
    return new Response(JSON.stringify({ error: { message: '缺少分享链接', code: 'INVALID_INPUT' } }), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  
  try {
    const seriesId = seriesIdFromInput(shareUrl);
    if (seriesId) {
      return new Response(JSON.stringify({ seriesId }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    }
    return new Response(JSON.stringify({ error: { message: '无法识别该分享链接', code: 'RESOLVE_FAILED' } }), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  } catch (error) {
    return new Response(JSON.stringify({ error: { message: '解析失败', code: 'RESOLVE_FAILED' } }), { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
}