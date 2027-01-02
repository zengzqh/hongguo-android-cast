// Runs the built site in two modes to cover old WebViews (Android 6 / Chrome 52) without a device:
//   legacy: the nomodule ES5/SystemJS bundle runs (module scripts removed) and the layout fallbacks
//           are active (grid, aspect-ratio and flex gap are reported as unsupported);
//   modern: the native module bundle with the normal CSS.
// Both modes must log in, render the discover grid as 6 + 1 posters and keep posters in a row the
// same width and inside the visible area.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { preview } from 'vite';
import { chromium as browser } from 'playwright-core';
import chromium from '@sparticuz/chromium';

const password = 'LegacyPass123!';
process.env.SITE_PASSWORD = password;
const items = Array.from({ length: 7 }, (_, index) => ({
  seriesId: String(1234567890 + index), title: `兼容测试剧${index + 1}`, coverUrl: '', episodeCount: 2,
  episodeLabel: '全 2 集', tags: ['都市'], description: '兼容性测试数据。',
}));
const server = await preview({ preview: { host: '127.0.0.1', port: 4181, strictPort: true } });
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const screenshots = path.join(process.env.TMPDIR || '/tmp', 'hongguo-legacy');
await mkdir(screenshots, { recursive: true });

let executable;
try {
  executable = process.env.CHROME_PATH || await chromium.executablePath();
  if (!process.env.CHROME_PATH && process.platform === 'linux') {
    const require = createRequire(import.meta.url);
    const root = path.dirname(require.resolve('@sparticuz/chromium/package.json'));
    const lambda = require(path.join(root, 'build/lambdafs.js')).default;
    const libs = await lambda.inflate(path.join(root, 'bin/al2023.tar.br'));
    process.env.LD_LIBRARY_PATH = [path.join(libs, 'lib'), process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
} catch (error) { await new Promise(resolve => server.httpServer.close(resolve)); throw error; }

const launch = () => browser.launch({ executablePath: executable, args: chromium.args, headless: true });

// Rewrites the built document the way a pre-module browser sees it: module scripts are skipped
// by Chrome 52 (unknown type), nomodule scripts run. Modern Chromium would skip nomodule scripts,
// so the test drops module scripts and un-marks nomodule ones to exercise the legacy entry.
function legacyDocument(html) {
  return html
    .replace(/<script type="module"[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(/<script type="module"[^>]*\/>/g, '')
    .replace(/ nomodule/g, '');
}

async function runMode(name, { legacy }) {
  const instance = await launch();
  const context = await instance.newContext({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (legacy) {
    // Simulate Chrome 52 feature reports so the app's own detection adds the fallback classes.
    await context.addInitScript(() => {
      const supports = window.CSS && window.CSS.supports;
      if (window.CSS) {
        window.CSS.supports = (property, value) => {
          if (property === 'display' && value === 'grid') return false;
          if (property === 'aspect-ratio') return false;
          return supports.call(window.CSS, property, value);
        };
      }
    });
    await context.route(url => new URL(url).pathname === '/' || new URL(url).pathname === '/index.html', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: legacyDocument(await response.text()), headers: { ...response.headers(), 'content-type': 'text/html; charset=utf-8' } });
    });
  }
  await context.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (/^\/api\/(auth|account|admin)(?:\/|$)/.test(url.pathname)) return route.continue();
    if (url.pathname === '/api/catalog') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items, page: 1, totalPages: 1, total: items.length, category: url.searchParams.get('category') }) });
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'not found' }) });
  });

  await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.account-submit')?.disabled);
  await page.getByLabel('访问密码').fill(password);
  await page.getByRole('button', { name: '进入短剧' }).click();
  await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).waitFor();
  await page.getByRole('button', { name: '打开兼容测试剧7' }).waitFor();

  const layout = await page.evaluate(() => {
    const grid = document.querySelector('.browse-section .poster-grid, .poster-grid');
    const posters = [...grid.querySelectorAll(':scope > .poster')].map(node => node.getBoundingClientRect());
    const box = grid.getBoundingClientRect();
    const tops = [...new Set(posters.map(rect => Math.round(rect.top)))];
    const rows = tops.map(top => posters.filter(rect => Math.round(rect.top) === top));
    return {
      classes: document.documentElement.className,
      count: posters.length,
      rowSizes: rows.map(row => row.length),
      widths: [...new Set(posters.map(rect => Math.round(rect.width)))],
      overflow: Math.max(...posters.map(rect => rect.right)) - box.right,
      sidesInside: posters.every(rect => rect.left >= box.left - 1 && rect.right <= box.right + 1),
      horizontalGapPx: rows[0].length > 1 ? Math.round(rows[0][1].left - rows[0][0].right) : null,
    };
  });
  await page.screenshot({ path: path.join(screenshots, `${name}.png`), fullPage: false });

  assert.deepEqual(errors, [], `${name}: page errors`);
  assert.equal(layout.count, 7, `${name}: poster count`);
  assert.deepEqual(layout.rowSizes, [6, 1], `${name}: 6 posters on the first row, 1 on the second`);
  assert.equal(layout.widths.length, 1, `${name}: posters share one width (got ${layout.widths})`);
  assert.equal(layout.sidesInside, true, `${name}: posters stay inside the grid`);
  assert.ok(layout.overflow <= 1, `${name}: no overflow past the grid (${layout.overflow}px)`);
  if (legacy) assert.match(layout.classes, /no-grid/, `${name}: grid fallback class set`);
  else assert.doesNotMatch(layout.classes, /no-grid/, `${name}: modern browsers do not get fallback classes`);
  await instance.close();
  return { name, ...layout, classes: layout.classes || '(none)' };
}

try {
  const results = [];
  results.push(await runMode('modern', { legacy: false }));
  results.push(await runMode('legacy', { legacy: true }));
  console.log(JSON.stringify(results, null, 2));
  console.log(`Legacy browser checks passed: ${results.map(row => row.name).join(', ')}; screenshots in ${screenshots}.`);
} finally {
  await new Promise(resolve => server.httpServer.close(resolve));
}
