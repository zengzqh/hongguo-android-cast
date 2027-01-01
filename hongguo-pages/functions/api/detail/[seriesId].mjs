// SPDX-License-Identifier: GPL-3.0-only
// Detail endpoint with path parameter for Cloudflare Functions

import { handler } from '../../../lib/handler.mjs';

export async function onRequest(context) {
  const seriesId = context.params?.seriesId;
  if (!seriesId) return new Response(JSON.stringify({ error: { message: '缺少剧集 ID', code: 'INVALID_INPUT' } }), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  
  // Rewrite URL to include seriesId as query param for handler
  const url = new URL(context.request.url);
  url.searchParams.set('series_id', seriesId);
  const request = new Request(url, context.request);
  
  return handler(request, context.env, context.env.FETCH ? (u, o) => context.env.FETCH(u, o) : fetch);
}