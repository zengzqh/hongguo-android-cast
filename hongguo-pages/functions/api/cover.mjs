// SPDX-License-Identifier: GPL-3.0-only
// Cover image proxy for Cloudflare Functions

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const targetUrl = url.searchParams.get('url');
  
  if (!targetUrl) {
    return new Response('Missing URL', { status: 400 });
  }
  
  try {
    const target = new URL(targetUrl);
    // Only allow known image domains
    const allowed = ['hongguoduanju.com', 'fqnovelpic.com', 'qznovelpic.com', 'byteimg.com', 'fqnovel.com'];
    const host = target.hostname.toLowerCase();
    if (!allowed.some(d => host === d || host.endsWith('.' + d))) {
      return new Response('Domain not allowed', { status: 403 });
    }
    
    const fetcher = context.env.FETCH ? (u, o) => context.env.FETCH(u, o) : fetch;
    const response = await fetcher(targetUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36', Referer: 'https://hongguoduanju.com/' },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000)
    });
    
    if (!response.ok) throw new Error('Image fetch failed');
    
    const contentType = response.headers.get('content-type') || 'image/webp';
    const body = response.body;
    
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*'
      }
    });
  } catch (error) {
    return new Response('Image proxy failed', { status: 502 });
  }
}