import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { preview } from 'vite';
import { chromium as browser } from 'playwright-core';
import chromium from '@sparticuz/chromium';

const series = { seriesId: '1234567890', title: '浏览器测试剧', coverUrl: '', episodeCount: 2, episodeLabel: '全 2 集', tags: ['都市', '甜宠'], description: '明确隔离的浏览器测试数据。' };
const detail = { ...series, episodes: [{ vid: '1111111111', index: 1, webAvailable: true }, { vid: '2222222222', index: 2, webAvailable: true }], complete: true };
const password = 'BrowserPass123!';
process.env.SITE_PASSWORD = password;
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
let online = false, statusFailure = false, sessionFailure = false, loginFailure = false, delayedSession = null, identityRegistered = true, configRefreshed = false, mediaFixture = null, mediaFailure = false;
const calls = [];
const unavailable = '访问密码尚未配置。请在 Cloudflare Pages 的 Production 环境变量中设置 SITE_PASSWORD，然后重新部署。';
await page.route('**/api/**', async route => {
  const url = new URL(route.request().url());
  const send = (value, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });
  if (url.pathname === '/api/auth/status' && statusFailure) return send({ error: unavailable, code: 'ACCOUNT_UNAVAILABLE', reason: 'PASSWORD_NOT_CONFIGURED', configured: false }, 503);
  if (url.pathname === '/api/auth/session' && delayedSession) { const held = delayedSession; delayedSession = null; await held; return send({ configured: true, registrationReady: true, registrationOpen: false, user: null }); }
  if (url.pathname === '/api/auth/session' && sessionFailure) return send({ error: unavailable, code: 'ACCOUNT_UNAVAILABLE', reason: 'PASSWORD_NOT_CONFIGURED', configured: false }, 503);
  if (url.pathname === '/api/auth/login' && loginFailure) return send({ error: '访问服务暂时不可用，请稍后重试。', code: 'ACCOUNT_UNAVAILABLE', reason: 'ACCESS_SERVICE_ERROR' }, 503);
  if (/^\/api\/(auth|account|admin)(?:\/|$)/.test(url.pathname)) return route.continue();
  calls.push(url.pathname + url.search);
  if (url.pathname === '/api/catalog') {
    if (!online) return send({ error: '测试：官网暂时不可用。', code: 'TEST_OFFLINE' }, 502);
    return send({ items: [series], page: 1, totalPages: 1, total: 1, category: url.searchParams.get('category') });
  }
  if (url.pathname === '/api/search') {
    const keyword = url.searchParams.get('q'), page = Number(url.searchParams.get('page') || 1), cursor = url.searchParams.get('cursor');
    if (keyword === '空搜索浏览器测试') return send({ items: [], page: 1, total: 0, totalPages: 0, hasMore: false });
    if (keyword === '分页浏览器测试') {
      if (page === 1) return send({ items: [series], page: 1, total: 0, totalPages: 0, hasMore: true, cursor: 'browser-cursor-1' });
      if (page === 2 && cursor === 'browser-cursor-1') return send({ items: [{ ...series, seriesId: '9876543210', title: '分页第二页' }], page: 2, total: 0, totalPages: 0, hasMore: true, cursor: 'browser-cursor-2' });
      if (page === 3 && cursor === 'browser-cursor-2') return send({ items: [], page: 3, total: 0, totalPages: 0, hasMore: false });
      return send({ error: 'missing search cursor' }, 400);
    }
    return send({ items: [series], page: 1, total: 1 });
  }
  if (url.pathname === '/api/detail/1234567890') return send(detail);
  if (url.pathname === '/api/playback/identity') { if (route.request().method() === 'DELETE') { identityRegistered = false; return send({ reset: true, identity: { registered: false } }); } return send({ registered: identityRegistered }); }
  if (url.pathname === '/api/playback/config') { if (route.request().method() === 'POST') configRefreshed = true; return send({ source: configRefreshed ? 'remote' : 'builtin', summary: '真机模式 · f21=369 · 7.4.5.32（5 路）', updatedAt: '2026-12-03T11:20:00Z', routeCount: 5, order: ['player_v1_device', 'preload_device', 'preload_backup', 'video_tab_device', 'video_tab_alt'], ...(configRefreshed ? { message: '已更新线路配置：真机模式', refreshed: true } : {}) }); }
  if (url.pathname === '/api/playback/1234567890/2222222222') return send({ seriesId: '1234567890', vid: '2222222222', source: 'app', proxyUrl: '/api/media/1234567890/2222222222', mediaToken: 'v1_browser-token' });
  if (url.pathname === '/api/media/1234567890/2222222222') {
    if (url.searchParams.get('token') !== 'v1_browser-token') return send({ error: 'missing media token' }, 410);
    if (mediaFailure) return send({ error: '测试：片源暂不可用（HTTP 403）', code: 'MEDIA_UNAVAILABLE' }, 502);
    if (mediaFixture) return route.fulfill({ status: 200, headers: { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Content-Length': String(mediaFixture.length) }, body: mediaFixture });
  }
  if (url.pathname.startsWith('/api/playback/')) return send({ error: '测试：官网未开放本集。', code: 'EPISODE_UNAVAILABLE' }, 403);
  return send({ error: 'not found' }, 404);
});

try {
  await page.goto(`${origin}/#series/1234567890`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0); assert.equal(calls.length, 0);
  assert.equal(await page.getByLabel('邮箱地址').count(), 0); assert.equal(await page.getByRole('button', { name: '管理后台' }).count(), 0);
  const status = await page.request.get(`${origin}/api/auth/status`); assert.equal(status.status(), 200); const statusData = await status.json(); assert.equal(statusData.configured, true); assert.equal(statusData.registrationOpen, false); assert.equal(statusData.mode, 'password');
  assert.equal((await page.request.get(`${origin}/api/auth/register`)).status(), 403);
  assert.equal((await page.request.post(`${origin}/api/auth/register`, { data: { email: 'public@example.test', password } })).status(), 403);
  assert.equal((await page.request.get(`${origin}/api/admin/users`)).status(), 404);
  await page.goto(`${origin}/#register`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  assert.equal(await page.getByRole('button', { name: '注册账号', exact: true }).count(), 0);
  await page.waitForFunction(() => !document.querySelector('.account-submit')?.disabled);
  statusFailure = true; sessionFailure = true;
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText(unavailable, { exact: true }).waitFor(); assert.equal(await page.locator('.account-submit').isDisabled(), true);
  statusFailure = false; sessionFailure = false;
  await page.getByRole('button', { name: '重新检查' }).click();
  await page.getByText(unavailable, { exact: true }).waitFor({ state: 'detached' });
  await page.waitForFunction(() => !document.querySelector('.account-submit')?.disabled);
  let releaseSession;
  delayedSession = new Promise(resolve => { releaseSession = resolve; });
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.account-submit')?.disabled);
  assert.equal(calls.length, 0);
  await mkdir('.wrangler', { recursive: true });
  await page.screenshot({ path: '.wrangler/hongguo-web-login.png', fullPage: true });
  await page.getByLabel('访问密码').fill('wrong-password');
  await page.getByRole('button', { name: '显示密码' }).click(); assert.equal(await page.getByLabel('访问密码').getAttribute('type'), 'text');
  await page.getByRole('button', { name: '隐藏密码' }).click(); assert.equal(await page.getByLabel('访问密码').getAttribute('type'), 'password');
  await page.getByRole('button', { name: '进入短剧' }).click();
  await page.getByRole('alert').getByText('访问密码错误。', { exact: true }).waitFor();
  await page.getByLabel('访问密码').fill(password);
  loginFailure = true; await page.getByRole('button', { name: '进入短剧' }).click();
  await page.getByRole('alert').getByText('访问服务暂时不可用，请稍后重试。', { exact: true }).waitFor();
  loginFailure = false; await page.getByRole('button', { name: '进入短剧' }).click();
  await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).waitFor();
  const staleSession = page.waitForResponse(response => new URL(response.url()).pathname === '/api/auth/session'); releaseSession(); await (await staleSession).finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.getByRole('heading', { name: '欢迎回来' }).count(), 0);
  await page.getByText('暂时连接不上红果官网').waitFor();
  await page.screenshot({ path: '.wrangler/hongguo-web-desktop.png', fullPage: true });
  await page.getByRole('button', { name: '下一条推荐语' }).click(); await page.getByRole('heading', { name: /故事很短，\s*热爱很长。/ }).waitFor();
  await page.getByRole('button', { name: '下一条推荐语' }).click(); await page.getByRole('heading', { name: /随时打开，\s*继续心动。/ }).waitFor();
  online = true; await page.getByRole('button', { name: '重新加载' }).click(); await page.getByRole('button', { name: '打开浏览器测试剧' }).first().waitFor();
  await page.getByRole('button', { name: /漫剧 国漫改编/ }).click(); assert(calls.some(path => path.includes('category=comic-drama')));
  await page.getByRole('button', { name: /真人剧 都市情感/ }).click();
  await page.getByRole('button', { name: '热播榜', exact: true }).click(); await page.getByRole('heading', { name: '实时热播榜' }).waitFor();
  await page.getByRole('button', { name: '漫剧热播' }).click(); assert(calls.some(path => path.includes('category=hot-comic-drama')));
  await page.getByRole('button', { name: '搜索', exact: true }).click();
  await page.getByRole('textbox', { name: '输入剧名、分享链接或剧集 ID' }).fill('逆袭'); await page.getByRole('button', { name: '搜索', exact: true }).last().click();
  await page.getByRole('button', { name: '打开浏览器测试剧' }).click(); await page.getByRole('dialog', { name: '浏览器测试剧' }).waitFor();
  await page.getByRole('button', { name: '加入追剧' }).click(); await page.getByRole('button', { name: '已追剧' }).waitFor();
  await page.getByRole('button', { name: '立即播放' }).click(); await page.getByRole('heading', { name: '暂时无法播放' }).waitFor();
  // 789-byte synthetic 64×64 VP8 fixture (one second); no upstream media is stored or requested.
  mediaFixture = Buffer.from([
    'GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAALlEU2bdLpNu4tTq4QV',
    'SalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEyTbuMU6uEHFO7a1OsggLP7AEAAAAAAABZ',
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjMuMS4xMDJXQYxM',
    'YXZmNjMuMS4xMDJEiYhAj0AAAAAAABZUrmvXrgEAAAAAAABO14EBc8WIJ67PCfu05UecgQAitZyDdW5k',
    'iIEAhoVWX1ZQOIOBASPjg4QL68IA4JCwgUC6gUCagQJVsIRVuYEBVe6BAOwBAAAAAAAAAgAAElTDZ/pz',
    'c59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYzLjEuMTAyc3PVY8CLY8WIJ67PCfu05UdnyKBFo4dFTkNP',
    'REVSRIeTTGF2YzYzLjEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAw',
    'AB9DtnVBGOeBAKPDgQAAgNADAJ0BKkAAQAAARwiFhYiZhIgCAgJ1qgP4A/oCBxpPyC1ITAFWMAD+9qoH',
    '/yN/Hzo3/kcf/7oDZFndH/ubQKOxgQDIALECAAEQLAAYBz//8BA5BOWagCQgBWq8AP7vzh//WVXyVH7k',
    'v/37S4P3H/zgAKOwgQGQADECAAEQHAAYABnX9AwAEKGAK1QA/vLKf/3nzWA6r+41/9Pq/T6v0+r/05wA',
    'o7aBAlgAcQIAARAUABgLsAqS25RwEPuoW9UVAP702b//f6rxfwP/cb/+wz/sM/7DP/7CGp5pIwCjsYED',
    'IABxAgABEBAAGAc4CByCcs1AEhACtV4A/vaqB/+Rv4+dG/8jj//ugNkWd0f+5tAcU7trkbuPs4EAt4r3',
    'gQHxggGx8IED',
  ].join(''), 'base64'); assert.equal(mediaFixture.length, 789);
  await page.getByRole('button', { name: '02', exact: true }).click(); await page.locator('video').waitFor();
  await page.waitForFunction(() => { const video = document.querySelector('video'); return video && video.readyState >= 2 && video.videoWidth === 64; });
  assert.equal(await page.locator('video').getAttribute('src'), './api/media/1234567890/2222222222?token=v1_browser-token'); assert.ok(calls.includes('/api/media/1234567890/2222222222?token=v1_browser-token'));
  assert.equal(await page.getByRole('link', { name: '下载本集' }).getAttribute('href'), './api/media/1234567890/2222222222?token=v1_browser-token&download=1');
  mediaFailure = true; await page.getByRole('button', { name: '02', exact: true }).click();
  await page.getByText('测试：片源暂不可用（HTTP 403）', { exact: true }).waitFor();
  mediaFailure = false; await page.getByRole('button', { name: '重试', exact: true }).click();
  await page.waitForFunction(() => { const video = document.querySelector('video'); return video && video.readyState >= 2 && video.videoWidth === 64; });
  await page.getByRole('button', { name: '关闭详情' }).click();
  await page.getByRole('textbox', { name: '输入剧名、分享链接或剧集 ID' }).fill('分页浏览器测试'); await page.getByRole('button', { name: '搜索', exact: true }).last().click();
  await page.getByRole('button', { name: '下一页' }).click(); await page.getByRole('button', { name: '打开分页第二页' }).waitFor();
  assert.ok(calls.some(path => path.includes('cursor=browser-cursor-1')));
  await page.getByRole('button', { name: '下一页' }).click(); await page.getByRole('heading', { name: '没有找到相关短剧' }).waitFor();
  assert.ok(calls.some(path => path.includes('cursor=browser-cursor-2'))); assert.equal(await page.getByRole('button', { name: '下一页' }).isDisabled(), true);
  await page.getByRole('button', { name: '上一页' }).click(); await page.getByRole('button', { name: '打开分页第二页' }).waitFor();
  await page.getByRole('button', { name: '上一页' }).click(); await page.getByRole('button', { name: '打开浏览器测试剧' }).waitFor();
  await page.getByRole('textbox', { name: '输入剧名、分享链接或剧集 ID' }).fill('空搜索浏览器测试'); await page.getByRole('button', { name: '搜索', exact: true }).last().click();
  await page.getByRole('heading', { name: '没有找到相关短剧' }).waitFor(); assert.equal(await page.getByRole('button', { name: '上一页' }).count(), 0);
  await page.getByRole('button', { name: '我的追剧', exact: true }).click(); await page.getByRole('button', { name: '打开浏览器测试剧' }).waitFor();
  await page.reload({ waitUntil: 'networkidle' }); await page.getByRole('button', { name: '打开浏览器测试剧' }).waitFor();
  await page.getByRole('button', { name: '发现短剧', exact: true }).click();
  await page.getByRole('button', { name: '关于网页端', exact: true }).first().click(); await page.getByRole('dialog', { name: '关于红果短剧网页端' }).waitFor();
  await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('heading', { name: '设置', exact: true }).waitFor();
  assert.equal(await page.getByRole('heading', { name: '账号资料' }).count(), 0); assert.equal(await page.getByRole('button', { name: '管理后台' }).count(), 0);
  const autoplay = page.getByRole('switch', { name: '自动连播' }); assert.equal(await autoplay.getAttribute('aria-checked'), 'true'); await autoplay.click(); assert.equal(await autoplay.getAttribute('aria-checked'), 'false');
  await page.getByRole('combobox', { name: '播放倍速' }).selectOption('1.5'); await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.getByRole('switch', { name: '自动连播' }).getAttribute('aria-checked'), 'false'); assert.equal(await page.getByRole('combobox', { name: '播放倍速' }).inputValue(), '1.5');
  await page.getByRole('heading', { name: '播放线路配置', exact: true }).waitFor(); await page.getByText('真机模式 · f21=369 · 7.4.5.32（5 路）', { exact: false }).waitFor();
  await page.getByRole('button', { name: '更新线路配置' }).click(); await page.getByText('已更新线路配置：真机模式', { exact: true }).first().waitFor();
  await page.getByText('已登记', { exact: true }).waitFor(); page.once('dialog', event => event.accept()); await page.getByRole('button', { name: '重置播放身份' }).click(); await page.getByText('尚未登记 · 下次播放自动登记', { exact: true }).waitFor();
  await page.getByRole('button', { name: '退出登录' }).click(); await page.getByRole('heading', { name: '欢迎回来' }).waitFor(); assert.equal(await page.getByRole('button', { name: '发现短剧', exact: true }).count(), 0);
  await page.setViewportSize({ width: 390, height: 844 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true); await page.screenshot({ path: '.wrangler/hongguo-web-login-mobile.png', fullPage: true });
  await page.getByLabel('访问密码').fill(password); await page.getByRole('button', { name: '进入短剧' }).click(); await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true); await page.screenshot({ path: '.wrangler/hongguo-web-mobile.png', fullPage: true });
  await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('heading', { name: '设置', exact: true }).waitFor();
  assert.equal(await page.getByRole('switch', { name: '自动连播' }).getAttribute('aria-checked'), 'false'); assert.equal(await page.getByRole('combobox', { name: '播放倍速' }).inputValue(), '1.5'); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.locator('.toast').waitFor({ state: 'detached' }); await page.screenshot({ path: '.wrangler/hongguo-web-settings-mobile.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log('Browser checks passed: password-only login, direct route, disabled registration/admin, offline state, hero, categories, rankings, search, detail, favorites, playback and same-origin media, local settings, playback identity/routes, logout and mobile layout.');
} finally {
  await instance.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
