// SPDX-License-Identifier: GPL-3.0-only
// Catalog endpoint for Cloudflare Functions (official website catalog)

import { handler } from '../../../lib/handler.mjs';
import { parseCatalog } from '../../../lib/official.mjs';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const category = url.searchParams.get('category') || 'real-drama';
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
  const genre = url.searchParams.get('genre') || '';
  
  try {
    // Use the official website catalog API
    const baseUrl = 'https://hongguoduanju.com';
    const catMap = {
      'real-drama': 'real-drama',
      'comic-drama': 'comic-drama', 
      'ai-drama': 'ai-drama',
      'hot-drama': 'hot-drama',
      'hot-real-drama': 'hot-real-drama',
      'hot-comic-drama': 'hot-comic-drama',
      'hot-ai-drama': 'hot-ai-drama'
    };
    
    const catPath = catMap[category] || category;
    const apiUrl = `${baseUrl}/${catPath}?page=${page}${genre ? '&genre=' + encodeURIComponent(genre) : ''}`;
    
    const fetcher = context.env.FETCH ? (u, o) => context.env.FETCH(u, o) : fetch;
    const response = await fetcher(apiUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36', Accept: 'text/html' },
      signal: AbortSignal.timeout(10000)
    });
    
    if (!response.ok) throw new Error('Catalog fetch failed');
    const html = await response.text();
    const data = parseCatalog(html, { category, page, genre });
    
    return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
  } catch (error) {
    return new Response(JSON.stringify({ error: { message: '获取分类列表失败', code: 'CATALOG_FAILED' } }), { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
  }
}