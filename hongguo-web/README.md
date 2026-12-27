# 红果短剧 · 网页版

独立的红果短剧网页端，包含真人剧、漫剧、AI 剧分类、热播榜、搜索、红果链接/数字 ID、剧集详情、播放、收藏追剧和浏览器本地观看历史。网页打开先显示登录，登录后才可浏览与观看；关闭公开注册，仅管理员可在后台添加用户。新增与 Android 对应的匿名播放身份重置及播放线路配置，并保留管理员用户后台、账号资料与密码、播放偏好及本地数据设置。**不包含 IPTV、TVBox、其他影视来源、红果官方账号登录或付费解锁。** 这是第三方客户端，未获红果官方背书。

## 目录

```text
hongguo-web/
├── api/                    官网代理、账号 API、D1 存储与本地 SQLite
├── functions/api/          Cloudflare Pages Functions 入口
├── migrations/             Cloudflare D1 账号数据库迁移
├── public/                 品牌图标、宣传插画、Cloudflare 响应头
├── scripts/pages-setup.mjs Git 连接 Pages、D1 绑定与迁移的可重跑创建脚本
├── src/                    React 网页、登录/设置/后台与本地追剧、历史存储
├── tests/                  官网、账号权限、API 与浏览器交互测试
├── wrangler.local.toml     仅用于本地 D1 迁移，不含生产数据库 ID
├── .gitignore              忽略默认 Wrangler 配置，生产绑定在 Cloudflare Dashboard 管理
├── package.json            构建、预览、测试、数据库与部署脚本
└── package-lock.json       固定依赖版本
```

## 本地运行

需要 Node.js **22.13 或更新的 22.x**。在仓库根目录执行：

```bash
cd hongguo-web
npm ci
npm run dev
```

默认地址为 `http://localhost:5173`。同一 Vite 服务器同时提供前端和 `/api/*`，不需要另开后端。账号使用自动初始化的本地 SQLite，文件位于 `.wrangler/web-local.sqlite`，不会提交 Git。可用 `HONGGUO_WEB_DB` 指定其他本地文件。

内置管理员由后端代码在首次访问账号接口时自动初始化；不需要管理员初始化密钥。密码只以盐值 PBKDF2 哈希保存，首次登录后建议立即修改。若邮箱已有账号，不会覆盖其密码、昵称、偏好或会话；已有管理员直接保留，已有普通账号不会自动提权，并在账号状态及登录页明确提示冲突（`BUILTIN_ADMIN_EMAIL_CONFLICT`），由已有管理员调整权限或由部署者处理。普通用户由管理员在 `/#admin` 的「新增用户」创建，公开注册接口已关闭。

```bash
npm test                # 官网解析、安全校验、账号/权限及媒体 Range 测试
npm run test:browser    # 构建并用 headless Chromium 验证网页、登录、后台和设置
npm run build           # 构建到 dist/
npm run preview         # 预览构建结果，账号仍使用本地 SQLite
npm run db:local        # 将迁移应用到 Wrangler 本地 D1
npm run pages:dev       # 构建并使用 Wrangler 模拟 Pages + Functions + 本地 D1，端口 8788
```

浏览器测试中的官网目录与播放数据为明确隔离的测试替身；账号流程使用独立、临时的真实 SQLite。生产页面不提供模拟片单或假播放；内置管理员仅用于首次初始化。官网网络、分集可用性、地区限制及官网反爬策略可能随时变化；网页会显示明确错误，不会伪造成功。

## 通过 Git 部署到 Cloudflare Pages（推荐）

1. 在 Cloudflare Dashboard 打开 **Workers & Pages → Create application → Pages → Connect to Git**，选择 `zengzqh/hongguo-android-cast`。必须选择 **Pages**，不是 **Workers / Workers Builds**；如果已有的是 Worker 项目，需另建 Pages 项目，不能只靠修改环境变量转换。
2. 生产分支选择 `main`。如果修改仍在 PR 中，先合并到 `main`。
3. 填写项目设置：

   | 设置 | 值 |
   | --- | --- |
   | Framework preset | `None`（或 `Vite`，但必须手动保留下列值） |
   | Root directory | `hongguo-web` |
   | Build command | `npm ci && npm run build` |
   | Build output directory | `dist` |
   | Deploy command（仅当面板提供此字段） | 留空，让 Pages 自动部署；如必须填写，使用 `npx wrangler pages deploy dist --project-name hongguo-web --branch main`。不要填写 `npx wrangler deploy`。 |
   | Node.js 版本 | 设置环境变量 `NODE_VERSION=22`（至少 22.13）；仓库的 `hongguo-web/.node-version` 也固定主版本为 22。 |
   | Functions 兼容设置（Dashboard） | 兼容日期 `2025-12-01`，兼容标志 `nodejs_compat`；生产和使用的预览环境都要设置。 |

4. 在 Cloudflare Dashboard 打开 **Workers & Pages → D1 → Create database**，创建 `hongguo-web`。在 Pages 项目 **Settings → Bindings**（部分界面为 **Settings → Functions → D1 database bindings**）中，选择 **Production**，点击 **Add → D1 database**，绑定名填 `DB`，选择该数据库。预览环境如需使用，请单独绑定另一数据库；不要把生产账号数据绑定给公开的预览环境。保存后重新部署，绑定才生效。
5. 在本机登录 Cloudflare 并运行迁移（首次部署或数据库变更时执行）：

   ```bash
   cd hongguo-web
   npx wrangler login
   npm run db:migrate
   ```

   该脚本按顺序执行 `0001_accounts.sql`、`0002_playback.sql` 和 `0003_admin_bootstrap.sql`。也可在 Cloudflare D1 控制台执行同一 SQL。Functions 首次收到账号请求时也会执行幂等建表并初始化内置管理员；绑定必须已经配置。生产数据库 ID 不写入仓库，绑定由 Dashboard 管理。
6. 不需要配置 `ADMIN_SETUP_TOKEN`。部署后打开网站登录页，使用内置管理员账号登录；首次登录后建议修改密码。新用户只能由管理员在后台「新增用户」创建。
7. 保存并部署。Cloudflare Pages 会自动识别 `functions/api/[[path]].js` 并部署同源 `/api/*`。不要只上传 `dist/` 到纯静态托管，否则官网代理、登录和后台接口不可用。后续推送 `main` 时自动构建；网页导航使用 `#`，刷新不依赖 SPA 路由重写。

`npm run db:local` 使用独立的 Wrangler D1（`wrangler.local.toml` 中的 ID 仅用于本机）；`npm run dev` / `npm run preview` 使用本地 SQLite，两者数据互不共享。生产使用 Dashboard 的 D1 绑定；不需要在仓库根目录添加 GitHub Actions 工作流。所有网页及部署相关文件均在 `hongguo-web/`。

### 新建 Pages：可重跑的 Git 连接脚本

如需重新创建项目，可先在 Cloudflare Pages 的 GitHub 授权中允许 `zengzqh/hongguo-android-cast`，再在本机环境设置 Cloudflare API Token（不要在聊天、仓库或日志中放置令牌）。令牌需有账号级 **Cloudflare Pages: Edit** 和 **D1: Edit**；如为限定账号的令牌，还应设置 `CLOUDFLARE_ACCOUNT_ID`。然后执行：

```bash
cd hongguo-web
npm ci
npm run pages:setup -- --dry-run
npm run pages:setup
# 如果默认名称已被占用，使用新的唯一名称：
npm run pages:setup -- --project hongguo-web-zengzqh
```

脚本仅从环境读取 `CLOUDFLARE_API_TOKEN` 和可选的 `CLOUDFLARE_ACCOUNT_ID`。它会检查是否已有同名 Pages；如果配置冲突则停止且不覆盖。它会复用同名 D1 或创建新 D1，应用三个幂等迁移，创建连接 `main` 的 Git Pages 项目，绑定生产 `DB`、兼容设置与 Node 22，并触发生产部署。预览自动部署关闭，不绑定生产数据库。可用 `--database 名称` 指定 D1，`--no-deploy` 只创建/验证配置，`--dry-run` 不需要认证也不会访问网络。若 Cloudflare 返回 GitHub 授权错误，请在 Dashboard 先授权仓库，再重新运行。脚本不删除旧项目或数据，也不会输出令牌。

### 部署报错：Workers-specific command in a Pages project

如果日志出现 `It looks like you've run a Workers-specific command in a Pages project`，说明部署步骤执行了 `wrangler deploy`（Workers 命令），而旧版本的 `wrangler.toml` 明确配置为 Pages；这不是 D1、管理员密钥或前端构建错误。请检查：

- 当前项目是否创建为 **Workers / Workers Builds**：如果是，请改建 **Pages → Connect to Git** 项目，设置根目录 `hongguo-web`、生产分支 `main`，并重新配置 D1 绑定与环境变量。若名称已被 Worker 占用，可给 Pages 使用其他项目名，并同步修改手动部署命令中的 `--project-name`。
- 如果已经是 Pages 项目且有自定义 Deploy command：删除该字段，让 Pages 自动部署；如果面板不允许留空，使用 `npx wrangler pages deploy dist --project-name hongguo-web --branch main`。不要使用 `npx wrangler deploy`，也不要把它加到 Build command。
- 只需在 `main` 重新部署；不要在仓库根目录部署。不要为了绕过这个错误添加默认 `wrangler.toml` / `wrangler.json(c)`，否则 Cloudflare 会再次把配置文件作为唯一来源。

### 绑定加号灰色 / 无法添加

Cloudflare Pages 一旦从默认 `wrangler.toml` / `wrangler.json(c)` 读取到 `pages_build_output_dir`，配置文件就成为唯一来源，Dashboard 中相同字段只读，**绑定加号会不可用**。旧版本仓库含该字段但没有生产 D1 绑定，导致不能从 Dashboard 添加。现版本已移除默认 Wrangler 文件，保留仅供本地使用的 `wrangler.local.toml`；生产的兼容设置、D1 绑定和机密由 Dashboard 管理。

1. 确认 `main` 已包含此修改，并在 Cloudflare 重新部署 `main`（仅改 Dashboard 不会移除旧部署的配置文件）。
2. 在 Pages 项目选择 **Settings → Bindings**，切换到 **Production**，添加 **D1 database**，绑定名 `DB`，选择实际数据库。
3. 在 **Settings → Functions** 确认兼容日期 `2025-12-01`、兼容标志 `nodejs_compat`；保存后重新部署。若仍显示只读，确认最新部署使用了删除默认配置后的提交，不要重新添加默认 Wrangler 文件。

参考：[Cloudflare 官方说明：Wrangler 配置是唯一来源，删除后重新部署即可恢复 Dashboard 编辑](https://developers.cloudflare.com/pages/functions/wrangler-configuration/#source-of-truth)。

### 登录显示“账号服务不可用”

先在实际部署域名打开 `/api/auth/status`（例如 `https://你的域名/api/auth/status`），不需要登录；正常应返回 JSON，且 `configured` 为 `true`、`registrationOpen` 为 `false`。`registrationReady:true` 为兼容字段，表示账号表就绪，不代表允许公开注册。

| 返回结果 | 处理 |
| --- | --- |
| HTTP 503，`reason: DB_NOT_BOUND` | 在 Pages 项目 **Production → Settings → Bindings** 添加类型为 **D1 database** 的绑定，名称必须是 `DB`；保存后重新部署。 |
| HTTP 503，`reason: DB_INVALID_BINDING` | `DB` 不是有效的 D1 绑定；检查是否误填为普通环境变量或选错资源类型。 |
| HTTP 503，`reason: DB_INIT_FAILED` | 检查 D1 数据库及迁移；在 `hongguo-web/` 运行 `npm run db:migrate`，并查看 Pages Functions 日志。 |
| HTTP 503，`reason: AUTH_RATE_LIMIT_FAILED` | 账号数据库已连接，但登录限流查询失败；先重试，如持续失败请查看 Pages Functions 日志，不必仅凭此错误重新绑定 D1。 |
| HTTP 503，`reason: ACCOUNT_SERVICE_ERROR` | 查看响应中的 `stage` 与 Pages Functions 同阶段日志；`setup-status` 表示账号状态查询，`login` 表示登录流程，`session-lookup` 表示会话查询。 |
| HTTP 503，`reason: DB_SCHEMA_MISMATCH` | 账号所需的表或列不完整；检查 D1 旧表结构及迁移，不要直接删除生产数据。 |
| HTTP 200，`bootstrapError: BUILTIN_ADMIN_EMAIL_CONFLICT` | 内置邮箱已被普通账号占用；不会自动覆盖或提权。请由已有管理员调整权限，或由部署者处理；其他账号仍可登录。 |
| HTTP 404 / HTML，或页面提示接口未找到 | Pages Functions 未部署；确认项目类型为 Pages、根目录为 `hongguo-web`、输出目录为 `dist`，不要用 `wrangler deploy`。 |
| HTTP 403，`code: REGISTRATION_DISABLED`（`/api/auth/register`） | 公开注册已关闭；用户只能由管理员在 `/#admin` 的「新增用户」创建。 |
| HTTP 503 / HTML | 查看最新 Pages Functions 日志，并确认兼容日期 `2025-12-01`、标志 `nodejs_compat`。 |

网页登录页会显示具体错误，并提供「重新检查」按钮；修复配置并重新部署后可直接重试，无需清空浏览器数据。账号服务就绪以 `/api/auth/status` 为准；即使旧会话查询失败，仍可继续登录。若浏览器仍显示旧版本，请重新部署 `main` 并强制刷新页面。

### 可选：Wrangler 手动部署

```bash
cd hongguo-web
npx wrangler login
npm run deploy
```

首次使用时需在 Cloudflare 创建或确认 Pages 项目 `hongguo-web`，并先配置上述 D1 绑定。内置管理员由代码初始化，不需要初始化密钥。`npm run deploy` 先构建，再执行 `wrangler pages deploy dist --project-name hongguo-web --branch main`，明确发布到 `main` 对应的生产环境。

## 功能与边界

- 使用仓库已有的红果官网目录、搜索及 Android 的匿名设备注册、数字分集和 App 播放模型；浏览器只请求同源 `/api/*`，由 Pages Functions 请求固定上游，避免浏览器跨域限制。未登录不能浏览目录、搜索、详情、封面、播放或管理线路；直接打开内容路由同样先登录。
- 仅接受固定的官网及已知媒体/CDN 域名，手动校验跳转；封面和播放代理不会接受任意公网或内网 URL。播放代理支持 `Range`、`HEAD` 和公开 MP4 下载；不能代理任意视频。受支持的 CENC 片源在服务端限量解密后由同源代理交给浏览器，密钥不返回给浏览器；不支持的编码或分片加密明确返回错误，不伪造可播放。
- App 数字分集校验完整且按顺序展示；不完整或上游拒绝时不伪造全集。官网若只返回前几集的 `v1_` 令牌，会明确标记预览并提供官方入口；不提供付费解锁或模拟片单。网页保留 Android 的「重置播放身份」和「播放线路配置」：身份按网页账号隔离，重置不清空观看历史；线路使用 Android 的固定 GitHub 配置与缓存回退，并支持手动刷新。
- 网页账号独立于红果官方账号。登录、资料、密码、管理员用户管理使用 Cloudflare D1；密码使用独立随机盐和 PBKDF2-SHA-256，登录会话使用 HttpOnly/SameSite Cookie，生产 HTTPS 加 Secure；同源校验和登录限流已启用。公开注册已关闭，只有管理员可添加用户。没有邮件验证或邮件找回；忘记密码可由管理员重置。
- 管理后台入口为 `/#admin`，可搜索、创建、停用/启用、设置角色、重置密码及删除用户。后台接口强制管理员权限，不能删除、停用或降级当前管理员，也不能移除最后一位启用中的管理员。
- 网页设置入口为 `/#settings`：账号资料/密码、自动连播、播放倍速、记住播放进度、记住搜索历史、清空观看历史/追剧/搜索历史及关于信息。未登录时不显示设置页；登录后播放偏好保存在网页账号并跨设备同步。追剧、观看历史和搜索历史仍只保存在当前浏览器，不上传、不读取红果账号 Cookie。
- Android 的原生投屏、电视配对、后台下载、息屏听剧、原生解码、原生 SDK 播放回退、IPTV、TVBox、外部影视源、官方账号与云同步不在网页提供；网页使用可移植的 V5 线路，并在设置页明确说明浏览器边界。
- 宣传背景是为网页制作的通用插画，不代表任何真实剧集；目录封面只展示官网返回的真实内容。

本目录代码沿用仓库的 GPL-3.0-only 许可证，见 `LICENSE`。
