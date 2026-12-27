import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fixtureUser } from './fixtures.mjs';
import { preview } from 'vite';
import { chromium as browser } from 'playwright-core';
import chromium from '@sparticuz/chromium';

const series = { seriesId: '1234567890', title: '浏览器测试剧', coverUrl: '', episodeCount: 2, episodeLabel: '全 2 集', tags: ['都市', '甜宠'], description: '明确隔离的浏览器测试数据。' };
const detail = { ...series, episodes: [{ vid: '1111111111', index: 1, webAvailable: true }, { vid: '2222222222', index: 2, webAvailable: true }], complete: true };
process.env.HONGGUO_WEB_DB = path.resolve('.wrangler', `browser-accounts-${randomUUID()}.sqlite`);
await mkdir(path.dirname(process.env.HONGGUO_WEB_DB), { recursive: true });
const database = new DatabaseSync(process.env.HONGGUO_WEB_DB);
await fixtureUser(database, { email: 'admin-browser@example.test', name: '浏览器管理员', password: 'BrowserPass123!', role: 'admin' });
database.close();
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
let authFailure = true;
let statusFailure = false;
let bootstrapConflict = false;
let loginFailure = false;
let statusCalls = 0;
let delayedSession = null;
let identityRegistered = true;
let configRefreshed = false;
let mediaFixture = null;
const calls = [];
await page.route('**/api/**', async route => {
  const url = new URL(route.request().url());
  if (url.pathname === '/api/auth/status') statusCalls++;
  if (bootstrapConflict && ['/api/auth/status', '/api/auth/session'].includes(url.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ configured: true, registrationReady: true, registrationOpen: false, setupRequired: true, bootstrapError: 'BUILTIN_ADMIN_EMAIL_CONFLICT', bootstrapMessage: '内置管理员邮箱已被普通账号占用，原账号未修改。请由已有管理员调整权限，或联系部署者处理。', ...(url.pathname === '/api/auth/session' ? { user: null } : {}) }) });
  if (url.pathname === '/api/auth/status' && statusFailure) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: '账号服务尚未配置，请在 Cloudflare Pages 的 Production 绑定 D1 数据库（变量名 DB），然后重新部署。', code: 'ACCOUNT_UNAVAILABLE', reason: 'DB_NOT_BOUND', configured: false }) });
  if (url.pathname === '/api/auth/session' && delayedSession) { const held = delayedSession; delayedSession = null; await held; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ configured: true, registrationReady: true, registrationOpen: false, setupRequired: false, user: null }) }); }
  if (url.pathname === '/api/auth/session' && authFailure) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: '旧会话暂时无法恢复。', code: 'ACCOUNT_UNAVAILABLE', reason: 'ACCOUNT_SERVICE_ERROR', configured: false }) });
  if (url.pathname === '/api/auth/login' && route.request().method() === 'POST' && loginFailure) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: '账号请求检查暂时不可用，请稍后重试或查看 Pages Functions 日志。', code: 'ACCOUNT_UNAVAILABLE', reason: 'AUTH_RATE_LIMIT_FAILED', stage: 'rate-limit', configured: true, registrationReady: false }) });
  if (/^\/api\/(auth|account|admin)(?:\/|$)/.test(url.pathname)) return route.continue();
  calls.push(url.pathname + url.search);
  const send = (value, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });
  if (url.pathname === '/api/catalog') {
    if (!online) return send({ error: '测试：官网暂时不可用。', code: 'TEST_OFFLINE' }, 502);
    return send({ items: [series], page: 1, totalPages: 1, total: 1, category: url.searchParams.get('category') });
  }
  if (url.pathname === '/api/search') return send({ items: [series], page: 1, total: 1 });
  if (url.pathname === '/api/detail/1234567890') return send(detail);
  if (url.pathname === '/api/playback/identity') { if (route.request().method() === 'DELETE') { identityRegistered = false; return send({ reset: true, identity: { registered: false } }); } return send({ registered: identityRegistered }); }
  if (url.pathname === '/api/playback/config') { if (route.request().method() === 'POST') configRefreshed = true; return send({ source: configRefreshed ? 'remote' : 'builtin', summary: '真机模式 · f21=369 · 7.4.5.32（5 路）', updatedAt: '2026-12-03T11:20:00Z', routeCount: 5, order: ['player_v1_device', 'preload_device', 'preload_backup', 'video_tab_device', 'video_tab_alt'], ...(configRefreshed ? { message: '已更新线路配置：真机模式', refreshed: true } : {}) }); }
  if (url.pathname === '/api/playback/1234567890/2222222222') return send({ seriesId: '1234567890', vid: '2222222222', source: 'app', proxyUrl: '/api/media/1234567890/2222222222' });
  if (url.pathname === '/api/media/1234567890/2222222222' && mediaFixture) return route.fulfill({ status: 200, headers: { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Content-Length': String(mediaFixture.length) }, body: mediaFixture });
  if (url.pathname.startsWith('/api/playback/')) return send({ error: '测试：官网未开放本集。', code: 'EPISODE_UNAVAILABLE' }, 403);
  return send({ error: 'not found' }, 404);
});

try {
  await page.goto(`${origin}/#series/1234567890`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(calls.length, 0);
  const registerEndpoint = await page.request.get(new URL('/api/auth/register', origin).href);
  assert.equal(registerEndpoint.status(), 403); assert.equal((await registerEndpoint.json()).code, 'REGISTRATION_DISABLED');
  const publicPost = await page.request.post(new URL('/api/auth/register', origin).href, { data: { email: 'public-browser@example.test', password: 'PublicPass123!' } });
  assert.equal(publicPost.status(), 403); assert.equal((await publicPost.json()).code, 'REGISTRATION_DISABLED');
  const accountStatus = await page.request.get(new URL('/api/auth/status', origin).href); const status = await accountStatus.json();
  assert.equal(accountStatus.status(), 200); assert.equal(status.configured, true); assert.equal(status.registrationReady, true); assert.equal(status.registrationOpen, false); assert.equal(status.setupRequired, false); assert.equal(status.bootstrapError, undefined);
  await page.goto(`${origin}/#register`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  assert.equal(await page.getByRole('button', { name: '注册账号', exact: true }).count(), 0);
  await page.getByText('账号由管理员添加；如需开通，请联系网站管理员。', { exact: true }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.account-submit')?.disabled);
  assert.ok(statusCalls > 0);
  assert.equal(await page.getByRole('status').filter({ hasText: '账号服务尚未配置' }).count(), 0);
  assert.equal(await page.locator('.account-submit').isDisabled(), false);
  statusFailure = true;
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('账号服务尚未配置，请在 Cloudflare Pages 的 Production 绑定 D1 数据库（变量名 DB），然后重新部署。', { exact: true }).waitFor();
  assert.equal(await page.locator('.account-submit').isDisabled(), true);
  authFailure = false; statusFailure = false;
  await page.getByRole('button', { name: '重新检查' }).click();
  await page.getByRole('status').filter({ hasText: '账号服务尚未配置' }).waitFor({ state: 'detached' });
  await page.waitForFunction(() => !document.querySelector('.account-submit')?.disabled);
  bootstrapConflict = true;
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('status').getByText('内置管理员邮箱已被普通账号占用，原账号未修改。请由已有管理员调整权限，或联系部署者处理。', { exact: true }).waitFor();
  assert.equal(await page.locator('.account-submit').isDisabled(), false);
  bootstrapConflict = false;
  authFailure = true;
  let releaseSession;
  delayedSession = new Promise(resolve => { releaseSession = resolve; });
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.account-submit')?.disabled);
  assert.equal(calls.length, 0);
  assert.equal(await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).count(), 0);
  await mkdir('.wrangler', { recursive: true });
  await page.screenshot({ path: '.wrangler/hongguo-web-login.png', fullPage: true });
  await page.getByLabel('邮箱地址').fill('admin-browser@example.test');
  await page.getByLabel('密码', { exact: true }).fill('BrowserPass123!');
  loginFailure = true;
  await page.locator('.account-submit').click();
  await page.getByRole('alert').getByText('账号请求检查暂时不可用，请稍后重试或查看 Pages Functions 日志。', { exact: true }).waitFor();
  assert.equal(await page.locator('.account-submit').isDisabled(), false);
  loginFailure = false;
  await page.locator('.account-submit').click();
  await page.getByRole('heading', { name: '管理后台', exact: true }).waitFor();
  const staleSession = page.waitForResponse(response => new URL(response.url()).pathname === '/api/auth/session');
  releaseSession();
  await (await staleSession).finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.getByRole('heading', { name: '管理后台', exact: true }).count(), 1);
  assert.equal(await page.getByRole('heading', { name: '欢迎回来' }).count(), 0);
  authFailure = false;
  await page.getByRole('button', { name: '发现短剧', exact: true }).click();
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
  await page.getByRole('button', { name: '02', exact: true }).click();
  await page.locator('video').waitFor();
  await page.waitForFunction(() => { const video = document.querySelector('video'); return video && video.readyState >= 2 && video.videoWidth === 64; });
  assert.equal(await page.locator('video').getAttribute('src'), './api/media/1234567890/2222222222');
  assert.ok(calls.includes('/api/media/1234567890/2222222222'));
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
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await page.getByRole('heading', { name: '设置', exact: true }).waitFor();
  const autoplay = page.getByRole('switch', { name: '自动连播' });
  assert.equal(await autoplay.getAttribute('aria-checked'), 'true');
  await autoplay.click();
  assert.equal(await autoplay.getAttribute('aria-checked'), 'false');
  await page.getByRole('combobox', { name: '播放倍速' }).selectOption('1.5');
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.getByRole('switch', { name: '自动连播' }).getAttribute('aria-checked'), 'false');
  assert.equal(await page.getByRole('combobox', { name: '播放倍速' }).inputValue(), '1.5');
  await page.getByRole('heading', { name: '播放线路配置', exact: true }).waitFor();
  await page.getByText('真机模式 · f21=369 · 7.4.5.32（5 路）', { exact: false }).waitFor();
  await page.getByRole('button', { name: '更新线路配置' }).click();
  await page.getByText('已更新线路配置：真机模式', { exact: true }).first().waitFor();
  await page.getByText('已登记', { exact: true }).waitFor();
  page.once('dialog', event => event.accept());
  await page.getByRole('button', { name: '重置播放身份' }).click();
  await page.getByText('尚未登记 · 下次播放自动登记', { exact: true }).waitFor();
  await page.getByRole('button', { name: '管理后台', exact: true }).first().click();
  await page.getByRole('heading', { name: '管理后台', exact: true }).waitFor();
  await page.getByRole('heading', { name: '用户列表' }).waitFor();
  await page.getByText('admin-browser@example.test', { exact: true }).waitFor();
  await page.getByRole('button', { name: '新增用户' }).click();
  let dialog = page.getByRole('dialog', { name: '新增用户' });
  await dialog.getByLabel('邮箱地址').fill('member-browser@example.test');
  await dialog.getByLabel('昵称').fill('浏览器用户');
  await dialog.getByLabel('密码', { exact: true }).fill('MemberPass123!');
  await dialog.getByLabel('确认密码', { exact: true }).fill('MemberPass123!');
  await dialog.getByRole('button', { name: '创建用户' }).click();
  let row = page.getByRole('row').filter({ hasText: 'member-browser@example.test' });
  await row.waitFor();
  await row.getByRole('button', { name: '停用', exact: true }).click();
  await row.locator('.user-state.disabled').waitFor();
  await row.getByRole('button', { name: '启用', exact: true }).click();
  await row.locator('.user-state.enabled').waitFor();
  await row.getByRole('button', { name: '重置密码' }).click();
  dialog = page.getByRole('dialog', { name: '重置用户密码' });
  await dialog.getByLabel('新密码', { exact: true }).fill('MemberChanged123!');
  await dialog.getByLabel('确认密码', { exact: true }).fill('MemberChanged123!');
  await dialog.getByRole('button', { name: '重置密码' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.getByRole('textbox', { name: '搜索用户' }).fill('member-browser');
  await page.locator('.admin-search').getByRole('button', { name: '搜索', exact: true }).click();
  await row.waitFor();
  await page.getByText('admin-browser@example.test', { exact: true }).waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '清除', exact: true }).click();
  await page.getByText('admin-browser@example.test', { exact: true }).waitFor();
  await page.locator('.toast').waitFor({ state: 'detached' });
  await page.screenshot({ path: '.wrangler/hongguo-web-admin.png', fullPage: true });
  await page.getByRole('button', { name: '退出登录' }).click();
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  await page.getByLabel('邮箱地址').fill('member-browser@example.test');
  await page.getByLabel('密码', { exact: true }).fill('MemberChanged123!');
  await page.getByRole('button', { name: '登录', exact: true }).last().click();
  await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).waitFor();
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await page.getByRole('heading', { name: '设置', exact: true }).waitFor();
  await page.getByText('member-browser@example.test', { exact: true }).waitFor();
  await page.getByRole('button', { name: '管理后台', exact: true }).first().click();
  await page.getByRole('heading', { name: '此页面仅管理员可访问' }).waitFor();
  await page.getByRole('button', { name: '退出登录' }).click();
  await page.getByLabel('邮箱地址').fill('admin-browser@example.test');
  await page.getByLabel('密码', { exact: true }).fill('BrowserPass123!');
  await page.getByRole('button', { name: '登录', exact: true }).last().click();
  await page.getByRole('heading', { name: '管理后台', exact: true }).waitFor();
  row = page.getByRole('row').filter({ hasText: 'member-browser@example.test' });
  await row.waitFor();
  page.once('dialog', event => event.accept());
  await row.getByRole('button', { name: '删除', exact: true }).click();
  await row.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: '退出登录' }).click();
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor();
  assert.equal(await page.getByRole('button', { name: '发现短剧', exact: true }).count(), 0);
  await page.getByLabel('邮箱地址').fill('admin-browser@example.test');
  await page.getByLabel('密码', { exact: true }).fill('BrowserPass123!');
  await page.getByRole('button', { name: '登录', exact: true }).last().click();
  await page.getByRole('heading', { name: '管理后台', exact: true }).waitFor();
  await page.getByRole('button', { name: '发现短剧', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('heading', { name: /好剧开场，\s*一集入坑。/ }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.screenshot({ path: '.wrangler/hongguo-web-mobile.png', fullPage: true });
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await page.getByRole('heading', { name: '设置', exact: true }).waitFor();
  assert.equal(await page.getByRole('switch', { name: '自动连播' }).getAttribute('aria-checked'), 'false');
  assert.equal(await page.getByRole('combobox', { name: '播放倍速' }).inputValue(), '1.5');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.locator('.toast').waitFor({ state: 'detached' });
  await page.screenshot({ path: '.wrangler/hongguo-web-settings-mobile.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log('Browser checks passed: login gate, direct route, disabled public registration, offline state, hero, categories, rankings, search, detail, favorites, playback error and same-origin media, settings, playback identity/routes, admin users, mobile layout.');
} finally {
  await instance.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
