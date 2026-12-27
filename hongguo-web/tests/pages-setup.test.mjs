import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cloudflareClient, parseArgs, projectConfig, setupPages } from '../scripts/pages-setup.mjs';

const account = '1234567890abcdef1234567890abcdef';
const databaseId = '11111111-2222-3333-4444-555555555555';
const project = 'hongguo-web-test';
const name = 'hongguo-web-test-db';
const database = { name, uuid: databaseId };
const projectResult = { ...projectConfig(project, databaseId), subdomain: `${project}.pages.dev` };
const response = (result, status = 200, errors) => new Response(JSON.stringify({ success: status < 400, result, ...(errors ? { errors } : {}) }), { status, headers: { 'Content-Type': 'application/json' } });
const options = (extra = {}) => ({ ...parseArgs(['--project', project, '--database', name]), ...extra });

function mock(handler) {
  const calls = [];
  return { calls, fetcher: async (url, request) => { const parsed = new URL(url); calls.push({ path: parsed.pathname.replace('/client/v4', ''), search: parsed.searchParams, method: request.method, body: request.body, headers: request.headers }); return handler(calls.at(-1)); } };
}

const requestBody = call => typeof call.body === 'string' ? JSON.parse(call.body) : call.body;

test('Pages setup parses safe defaults and can dry-run without Cloudflare credentials', () => {
  assert.deepEqual(parseArgs([]), { project: 'hongguo-web', database: 'hongguo-web', deploy: true, dryRun: false, help: false });
  assert.deepEqual(parseArgs(['--project', project, '--database', name, '--no-deploy', '--dry-run']), { project, database: name, deploy: false, dryRun: true, help: false });
  assert.throws(() => parseArgs(['--project', 'Invalid Name']), /小写/);
  assert.throws(() => parseArgs(['--database']), /需要一个值/);
  assert.throws(() => parseArgs(['--unknown']), /未知参数/);
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/pages-setup.mjs', import.meta.url)), '--dry-run'], { encoding: 'utf8', env: { ...process.env, CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_ACCOUNT_ID: '' } });
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.equal(plan.project, 'hongguo-web'); assert.equal(plan.config.production_branch, 'main'); assert.equal(plan.config.deployment_configs.production.d1_databases.DB.id, '<D1 database ID>');
  assert.equal(plan.config.deployment_configs.preview.d1_databases, undefined);
});

test('new Pages project connects Git, binds D1, applies all migrations and triggers main', async () => {
  const { calls, fetcher } = mock(call => {
    if (call.path.endsWith(`/pages/projects/${project}`)) return response(null, 404, [{ code: 8000007, message: 'Project not found' }]);
    if (call.path.endsWith('/d1/database') && call.method === 'GET') { assert.equal(call.search.get('name'), name); return response([]); }
    if (call.path.endsWith('/d1/database') && call.method === 'POST') { assert.deepEqual(requestBody(call), { name }); return response(database); }
    if (call.path.endsWith(`/d1/database/${databaseId}/query`)) { assert.match(requestBody(call).sql, /CREATE TABLE/); return response([{ success: true }, { success: true }]); }
    if (call.path.endsWith('/pages/projects') && call.method === 'POST') { assert.deepEqual(requestBody(call), projectConfig(project, databaseId)); return response(projectResult); }
    if (call.path.endsWith(`/pages/projects/${project}/deployments`)) { assert.equal(call.method, 'POST'); assert.equal(call.body.get('branch'), 'main'); assert.equal(call.headers['Content-Type'], undefined); return response({ id: 'deployment-id' }); }
    throw new Error(`Unexpected ${call.method} ${call.path}`);
  });
  const output = [], result = await setupPages(options(), { token: 'private-token', account, fetcher, log: value => output.push(value) });
  assert.equal(result.url, `https://${project}.pages.dev`); assert.equal(result.deployment.id, 'deployment-id');
  assert.equal(calls.filter(call => call.path.endsWith('/query')).length, 3);
  assert.equal(calls.filter(call => call.path.endsWith('/pages/projects') && call.method === 'POST').length, 1);
  assert.ok(calls.every(call => call.headers.Authorization === 'Bearer private-token'));
  assert.doesNotMatch(output.join('\n'), /private-token/);
});

test('an existing matching Pages project reuses D1 and can skip deployment without overwriting it', async () => {
  const { calls, fetcher } = mock(call => {
    if (call.path.endsWith(`/pages/projects/${project}`)) return response(projectResult);
    if (call.path.endsWith('/d1/database') && call.method === 'GET') return response([database]);
    if (call.path.endsWith('/query')) return response([{ success: true }]);
    throw new Error(`Unexpected ${call.method} ${call.path}`);
  });
  const result = await setupPages(options({ deploy: false }), { token: 'private-token', account, fetcher, log() {} });
  assert.equal(result.deployment, null); assert.equal(result.databaseId, databaseId);
  assert.equal(calls.some(call => call.method === 'PATCH' || call.path.endsWith('/deployments')), false);
});

test('a conflicting project fails before creating or modifying resources', async () => {
  const { calls, fetcher } = mock(call => {
    if (call.path.endsWith(`/pages/projects/${project}`)) return response({ ...projectResult, production_branch: 'other' });
    if (call.path.endsWith('/d1/database') && call.method === 'GET') return response([database]);
    throw new Error(`Unexpected ${call.method} ${call.path}`);
  });
  await assert.rejects(setupPages(options(), { token: 'private-token', account, fetcher, log() {} }), /不会覆盖/);
  assert.equal(calls.length, 2);
});

test('Cloudflare authentication and API errors never echo a token', async () => {
  await assert.rejects(setupPages(options(), { account, fetcher: () => { throw new Error('network should not run'); } }), /缺少 Cloudflare 认证/);
  const client = cloudflareClient({ token: 'private-token', fetcher: async () => response(null, 403, [{ code: 10000, message: 'private-token denied' }]) });
  await assert.rejects(client('/accounts'), error => error.status === 403 && error.message === '[redacted] denied');
});
