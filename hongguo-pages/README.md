# 红果短剧网页版 - Cloudflare Pages 部署版

这是红果短剧的第三方网页客户端，专为 **Android 6 (WebView ~Chrome 48-51)** 兼容设计，可在 Cloudflare Pages 上部署。

## ✨ 特性

- **零构建单文件** - `public/index.html` 包含所有 HTML/CSS/JS，无需构建步骤
- **Android 6 兼容** - ES5 语法 + Promise/fetch/Object.assign/Array.from/CustomEvent/Element.closest polyfill
- **完整功能** - 发现短剧、热播榜、搜索(支持分享链接/ID解析)、我的追剧、观看历史、剧集详情、视频播放、设置
- **本地存储** - 追剧、历史、搜索记录、偏好设置全存在 localStorage，不上传
- **无登录跳转** - 仅需输入访问密码即可进入，无官方账号关联
- **响应式布局** - 侧边栏/移动端底栏自适应，支持 320px 以上宽度
- **视频播放** - 原生 `<video>` + 代理流播放，支持 CENC 解密、Range 请求、下载
- **Hero 图内嵌** - Base64 编码，无外部图片依赖

## 📁 项目结构

```
hongguo-pages/
├── wrangler.toml          # Cloudflare Pages 配置
├── package.json           # 依赖和脚本
├── public/
│   ├── index.html         # 主页面 (单文件，含所有逻辑)
│   ├── _headers           # HTTP 头配置
│   └── _redirects         # 路由重写
├── functions/
│   └── api/               # Cloudflare Pages Functions (API 端点)
│       ├── auth/
│       │   ├── login.mjs
│       │   ├── logout.mjs
│       │   ├── status.mjs
│       │   └── session.mjs
│       ├── catalog.mjs
│       ├── search.mjs
│       ├── detail/
│       │   └── [seriesId].mjs
│       ├── playback/
│       │   ├── [seriesId]/
│       │   │   └── [vid].mjs
│       │   ├── config.mjs
│       │   └── identity.mjs
│       ├── media/
│       │   └── [seriesId]/
│       │       └── [vid].mjs
│       ├── cover.mjs
│       └── resolve.mjs
└── lib/                   # 共享库
    ├── account.mjs
    ├── official.mjs
    ├── playback-config.mjs
    ├── app-playback.mjs
    ├── app-search.mjs
    ├── playback-store.mjs
    ├── playback-token.mjs
    ├── cenc.mjs
    ├── sm3.mjs
    └── handler.mjs
```

## 🚀 部署步骤

### 1. 安装依赖
```bash
cd hongguo-pages
npm install
```

### 2. 配置环境变量
在 Cloudflare Pages 项目设置中添加以下环境变量：

| 变量名 | 说明 | 示例 |
|--------|------|------|
| `ACCESS_PASSWORD` | 访问密码(必填) | `your-secure-password` |
| `SITE` | 红果官网地址 | `https://hongguoduanju.com` |
| `UA` | 请求 User-Agent | `Mozilla/5.0...` |

### 3. 创建 KV 命名空间 (可选，用于持久化播放身份)
```bash
# 生产环境
wrangler kv:namespace create PLAYBACK_STORE
# 预览环境
wrangler kv:namespace create PLAYBACK_STORE --preview
```
将生成的 ID 填入 `wrangler.toml` 的 `kv_namespaces` 部分。

### 4. 本地开发
```bash
npm run dev
# 访问 http://localhost:8788
```

### 5. 部署到 Cloudflare Pages
```bash
# 生产环境
npm run deploy

# 或预览环境
npm run preview
```

## 🔧 环境变量说明

### 必填
- `ACCESS_PASSWORD` - 用户登录时输入的访问密码

### 可选
- `SITE` - 红果官网域名，默认 `https://hongguoduanju.com`
- `UA` - 请求官网时的 User-Agent
- `APP_FALLBACK_UA` - App 接口调用时的 User-Agent
- `APP_MEDIA_UA` - 视频播放请求时的 User-Agent

## 📱 Android 6 WebView 兼容性

本项目针对 Android 6 (WebView 48-51) 进行了专门适配：

- ✅ 无箭头函数、const/let、模板字符串、解构赋值
- ✅ 无 ES6 模块、类语法、async/await (使用 Promise.then 链)
- ✅ 内置 Promise/fetch/Object.assign/Array.from/CustomEvent/Element.closest polyfill
- ✅ 所有 SVG 图标内联为字符串，无需外部资源
- ✅ CSS 变量带有回退值，Grid/Flex 布局有降级方案

## 🔌 API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/auth/login` | POST | 密码登录 |
| `/api/auth/logout` | POST | 登出 |
| `/api/auth/status` | GET | 检查服务状态 |
| `/api/auth/session` | GET | 获取会话信息 |
| `/api/catalog` | GET | 获取分类/榜单列表 |
| `/api/search` | GET | 搜索短剧 |
| `/api/detail/:seriesId` | GET | 获取剧集详情 |
| `/api/playback/:seriesId/:vid` | GET | 获取播放信息 |
| `/api/media/:seriesId/:vid` | GET/HEAD | 视频流代理 |
| `/api/cover` | GET | 封面图代理 |
| `/api/resolve` | GET | 解析分享链接 |
| `/api/playback/config` | GET/POST | 播放配置 |
| `/api/playback/identity` | GET/DELETE | 播放身份管理 |

## ⚠️ 注意事项

1. **非官方产品** - 这是第三方客户端，非红果官方出品
2. **内容来源** - 所有内容来自红果官网公开接口
3. **无付费解锁** - 不提供 VIP/付费分集解锁功能
4. **数据本地化** - 所有用户数据仅存储在浏览器 localStorage
5. **仅供学习** - 请遵守相关法律法规及网站服务条款

## 📄 许可证

GPL-3.0-only - 详见 [LICENSE](../LICENSE)

## 🔗 相关链接

- [原项目仓库](https://github.com/zengzqh/hongguo-android-cast)
- [红果官网](https://hongguoduanju.com/)
- [Cloudflare Pages 文档](https://developers.cloudflare.com/pages/)