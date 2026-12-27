# 红果短剧 · 网页版

独立的红果短剧网页端，包含真人剧、漫剧、AI 剧分类、热播榜、搜索、红果链接/数字 ID、剧集详情、官网公开分集播放、收藏追剧和浏览器本地观看历史。**不包含 IPTV、TVBox、其他影视来源、账号登录或付费解锁。** 这是第三方客户端，未获红果官方背书。

## 目录

```text
hongguo-web/
├── api/                    同源 API 与官网数据解析
├── functions/api/          Cloudflare Pages Functions 入口
├── public/                 品牌图标、宣传插画、Cloudflare 响应头
├── src/                    React 网页与本地追剧/历史存储
├── tests/                  API 单元测试与浏览器交互测试
├── wrangler.toml          Cloudflare Pages 项目配置
├── package.json            构建、预览、测试与部署脚本
└── package-lock.json       固定依赖版本
```

## 本地运行

需要 Node.js **22**（最低 20.19）。在仓库根目录执行：

```bash
cd hongguo-web
npm ci
npm run dev
```

默认地址为 `http://localhost:5173`。同一 Vite 服务器同时提供前端和 `/api/*`，不需要另开后端。可使用 `npm run build` 生成 `dist/`，使用 `npm run preview` 预览构建结果。

```bash
npm test                # 官网解析、安全校验、API 与媒体 Range 测试
npm run test:browser    # 构建并用 headless Chromium 验证网页交互
npm run pages:dev       # 构建并使用 Wrangler 模拟 Cloudflare Pages + Functions
```

浏览器测试中的目录与播放数据为明确隔离的测试替身；生产页面不提供模拟片单或假播放。官网网络、分集可用性、地区限制及官网反爬策略可能随时变化；网页会显示明确错误，不会伪造成功。

## 通过 Git 部署到 Cloudflare Pages（推荐）

1. 在 Cloudflare Dashboard 打开 **Workers & Pages → Create application → Pages → Connect to Git**，选择 `zengzqh/hongguo-android-cast`。
2. 生产分支选择 `main`。如果当前修改仍在 PR 中，先合并到 `main`。
3. 填写项目设置：

   | 设置 | 值 |
   | --- | --- |
   | Framework preset | `None`（或 `Vite`，但必须手动保留下列值） |
   | Root directory | `hongguo-web` |
   | Build command | `npm ci && npm run build` |
   | Build output directory | `dist` |
   | Node.js 版本 | 设置环境变量 `NODE_VERSION=22` |

4. 保存并部署。Cloudflare Pages 会自动识别根目录下的 `functions/api/[[path]].js`，并把 `/api/*` 部署为同源 Functions。不要只上传 `dist/` 到纯静态托管，否则目录、搜索、封面与播放接口不可用。
5. 后续推送到 `main` 时 Cloudflare 自动重新构建。其他分支的预览部署同样使用相同配置。网页导航使用 `#`，刷新和分享剧集链接不依赖 SPA 路由重写。

不需要 API Key、Cloudflare 账号令牌、环境密钥或额外数据库。Cloudflare Pages Git 集成即可完成部署；不必在仓库根目录添加 GitHub Actions 工作流。所有网页及部署相关文件都在 `hongguo-web/`，不会改动现有 Android、桌面或 IPTV 项目。

### 可选：Wrangler 手动部署

```bash
cd hongguo-web
npx wrangler login
npm run deploy
```

首次使用时需在 Cloudflare 中创建或确认项目 `hongguo-web`。`npm run deploy` 会先构建，再执行 `wrangler pages deploy dist --project-name hongguo-web`。Wrangler 本地模拟使用 `npm run pages:dev`，默认端口 `8788`。

## 功能与边界

- 使用仓库已有的红果官网公开目录、搜索、详情和播放协议；浏览器只请求同源 `/api/*`，由 Pages Functions 请求红果官网，避免浏览器跨域限制。
- 仅接受固定的官网及已知媒体/CDN 域名，手动校验跳转；封面和播放代理不会接受任意公网或内网 URL。播放代理支持 `Range`、`HEAD` 和公开 MP4 下载；不能代理任意视频。
- 官网页若只返回前几集的 `v1_` 令牌，会按官网实际返回展示，不推断完整分集。其余分集提供官方入口，不提供付费解锁或模拟片单。
- 追剧、观看历史和搜索历史使用浏览器 `localStorage`，不跨设备同步、不上传、不读取账号 Cookie；清理浏览器数据会丢失本地记录。
- 此网页不实现 Android 原生投屏、后台下载、官方账号同步、签名 App 片源或第三方源。浏览器播放与下载能力取决于官网公开范围、媒体编码及浏览器支持。
- 宣传背景是为网页制作的通用插画，不代表任何真实剧集；目录封面只展示官网返回的真实内容。

本目录代码沿用仓库的 GPL-3.0-only 许可证，见 `LICENSE`。
