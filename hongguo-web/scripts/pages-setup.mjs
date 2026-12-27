import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const API = 'https://api.cloudflare.com/client/v4';
const OWNER = 'zengzqh';
const REPO = 'hongguo-android-cast';
const BRANCH = 'main';
const ROOT = 'hongguo-web';
const BUILD = 'npm ci && npm run build';
const OUTPUT = 'dist';
const DATE = '2025-12-01';
const FLAGS = ['nodejs_compat'];
const MIGRATIONS = ['0001_accounts.sql', '0002_playback.sql', '0003_admin_bootstrap.sql'];
const HELP = `创建或验证 Git 连接的 Cloudflare Pages 项目与 D1（不会删除已有资源）。

用法: npm run pages:setup -- [--project 名称] [--database 名称] [--no-deploy] [--dry-run]
默认: 项目 hongguo-web，数据库 hongguo-web，Git 仓库 ${OWNER}/${REPO}，生产分支 ${BRANCH}。
设置 CLOUDFLARE_API_TOKEN；如使用限定账号的令牌，也需设置 CLOUDFLARE_ACCOUNT_ID。
令牌只从环境读取，不写入仓库或输出。GitHub 仓库必须先在 Cloudflare Pages 授权。
`;

export function parseArgs(args = []) {
  const options = { project: 'hongguo-web', database: 'hongguo-web', deploy: true, dryRun: false, help: false };
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--no-deploy') options.deploy = false;
    else if (arg === '--project' || arg === '--database') {
      const value = args[++index];
      if (!value || value.startsWith('--')) throw new Error(`${arg} 需要一个值。`);
      options[arg.slice(2)] = value;
    } else throw new Error(`未知参数：${arg}`);
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(options.project)) throw new Error('Pages 项目名只能使用 1–63 个小写字母、数字或连字符，且不能以连字符开头或结尾。');
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(options.database)) throw new Error('D1 名称只能使用 1–64 个字母、数字、下划线或连字符。');
  return options;
}

function environment(databaseId) {
  return { compatibility_date: DATE, compatibility_flags: [...FLAGS], env_vars: { NODE_VERSION: { type: 'plain_text', value: '22' } }, ...(databaseId ? { d1_databases: { DB: { id: databaseId } } } : {}) };
}

export function projectConfig(project, databaseId) {
  return {
    name: project, production_branch: BRANCH,
    build_config: { build_command: BUILD, destination_dir: OUTPUT, root_dir: ROOT },
    deployment_configs: { production: environment(databaseId), preview: environment() },
    source: { type: 'github', config: { owner: OWNER, repo_name: REPO, production_branch: BRANCH, deployments_enabled: true, production_deployments_enabled: true, preview_deployment_setting: 'none', pr_comments_enabled: false } },
  };
}

function errorMessage(error, token) {
  const message = error?.message || String(error || '未知错误');
  return token ? message.split(token).join('[redacted]') : message;
}

class CloudflareError extends Error {
  constructor(status, errors, token) {
    const detail = Array.isArray(errors) ? errors.map(item => item?.message || item?.code).filter(Boolean).join('；') : '';
    super(errorMessage({ message: detail || `Cloudflare API 返回 HTTP ${status}` }, token));
    this.status = status;
    this.code = Array.isArray(errors) ? errors[0]?.code : undefined;
  }
}

export function cloudflareClient({ token, fetcher = globalThis.fetch } = {}) {
  return async (path, { method = 'GET', body, form } = {}) => {
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetcher(`${API}${path}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }), ...(form ? { body: form } : {}), signal: AbortSignal.timeout(25_000) });
    let data;
    try { data = await response.json(); } catch { data = null; }
    if (!response.ok || data?.success === false) throw new CloudflareError(response.status, data?.errors, token);
    if (!data || data.success !== true) throw new Error('Cloudflare API 返回了无法识别的响应。');
    return data;
  };
}

async function accountId(client, explicit) {
  if (explicit) {
    if (!/^[a-f0-9]{32}$/i.test(explicit)) throw new Error('CLOUDFLARE_ACCOUNT_ID 必须是 32 位十六进制账号 ID。');
    return explicit.toLowerCase();
  }
  const data = await client('/accounts?per_page=50');
  const accounts = Array.isArray(data.result) ? data.result : [];
  if (accounts.length !== 1 || !accounts[0]?.id) throw new Error('无法唯一确定 Cloudflare 账号。请设置 CLOUDFLARE_ACCOUNT_ID；限定账号的令牌也应显式设置该变量。');
  return accounts[0].id;
}

async function findProject(client, prefix, project) {
  try { return (await client(`${prefix}/pages/projects/${encodeURIComponent(project)}`)).result; }
  catch (error) { if (error.status === 404 || error.code === 8000007) return null; throw error; }
}

async function findDatabase(client, prefix, name) {
  const query = new URLSearchParams({ name, per_page: '100' });
  const data = await client(`${prefix}/d1/database?${query}`);
  const matches = (Array.isArray(data.result) ? data.result : []).filter(item => item.name === name);
  if (matches.length > 1) throw new Error(`Cloudflare 返回多个同名 D1 数据库：${name}；请使用唯一数据库名。`);
  return matches[0] || null;
}

const normalize = value => String(value || '').replace(/^\/+|\/+$/g, '');
function checkExisting(project, name, databaseId) {
  if (!project) return;
  const source = project.source?.config || {};
  const build = project.build_config || {};
  if (project.production_branch !== BRANCH || project.source?.type !== 'github' || source.owner?.toLowerCase() !== OWNER || source.repo_name?.toLowerCase() !== REPO || normalize(build.root_dir) !== ROOT || normalize(build.destination_dir) !== OUTPUT || build.build_command?.trim() !== BUILD) throw new Error(`Pages 项目 ${name} 已存在，但未连接到指定仓库或构建配置不同；不会覆盖。请使用 --project 指定新的项目名。`);
  if (!databaseId || project.deployment_configs?.production?.d1_databases?.DB?.id !== databaseId) throw new Error(`Pages 项目 ${name} 已存在，但未绑定指定的 D1 数据库 DB；不会覆盖。请使用新的项目名，或在 Dashboard 手动确认绑定。`);
}

async function migrate(client, prefix, databaseId) {
  for (const name of MIGRATIONS) {
    const sql = await readFile(new URL(`../migrations/${name}`, import.meta.url), 'utf8');
    const data = await client(`${prefix}/d1/database/${encodeURIComponent(databaseId)}/query`, { method: 'POST', body: { sql } });
    if (!Array.isArray(data.result) || !data.result.length || data.result.some(item => item?.success === false)) throw new Error(`D1 迁移失败：${name}。`);
  }
}

const active = project => ['idle', 'active'].includes(project?.latest_deployment?.latest_stage?.status);

export async function setupPages(options, { token, account, fetcher = globalThis.fetch, log = console.log } = {}) {
  if (options.dryRun) {
    log(JSON.stringify({ action: 'dry-run', project: options.project, database: options.database, account: account || '(from /accounts)', config: projectConfig(options.project, '<D1 database ID>'), migrations: MIGRATIONS, deploy: options.deploy }, null, 2));
    return null;
  }
  if (!token) throw new Error('缺少 Cloudflare 认证。请在本机环境设置 CLOUDFLARE_API_TOKEN（不要在聊天中发送）；或在 Cloudflare Dashboard 手动创建 Pages。');
  const client = cloudflareClient({ token, fetcher });
  const id = await accountId(client, account), prefix = `/accounts/${id}`;
  let project = await findProject(client, prefix, options.project);
  let database = await findDatabase(client, prefix, options.database);
  if (project && !database) throw new Error(`Pages 项目 ${options.project} 已存在，但未找到指定 D1 数据库；不会创建或覆盖。请使用新的项目名。`);
  if (project) checkExisting(project, options.project, database.uuid || database.id);
  if (!database) {
    database = (await client(`${prefix}/d1/database`, { method: 'POST', body: { name: options.database } })).result;
    log(`已创建 D1：${options.database}`);
  } else log(`使用现有 D1：${options.database}`);
  const databaseId = database?.uuid || database?.id;
  if (!databaseId) throw new Error('Cloudflare 未返回 D1 数据库 ID。');
  await migrate(client, prefix, databaseId);
  log(`已应用 ${MIGRATIONS.length} 个 D1 迁移。`);
  if (!project) {
    try { project = (await client(`${prefix}/pages/projects`, { method: 'POST', body: projectConfig(options.project, databaseId) })).result; }
    catch (error) { if (/github|authorization|integration|repository/i.test(error.message)) throw new Error(`${error.message}；请先在 Cloudflare Pages 的 GitHub 授权中允许 ${OWNER}/${REPO}。`); throw error; }
    if (!project) throw new Error('Cloudflare 未返回新建的 Pages 项目。');
    log(`已创建 Pages：${options.project}`);
  } else log(`已确认现有 Pages：${options.project}`);
  let deployment = null;
  if (options.deploy && !active(project)) {
    const form = new FormData(); form.append('branch', BRANCH);
    deployment = (await client(`${prefix}/pages/projects/${encodeURIComponent(options.project)}/deployments`, { method: 'POST', form })).result;
    log(`已请求 main 部署：${deployment?.id || 'Cloudflare 未返回部署 ID'}`);
  } else if (active(project)) log('Cloudflare 已有正在运行的生产部署，未重复触发。');
  const domain = project.subdomain || project.domains?.[0] || `${options.project}.pages.dev`;
  const url = `https://${domain.includes('.') ? domain : `${domain}.pages.dev`}`;
  log(`生产地址：${url}`);
  log(`部署完成后检查：${url}/api/auth/status`);
  return { account: id, project, databaseId, deployment, url };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) console.log(HELP);
    else await setupPages(options, { token: process.env.CLOUDFLARE_API_TOKEN, account: process.env.CLOUDFLARE_ACCOUNT_ID });
  } catch (error) { console.error(errorMessage(error, process.env.CLOUDFLARE_API_TOKEN)); process.exitCode = 1; }
}
