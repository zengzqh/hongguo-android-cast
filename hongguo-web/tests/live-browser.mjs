// Browser checks for Live TV and film sources. Login uses the real session API; live, CMS and
// TVBox endpoints are mocked so the test does not depend on third-party sites.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { preview } from 'vite';
import { chromium as browser } from 'playwright-core';
import chromium from '@sparticuz/chromium';

const password = 'LivePass123!';
process.env.SITE_PASSWORD = password;
const server = await preview({ preview: { host: '127.0.0.1', port: 4183, strictPort: true } });
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const shots = path.join(process.env.TMPDIR || '/tmp', 'hongguo-live');
await mkdir(shots, { recursive: true });
const calls = [];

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

const json = (route, value, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });
const instance = await browser.launch({ executablePath: executable, args: chromium.args, headless: true });
const context = await instance.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));

await context.route('**/api/**', async route => {
  const url = new URL(route.request().url());
  if (/^\/api\/(auth|account|admin)(?:\/|$)/.test(url.pathname)) return route.continue();
  calls.push(url.pathname + url.search);
  if (url.pathname === '/api/live/m3u') {
    return json(route, { source: url.searchParams.get('url'), count: 2, truncated: false, channels: [
      { name: 'CCTV-1', group: '央视', logo: '', url: 'https://live.example.com/cctv1.m3u8' },
      { name: '湖南卫视', group: '卫视', logo: '', url: 'https://live.example.com/hunan.m3u8' },
    ] });
  }
  if (url.pathname === '/api/cms/list') {
    return json(route, { page: 1, pageCount: 2, total: 2, categories: [{ id: '1', name: '短剧' }], items: [
      { id: '55', title: '样片甲', cover: '', remarks: '全10集', category: '短剧', year: '2026', area: '', actor: '' },
      { id: '56', title: '样片乙', cover: '', remarks: '', category: '短剧', year: '', area: '', actor: '' },
    ] });
  }
  if (url.pathname === '/api/cms/detail') {
    return json(route, { id: '55', title: '样片甲', cover: '', remarks: '全10集', actor: '', director: '', description: '测试简介',
      sources: [{ name: 'ffm3u8', episodes: [{ name: '第1集', url: 'https://v.example.com/1.m3u8' }, { name: '第2集', url: 'https://v.example.com/2.m3u8' }] }] });
  }
  if (url.pathname === '/api/tvbox/config') {
    return json(route, { source: url.searchParams.get('url'), total: 3, spiderCount: 1, sites: [
      { key: 'a', name: '测试站甲', type: 1, api: 'https://api.example.com/provide/vod/', supported: true, reason: '' },
      { key: 'b', name: '测试站乙', type: 0, api: 'https://xml.example.com/api.php', supported: false, reason: 'XML 接口暂不支持' },
    ] });
  }
  return json(route, { error: 'not found' }, 404);
});

try {
  await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.account-submit')?.disabled);
  await page.getByLabel('访问密码').fill(password);
  await page.getByRole('button', { name: '进入短剧' }).click();
  await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).waitFor();

  // Live TV: paste an M3U playlist, then filter and play a channel.
  await page.goto(`${origin}/#live`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '直播', exact: true }).waitFor();
  await page.locator('.live-paste summary').click();
  await page.locator('.live-paste textarea').fill('#EXTM3U\n#EXTINF:-1 group-title="央视",CCTV-1\nhttps://live.example.com/cctv1.m3u8\n#EXTINF:-1 group-title="卫视",湖南卫视\nhttp://192.168.1.9/private.m3u8\n#EXTINF:-1 group-title="卫视",湖南卫视\nhttps://live.example.com/hunan.m3u8\n');
  await page.getByRole('button', { name: '解析粘贴内容' }).click();
  await page.getByRole('button', { name: /CCTV-1/ }).waitFor();
  assert.equal(await page.locator('.channel-list li').count(), 2, 'private URL is dropped from the pasted playlist');
  await page.getByRole('button', { name: /CCTV-1/ }).click();
  await page.locator('.live-now video').waitFor();
  await page.screenshot({ path: path.join(shots, 'live.png') });

  // Film sources: built-in CMS source browse and episode list.
  await page.goto(`${origin}/#sources`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '影视源', exact: true }).waitFor();
  assert.equal(await page.locator('.source-list button').count(), 20, 'twenty built-in CMS sources from the app pack');
  await page.getByRole('button', { name: /量子资源/ }).click();
  await page.getByRole('button', { name: '打开样片甲' }).waitFor();
  assert.ok(calls.some(item => item.startsWith('/api/cms/list') && item.includes('pg=1')), 'list request made');
  await page.getByRole('button', { name: '打开样片甲' }).click();
  await page.locator('.cms-detail .episode-grid button').first().waitFor();
  assert.equal(await page.locator('.cms-detail .episode-grid button').count(), 2);
  await page.screenshot({ path: path.join(shots, 'sources.png'), fullPage: true });

  // TVBox config: supported sites are listed, unsupported ones are explained.
  await page.getByRole('tab', { name: 'TVBox 配置' }).click();
  await page.getByLabel('TVBox 配置地址（JSON）').fill('https://config.example.com/tv.json');
  await page.getByRole('button', { name: '读取配置' }).click();
  await page.getByText('测试站甲').waitFor();
  assert.match(await page.locator('.sources-section').innerText(), /JS\/Jar|XML 接口暂不支持/);
  await page.getByRole('button', { name: '加入自定义' }).click();
  await page.getByRole('tab', { name: '自定义接口' }).click();
  await page.locator('.source-list button', { hasText: '测试站甲' }).first().waitFor();

  assert.deepEqual(errors, [], 'no page errors');
  console.log(`Live and source browser checks passed; screenshots in ${shots}.`);
} finally {
  await instance.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
