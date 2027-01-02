# 红果短剧 · 网页版

独立的红果短剧网页端，包含真人剧、漫剧、AI 剧分类、热播榜、搜索、红果链接/数字 ID、剧集详情、播放、收藏追剧和浏览器本地观看历史。打开网页只需输入一个共享访问密码，无邮箱、注册、用户后台或管理员账号。输入正确密码后进入原有短剧网页；目录、搜索、详情、封面、播放及播放设置接口都需要认证。**不提供红果官方账号登录或付费解锁。** 网页版另含直播（M3U）与影视源（苹果 CMS 与 TVBox JSON 配置），见下文。 这是第三方客户端，未获红果官方背书。

## 目录

```text
hongguo-web/
├── api/                    官网代理、环境密码认证与播放缓存
├── functions/api/          Cloudflare Pages Functions 入口
├── public/                 品牌图标、宣传插画、Cloudflare 响应头
├── scripts/pages-setup.mjs Git 连接 Pages 的可重跑创建脚本
├── src/                    React 网页、密码登录、播放设置与本地数据
├── tests/                  官网、认证、播放、部署与浏览器交互测试
├── .env.example            本地密码变量示例（不含真实密码）
├── .gitignore              忽略本地密码和默认 Wrangler 配置
├── package.json            构建、预览、测试与部署脚本
└── package-lock.json       固定依赖版本
```

## 本地运行

需要 Node.js **22.13 或更新的 22.x**。在仓库根目录执行：

```bash
cd hongguo-web
npm ci
cp .env.example .env.local
# 编辑 .env.local，填写 SITE_PASSWORD（不要提交这个文件）
npm run dev
```

默认地址为 `http://localhost:5173`。同一 Vite 服务器同时提供前端和 `/api/*`，不需要另开后端。也可以直接在启动命令的环境中设置 `SITE_PASSWORD`，例如 `SITE_PASSWORD='你的强密码' npm run dev`。密码只由服务端读取，不会打包到浏览器；不要使用 `VITE_` 前缀。建议使用强密码，长度为 1–256 个字符且不能全为空白。没有密码时登录与内容接口会明确返回服务未配置，不能绕过登录。`WEB_PASSWORD` 也可作为兼容别名；推荐统一使用 `SITE_PASSWORD`。

```bash
npm test                # 官网解析、安全校验、密码认证与媒体 Range 测试
npm run test:browser    # 构建并用 headless Chromium 验证密码登录与网页交互
npm run build           # 构建到 dist/
npm run preview         # 预览构建结果，读取本地环境密码
npm run pages:dev       # 构建并使用 Wrangler 模拟 Pages + Functions，端口 8788
```

`npm run pages:dev` 可在 `hongguo-web/.dev.vars` 中设置 `SITE_PASSWORD=你的密码`（该文件已忽略），或使用 Wrangler 的本地变量绑定。浏览器测试中的官网目录与播放数据是明确隔离的测试替身；认证使用独立的测试密码，不需要数据库。生产页面不提供模拟片单或假播放；官网网络、分集可用性、地区限制及官网反爬策略可能随时变化，网页会显示明确错误。

## 通过 Git 部署到 Cloudflare Pages（推荐）

1. 在 Cloudflare Dashboard 打开 **Workers & Pages → Create application → Pages → Connect to Git**，选择 `zengzqh/hongguo-android-cast`。必须选择 **Pages**，不是 **Workers / Workers Builds**。如果旧项目是 Worker，请另建 Pages 项目。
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
   | Functions 兼容设置 | 兼容日期 `2025-12-01`，兼容标志 `nodejs_compat`；生产和使用的预览环境都要设置。 |

4. 在 Pages 项目 **Settings → Environment variables** 的 **Production** 环境添加 `SITE_PASSWORD`，类型选择 **Secret**（如有此选项），值填写你自己的强密码。不要使用 `VITE_SITE_PASSWORD`，不要写入仓库或聊天。无需创建或绑定 D1、KV 或任何数据库，也无需迁移。预览自动部署默认关闭；如需打开，请为 Preview 单独设置不同的密码。
5. 保存并部署。Cloudflare Pages 会自动识别 `functions/api/[[path]].js` 并部署同源 `/api/*`。不要只上传 `dist/` 到纯静态托管，否则密码登录和官网代理不可用。网页导航使用 `#`，刷新不依赖 SPA 路由重写。
6. 打开实际域名 `/api/auth/status`，正常应返回 HTTP 200 和 `configured: true`；再打开网站，输入环境变量中的密码进入。修改密码：在同一环境修改 `SITE_PASSWORD` 并重新部署，旧登录 Cookie 会失效，所有访问者需使用新密码重新登录。

### 新建 Pages：可重跑的 Git 连接脚本

先在 Cloudflare Pages 的 GitHub 授权中允许 `zengzqh/hongguo-android-cast`，再在本机环境设置 Cloudflare API Token（不要在聊天、仓库或日志中放置令牌）。令牌需有账号级 **Cloudflare Pages: Edit**；如为限定账号的令牌，还应设置 `CLOUDFLARE_ACCOUNT_ID`。然后执行：

```bash
cd hongguo-web
npm ci
npm run pages:setup -- --dry-run
npm run pages:setup
# 如果默认名称已被占用，使用新的唯一名称：
npm run pages:setup -- --project hongguo-web-zengzqh
```

脚本只读取 `CLOUDFLARE_API_TOKEN`、可选 `CLOUDFLARE_ACCOUNT_ID` 和可选 `SITE_PASSWORD`。如在本机环境设置了 `SITE_PASSWORD`，脚本会把它配置为新项目的 Production 机密；不输出密码。已有项目只检查仓库及构建设置，不覆盖环境变量，可在 Dashboard 修改密码。`--no-deploy` 只创建/验证配置，`--dry-run` 不需要认证也不会访问网络。脚本不删除任何旧项目或数据。未设置密码时仍可创建项目，但登录不会开放，需在 Dashboard 设置后重新部署。

### 部署与登录排查

| 返回结果或日志 | 处理 |
| --- | --- |
| `/api/auth/status` 返回 HTTP 503，`reason: PASSWORD_NOT_CONFIGURED` | 在 Pages 项目 **Production → Settings → Environment variables** 设置 `SITE_PASSWORD`，然后重新部署。不要使用前端 `VITE_` 变量。 |
| 登录返回 HTTP 401 | 检查输入的密码是否与当前 Production 环境一致；修改密码后需重新登录。 |
| 登录返回 HTTP 429 | 同一 IP 尝试次数过多，稍后按响应的 `Retry-After` 重试。 |
| HTTP 404 / HTML，或页面提示接口未找到 | Pages Functions 未部署；确认项目类型为 Pages、根目录为 `hongguo-web`、输出目录为 `dist`，不要用 `wrangler deploy`。 |
| 日志出现 `Workers-specific command in a Pages project` | 这是项目类型或自定义 Deploy command 错误；使用 Pages 项目并删除 Workers 命令。若面板必须填写，使用 `npx wrangler pages deploy dist --project-name hongguo-web --branch main`。 |
| HTTP 503 / HTML | 查看 Pages Functions 日志，并确认兼容日期 `2025-12-01`、标志 `nodejs_compat`。 |

不需要默认 `wrangler.toml` / `wrangler.json(c)`；生产密码由 Cloudflare Dashboard 或上述脚本管理。若已有旧部署的默认 Wrangler 配置导致环境变量只读，先重新部署移除该配置的 `main` 提交，再在 Dashboard 修改环境变量。旧版本的账号数据不会在此版本读取或删除。

### 可选：Wrangler 手动部署

```bash
cd hongguo-web
npx wrangler login
npm run deploy
```

首次使用时需在 Cloudflare 创建或确认 Pages 项目 `hongguo-web` 并设置 Production 环境变量 `SITE_PASSWORD`。`npm run deploy` 先构建，再执行 `wrangler pages deploy dist --project-name hongguo-web --branch main`，明确发布到 `main` 对应的生产环境。

## Android 6 兼容

- 构建同时输出原生模块包（现代浏览器）和 `nomodule` ES5/SystemJS 旧版包（Chrome 52 级别 WebView，即 Android 6.0 默认内核），旧版包内含 core-js 与 AbortController 补丁。
- 旧版浏览器缺少 CSS grid、aspect-ratio 或 flex gap 时，`src/legacy-features.js` 给 `<html>` 加 `no-grid` / `no-aspect` / `no-flex-gap`，`scripts/legacy-css.mjs` 与 `src/legacy.css` 提供对应的布局回退；现代浏览器不会收到这些类名。
- `npm run check:legacy-syntax` 检查旧版包语法；`npm run test:legacy` 在无台式机的环境里用 headless Chromium 分别以现代模式和旧版模式跑登录与发现页布局。真机 Android 6 尚未验证。

## 功能与边界

- 使用仓库已有的红果官网目录、Android 匿名设备注册、App 搜索与数字分集及 App 播放模型；搜索优先使用应用接口，失败时回退官网搜索，不把推荐当作搜索结果。浏览器只请求同源 `/api/*`，由 Pages Functions 请求固定上游，避免浏览器跨域限制。未登录不能浏览目录、搜索、详情、封面、播放或管理线路；直接打开内容路由同样先登录。
- 仅接受固定的官网及已知媒体/CDN 域名，手动校验跳转；封面和播放代理不会接受任意公网或内网 URL。播放代理支持 `Range`、`HEAD` 和公开 MP4 下载。受支持的 CENC 片源在服务端限量解密后由同源代理交给浏览器，密钥不返回给浏览器；不支持的编码或分片加密明确返回错误。
- App 数字分集校验完整且按顺序展示；不完整或上游拒绝时不伪造全集。官网若只返回前几集的 `v1_` 令牌，会明确标记预览并提供官方入口；不提供付费解锁或模拟片单。网页保留 Android 的「重置播放身份」和「播放线路配置」：播放身份按访问会话隔离，重置不清空观看历史；线路使用 Android 的固定 GitHub 配置与缓存回退，并支持手动刷新。
- 登录只使用服务端环境中的共享密码，不创建用户或存储账号；登录会话使用签名 HttpOnly/SameSite Cookie，生产 HTTPS 加 Secure，默认 7 天。修改环境密码会使旧 Cookie 无效。登录限流与播放缓存为进程内短期缓存，重启或不同实例不会共享；搜索分页与同源播放使用绑定访问会话的短期加密令牌，切换实例不需重新登记或取源；没有 D1、KV 或其他数据库依赖。退出会清除当前浏览器 Cookie，并在当前实例撤销该会话。
- 网页设置入口为 `/#settings`：自动连播、播放倍速、记住播放进度、记住搜索历史、清空观看历史/追剧/搜索历史及播放线路。偏好、追剧、观看历史和搜索历史仅保存在当前浏览器，不上传、不读取红果账号 Cookie。没有用户资料、密码修改或管理后台；密码由部署者通过环境变量修改。
- Android 的原生投屏、电视配对、后台下载、息屏听剧、原生解码、原生 SDK 播放回退、官方账号与云同步不在网页提供；网页使用可移植的 V5 线路。
- **直播**：使用应用内置的直播源，不需要手动添加：4 个公共 M3U 播放列表，以及 31 省各运营商单播列表（与应用 `IptvDefaults` 相同）。频道按分组筛选、搜索，HLS 由 hls.js 播放。RTP/RTSP 等非 HTTP 地址会被忽略。
- **影视源**：应用内置的 20 个苹果 CMS（与应用「精选直连仓」相同，`ac=list` / `ac=detail`），无需添加。分集按应用的规则排序：直链 `.m3u8`/`.mp4` 线路优先于 HTML 分享页；`@Referer=` 会随播放请求转发；某集播放失败会自动切到下一集（最多 3 次）。可另加自定义 CMS 接口。TVBox 页包含：应用内置的 20 站、应用内置的 6 个 TVBox 配置（饭太硬、潇洒、摸鱼儿、南风 XC、TVboxorg 多仓、noimank 多仓）和自定义配置地址；其中 type 1（JSON 接口）站点可用，XML（type 0）与 JS/Jar 爬虫（type 3+）不支持。

### 直播与影视源的安全边界

- 所有上游地址必须是公网 http(s)，且不带账号密码；IP 字面量若落在私网、回环、链路本地或保留段，以及 IPv6 字面量、`localhost`/`.lan` 等本地域名，一律拒绝。
- 每一次重定向都会重新校验，跳转到内网会被拒绝。播放列表与配置有大小上限，请求有 15 秒超时。
- 流代理只转发 Range、内容类型与经校验的公网 Referer（来自 TVBox 的 `@Referer=`），不接受本站以外的 Cookie；m3u8 中的分片、密钥与子播放列表都会改写为经本站代理的地址。
- 这些接口位于访问密码之后，未登录直接返回 401。
- 宣传背景是为网页制作的通用插画，不代表任何真实剧集；目录封面只展示官网返回的真实内容。

本目录代码沿用仓库的 GPL-3.0-only 许可证，见 `LICENSE`。
