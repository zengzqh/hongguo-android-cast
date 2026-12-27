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
const HELP = `创建或验证 Git 连接的 Cloudflare Pages 项目（不需要数据库，也不会删除已有资源）。

用法: npm run pages:setup -- [--project 名称] [--no-deploy] [--dry-run]
默认: 项目 hongguo-web，Git 仓库 ${OWNER}/${REPO}，生产分支 ${BRANCH}。
设置 CLOUDFLARE_API_TOKEN；如使用限定账号的令牌，也需设置 CLOUDFLARE_ACCOUNT_ID。
可从本机环境设置 SITE_PASSWORD，在新项目中配置为 Production 机密；也可在 Dashboard 手动设置或修改。
令牌和密码只从环境读取，不写入仓库或输出。GitHub 仓库必须先在 Cloudflare Pages 授权。
`;

export function parseArgs(args = []) {
  const options = { project: 'hongguo-web', deploy: true, dryRun: false, help: false };
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--no-deploy') options.deploy = false;
    else if (arg === '--project') {
      const value = args[++index];
      if (!value || value.startsWith('--')) throw new Error(`${arg} 需要一个值。`);
      options.project = value;
    } else throw new Error(`未知参数：${arg}`);
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(options.project)) throw new Error('Pages 项目名只能使用 1–63 个小写字母、数字或连字符，且不能以连字符开头或结尾。');
  return options;
}

function environment(password) {
  return { compatibility_date: DATE, compatibility_flags: [...FLAGS], env_vars: { NODE_VERSION: { type: 'plain_text', value: '22' }, ...(password ? { SITE_PASSWORD: { type: 'secret_text', value: password } } : {}) } };
}

export function projectConfig(project, password) {
  return {
    name: project, production_branch: BRANCH,
    build_config: { build_command: BUILD, destination_dir: OUTPUT, root_dir: ROOT },
    deployment_configs: { production: environment(password), preview: environment() },
    source: { type: 'github', config: { owner: OWNER, repo_name: REPO, production_branch: BRANCH, deployments_enabled: true, production_deployments_enabled: true, preview_deployment_setting: 'none', pr_comments_enabled: false } },
  };
}

function errorMessage(error, ...secrets) {
  let message = error?.message || String(error || '未知错误');
  for (const secret of secrets) if (typeof secret === 'string' && secret) message = message.split(secret).join('[redacted]');
  return message;
}

class CloudflareError extends Error {
  constructor(status, errors, secrets) {
    const detail = Array.isArray(errors) ? errors.map(item => item?.message || item?.code).filter(Boolean).join('；') : '';
    super(errorMessage({ message: detail || `Cloudflare API 返回 HTTP ${status}` }, ...secrets));
    this.status = status;
    this.code = Array.isArray(errors) ? errors[0]?.code : undefined;
  }
}

export function cloudflareClient({ token, password, fetcher = globalThis.fetch } = {}) {
  return async (path, { method = 'GET', body, form } = {}) => {
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetcher(`${API}${path}`, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), ...(form ? { body: form } : {}), signal: AbortSignal.timeout(25_000) });
    let data;
    try { data = await response.json(); } catch { data = null; }
    if (!response.ok || data?.success === false) throw new CloudflareError(response.status, data?.errors, [token, password]);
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

const normalize = value => String(value || '').replace(/^\/+|\/+$/g, '');
function checkExisting(project, name) {
  if (!project) return;
  const source = project.source?.config || {}, build = project.build_config || {};
  if (project.production_branch !== BRANCH || project.source?.type !== 'github' || source.owner?.toLowerCase() !== OWNER || source.repo_name?.toLowerCase() !== REPO || normalize(build.root_dir) !== ROOT || normalize(build.destination_dir) !== OUTPUT || build.build_command?.trim() !== BUILD) throw new Error(`Pages 项目 ${name} 已存在，但未连接到指定仓库或构建配置不同；不会覆盖。请使用 --project 指定新的项目名。`);
}

const active = project => ['idle', 'active'].includes(project?.latest_deployment?.latest_stage?.status);

export async function setupPages(options, { token, account, password, fetcher = globalThis.fetch, log = console.log } = {}) {
  if (password && (typeof password !== 'string' || !password.trim() || password.length > 256)) throw new Error('SITE_PASSWORD 必须是非空且不超过 256 个字符；未修改任何资源。');
  if (options.dryRun) {
    log(JSON.stringify({ action: 'dry-run', project: options.project, account: account || '(from /accounts)', config: projectConfig(options.project, password ? '[redacted]' : undefined), passwordConfigured: Boolean(password), deploy: options.deploy }, null, 2));
    return null;
  }
  if (!token) throw new Error('缺少 Cloudflare 认证。请在本机环境设置 CLOUDFLARE_API_TOKEN（不要在聊天中发送）；或在 Cloudflare Dashboard 手动创建 Pages。');
  const client = cloudflareClient({ token, password, fetcher });
  const id = await accountId(client, account), prefix = `/accounts/${id}`;
  let project = await findProject(client, prefix, options.project);
  if (project) {
    checkExisting(project, options.project);
    log(`已确认现有 Pages：${options.project}；不会覆盖已有环境变量。请在 Dashboard 设置或修改 SITE_PASSWORD。`);
  } else {
    try { project = (await client(`${prefix}/pages/projects`, { method: 'POST', body: projectConfig(options.project, password) })).result; }
    catch (error) { if (/github|authorization|integration|repository/i.test(error.message)) throw new Error(`${error.message}；请先在 Cloudflare Pages 的 GitHub 授权中允许 ${OWNER}/${REPO}。`); throw error; }
    if (!project) throw new Error('Cloudflare 未返回新建的 Pages 项目。');
    log(`已创建 Pages：${options.project}`);
  }
  if (!password && !project.deployment_configs?.production?.env_vars?.SITE_PASSWORD) log('尚未设置 SITE_PASSWORD；请在 Pages → Settings → Environment variables 的 Production 设置它，然后重新部署。');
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
  return { account: id, project, deployment, url };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const password = process.env.SITE_PASSWORD ?? process.env.WEB_PASSWORD;
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) console.log(HELP);
    else await setupPages(options, { token: process.env.CLOUDFLARE_API_TOKEN, account: process.env.CLOUDFLARE_ACCOUNT_ID, password });
  } catch (error) { console.error(errorMessage(error, process.env.CLOUDFLARE_API_TOKEN, password)); process.exitCode = 1; }
}
