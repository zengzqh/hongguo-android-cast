import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { preview } from 'vite';
import { chromium as browser } from 'playwright-core';
import chromium from '@sparticuz/chromium';

const series = { seriesId: '1234567890', title: '浏览器测试剧', coverUrl: '', episodeCount: 2, episodeLabel: '全 2 集', tags: ['都市', '甜宠'], description: '明确隔离的浏览器测试数据。' };
const detail = { ...series, episodes: [{ vid: '1111111111', index: 1, webAvailable: true }, { vid: '2222222222', index: 2, webAvailable: true }], complete: true };
const server = await preview({ preview: { host: '127.0.0.1', port: 4179, strictPort: true } });
const address = server.httpServer.address();
const origin = `http://127.0.0.1:${address.port}`;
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
let instance;
try { instance = await browser.launch({ executablePath: executable, args: chromium.args, headless: true }); }
catch (error) { await new Promise(resolve => server.httpServer.close(resolve)); throw error; }
const page = await instance.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
let online = false;
const calls = [];
await page.route('**/api/**', async route => {
  const url = new URL(route.request().url());
  calls.push(url.pathname + url.search);
  const send = (value, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });
  if (url.pathname === '/api/catalog') {
    if (!online) return send({ error: '测试：官网暂时不可用。', code: 'TEST_OFFLINE' }, 502);
    return send({ items: [series], page: 1, totalPages: 1, total: 1, category: url.searchParams.get('category') });
  }
  if (url.pathname === '/api/search') return send({ items: [series], page: 1, total: 1 });
  if (url.pathname === '/api/detail/1234567890') return send(detail);
  if (url.pathname.startsWith('/api/playback/')) return send({ error: '测试：官网未开放本集。', code: 'EPISODE_UNAVAILABLE' }, 403);
  return send({ error: 'not found' }, 404);
});

try {
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).waitFor();
  await page.getByText('暂时连接不上红果官网').waitFor();
  await mkdir('.wrangler', { recursive: true });
  await page.screenshot({ path: '.wrangler/hongguo-web-desktop.png', fullPage: true });
  await page.getByRole('button', { name: '下一条推荐语' }).click();
  await page.getByRole('heading', { name: /故事很短，\s*热爱很长。/ }).waitFor();
  await page.getByRole('button', { name: '下一条推荐语' }).click();
  await page.getByRole('heading', { name: /随时打开，\s*继续心动。/ }).waitFor();
  online = true;
  await page.getByRole('button', { name: '重新加载' }).click();
  await page.getByRole('button', { name: '打开浏览器测试剧' }).first().waitFor();
  await page.getByRole('button', { name: /漫剧 国漫改编/ }).click();
  assert(calls.some(path => path.includes('category=comic-drama')));
  await page.getByRole('button', { name: /真人剧 都市情感/ }).click();
  await page.getByRole('button', { name: '热播榜', exact: true }).click();
  await page.getByRole('heading', { name: '实时热播榜' }).waitFor();
  await page.getByRole('button', { name: '漫剧热播' }).click();
  assert(calls.some(path => path.includes('category=hot-comic-drama')));
  await page.getByRole('button', { name: '搜索', exact: true }).click();
  await page.getByRole('textbox', { name: '输入剧名、分享链接或剧集 ID' }).fill('逆袭');
  await page.getByRole('button', { name: '搜索', exact: true }).last().click();
  await page.getByRole('button', { name: '打开浏览器测试剧' }).click();
  await page.getByRole('dialog', { name: '浏览器测试剧' }).waitFor();
  await page.getByRole('button', { name: '加入追剧' }).click();
  await page.getByRole('button', { name: '已追剧' }).waitFor();
  await page.getByRole('button', { name: '立即播放' }).click();
  await page.getByRole('heading', { name: '暂时无法播放' }).waitFor();
  await page.getByRole('button', { name: '关闭详情' }).click();
  await page.getByRole('button', { name: '我的追剧', exact: true }).click();
  await page.getByRole('button', { name: '打开浏览器测试剧' }).waitFor();
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '打开浏览器测试剧' }).waitFor();
  await page.getByRole('button', { name: '发现短剧', exact: true }).click();
  await page.getByRole('button', { name: '关于网页端', exact: true }).first().click();
  await page.getByRole('dialog', { name: '关于红果短剧网页端' }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.screenshot({ path: '.wrangler/hongguo-web-mobile.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log('Browser checks passed: offline state, hero, categories, rankings, search, detail, favorites, playback error, mobile layout.');
} finally {
  await instance.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
