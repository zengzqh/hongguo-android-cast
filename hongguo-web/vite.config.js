import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { Readable } from 'node:stream';
import { handleApi } from './api/handler.mjs';

function apiMiddleware() {
  const middleware = async (req, res, next) => {
    if (!req.url?.startsWith('/api/')) return next();
    try {
      const forwardedHost = req.headers['x-forwarded-host'];
      const forwardedProto = req.headers['x-forwarded-proto'];
      const host = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost)?.split(',')[0].trim() || req.headers.host || 'localhost';
      const protocol = (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto)?.split(',')[0].trim() === 'https' ? 'https' : 'http';
      const origin = `${protocol}://${host}`;
      const request = new Request(new URL(req.url, origin), {
        method: req.method,
        headers: req.headers,
        ...(req.method === 'GET' || req.method === 'HEAD' ? {} : { body: Readable.toWeb(req), duplex: 'half' }),
      });
      const response = await handleApi(request, { getDb: async () => (await import('./api/local-store.mjs')).localDatabase(), setupToken: process.env.ADMIN_SETUP_TOKEN });
      res.statusCode = response.status;
      response.headers.forEach((value, key) => res.setHeader(key, value));
      if (req.method === 'HEAD' || !response.body) return res.end();
      const body = Readable.fromWeb(response.body);
      body.on('error', () => res.destroy());
      res.on('close', () => body.destroy());
      body.pipe(res);
    } catch (error) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: error?.message || '服务暂不可用' }));
    }
  };
  return {
    name: 'hongguo-api',
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), apiMiddleware()],
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: { target: 'es2020', outDir: 'dist', emptyOutDir: true },
});
