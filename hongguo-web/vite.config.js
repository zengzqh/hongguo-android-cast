import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';
import legacyCss from './scripts/legacy-css.mjs';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { handleApi } from './api/handler.mjs';

function apiMiddleware(env) {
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
      const response = await handleApi(request, { env });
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

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const site = loadEnv(mode, root, 'SITE_'), web = loadEnv(mode, root, 'WEB_');
  const env = { SITE_PASSWORD: site.SITE_PASSWORD, WEB_PASSWORD: web.WEB_PASSWORD };
  return {
    base: './',
    css: { postcss: { plugins: [legacyCss()] } },
    plugins: [
      react(),
      // Android 6 (API 23) ships a WebView around Chrome 52: no ES modules, no optional chaining,
      // no AbortController. The legacy plugin emits a nomodule ES5/SystemJS bundle with core-js
      // polyfills; modern browsers keep the native module bundle.
      legacy({
        targets: ['Chrome >= 52', 'Android >= 6'],
        modernPolyfills: false,
        renderModernChunks: true,
        additionalLegacyPolyfills: ['abortcontroller-polyfill/dist/polyfill-patch-fetch'],
      }),
      apiMiddleware(env),
    ],
    server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
    preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
    build: { target: 'es2020', outDir: 'dist', emptyOutDir: true },
  };
});
