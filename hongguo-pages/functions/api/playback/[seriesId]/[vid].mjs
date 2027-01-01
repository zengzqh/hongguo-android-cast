// SPDX-License-Identifier: GPL-3.0-only
// Playback endpoint with path parameters for Cloudflare Functions

import { handler } from '../../../../lib/handler.mjs';

export async function onRequest(context) {
  const seriesId = context.params?.seriesId;
  const vid = context.params?.vid;
  if (!seriesId || !vid) return new Response(JSON.stringify({ error: { message: '缺少剧集 ID 或分集 ID', code: 'INVALID_INPUT' } }), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  
  // Rewrite URL to include path params as query params for handler
  const url = new URL(context.request.url);
  url.searchParams.set('series_id', seriesId);
  url.searchParams.set('vid', vid);
  const request = new Request(url, context.request);
  
  return handler(request, context.env, context.env.FETCH ? (u, o) => context.env.FETCH(u, o) : fetch);
}