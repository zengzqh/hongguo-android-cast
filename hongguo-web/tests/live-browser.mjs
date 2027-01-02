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

  // Live TV: the built-in public playlist loads, a province and ISP can be switched, a channel plays.
  await page.goto(`${origin}/#live`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '直播', exact: true }).waitFor();
  await page.getByRole('button', { name: /CCTV-1/ }).waitFor();
  assert.equal(await page.locator('.channel-list li').count(), 2, 'built-in public playlist loads its channels');
  assert.ok(calls.some(item => item.startsWith('/api/live/m3u') && item.includes(encodeURIComponent('raw.githubusercontent.com/vbskycn'))), 'built-in vbskycn playlist requested');
  await page.getByLabel('省份').selectOption('上海');
  assert.equal(await page.getByLabel('运营商').locator('option').count(), 2, 'Shanghai has unicom and mobile playlists');
  await page.getByLabel('运营商').selectOption({ label: '联通' });
  await page.waitForFunction(() => document.querySelectorAll('.channel-list li').length === 2);
  assert.ok(calls.some(item => item.includes(encodeURIComponent('shanghai-unicom.m3u'))), 'province/ISP playlist requested from the built-in list');
  await page.getByRole('button', { name: /湖南卫视/ }).click();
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
  // The opened detail panel must be in the visible viewport, not left below the poster grid.
  await page.waitForFunction(() => { const box = document.querySelector('.cms-detail')?.getBoundingClientRect(); return box && box.top >= -5 && box.top < window.innerHeight; }, null, { timeout: 5000 });
  assert.equal(await page.locator('.cms-detail .episode-grid button').count(), 2);
  // The episode list shows first; choosing the first episode starts playback. Both test episodes fail to load,
  // so playback moves to the next episode and then reports the failure.
  assert.equal(await page.locator('.cms-detail .stream-player').count(), 0, 'no player until an episode is chosen');
  await page.locator('.cms-detail .episode-grid button').first().click();
  await page.getByText('已自动切换到下一集').waitFor({ timeout: 45_000 });
  await page.getByRole('alert').waitFor({ timeout: 45_000 });
  await page.screenshot({ path: path.join(shots, 'sources.png'), fullPage: true });

  // Remote / cursor scrolling: the on-screen 下翻/上翻 buttons and the arrow keys move the page.
  const scrollOf = () => page.evaluate(() => document.querySelector('.main-content').scrollTop);
  await page.evaluate(() => document.querySelector('.main-content').scrollTo(0, 0));
  await page.getByRole('button', { name: '下翻' }).click();
  await page.waitForFunction(() => document.querySelector('.main-content').scrollTop > 100, null, { timeout: 5000 });
  const afterDown = await scrollOf();
  await page.getByRole('button', { name: '上翻' }).click();
  await page.waitForFunction(value => document.querySelector('.main-content').scrollTop < value, afterDown, { timeout: 5000 });
  // Holding the button keeps scrolling; the pad can be dragged by its grip.
  await page.evaluate(() => document.querySelector('.main-content').scrollTo(0, 0));
  const downButton = await page.getByRole('button', { name: '下翻' }).boundingBox();
  await page.mouse.move(downButton.x + downButton.width / 2, downButton.y + downButton.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();
  assert.ok(await scrollOf() > afterDown, 'holding 下翻 scrolls continuously');
  const grip = await page.locator('.page-scroll-grip').boundingBox();
  const topBefore = await page.locator('.page-scroll').evaluate(el => el.style.top);
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 + 120, { steps: 6 });
  await page.mouse.up();
  assert.notEqual(await page.locator('.page-scroll').evaluate(el => el.style.top), topBefore, 'grip drag moves the pad');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(value => document.querySelector('.main-content').scrollTop > value, await scrollOf(), { timeout: 5000 });

  // TVBox config: supported sites are listed, unsupported ones are explained.
  await page.getByRole('tab', { name: 'TVBox 配置' }).click();
  await page.getByLabel('TVBox 配置地址（JSON）').fill('https://config.example.com/tv.json');
  await page.getByRole('button', { name: '读取配置' }).click();
  await page.getByText('测试站甲').waitFor();
  assert.match(await page.locator('.sources-section').innerText(), /JS\/Jar|XML 接口暂不支持/);
  await page.locator('.source-list li', { hasText: '测试站甲' }).getByRole('button', { name: '加入自定义' }).click();
  await page.getByRole('tab', { name: '自定义接口' }).click();
  await page.locator('.source-list button', { hasText: '测试站甲' }).first().waitFor();

  // Built-in TVBox content: the 20-site pack and the app's TVBox presets, listed without adding anything.
  await page.getByRole('tab', { name: 'TVBox 配置' }).click();
  await page.getByRole('button', { name: /精选直连仓/ }).click();
  assert.equal(await page.locator('.sources-section .source-list button', { hasText: '量子资源' }).count(), 1, 'built-in pack sites appear under TVBox');
  await page.getByRole('button', { name: /饭太硬/ }).click();
  await page.waitForFunction(() => document.querySelector('.sources-section')?.innerText.includes('共 3 个站点'));
  assert.ok(calls.some(item => item.startsWith('/api/tvbox/config') && item.includes(encodeURIComponent('http://www.饭太硬.net/tv'))), 'built-in TVBox preset requested from the server');

  assert.deepEqual(errors, [], 'no page errors');
  console.log(`Live and source browser checks passed; screenshots in ${shots}.`);
} finally {
  await instance.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
