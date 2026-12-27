# 构建与部署

[项目首页](../README.md) · [攻略编写与导入](guides.md)

站点使用 Astro 生成静态页面，Starlight 提供攻略阅读界面，Pagefind 生成全文搜索索引。

## 本地运行

使用 [Node.js 24](../.node-version) 和 [pnpm 10](../package.json)。在仓库根目录运行 `pnpm install --frozen-lockfile` 安装依赖。

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 实时预览页面和草稿 |
| `pnpm check` | 校验内容、发布状态、引用和类型 |
| `pnpm build` | 生成 `dist/` 和搜索索引，检查站内链接、锚点与资源 |
| `pnpm preview` | 预览构建结果，使用全文搜索 |

## 幻想生活ｉ上线前复核

常规构建包含[五卷全书与随身册](fli.md)。使用正式 `SITE_URL` 运行 `pnpm test:fli-publication`，核对已构建站点的规范网址、站点地图、搜索范围、无脚本下载、首屏请求和最大静态文件。另见[独立构建](fli.md#打开本地攻略)和[维护与回退](fli.md#维护与回退)。本地验收不触发部署。

## Cloudflare Workers

[wrangler.jsonc](../wrangler.jsonc) 指定目标 Worker 和静态资源目录 `dist/`。用 `SITE_URL` 设置站点地图和规范链接的完整站点地址。`SITE_URL` 优先于 `URL`。两者都未设置时，[站点配置](../scripts/site-url.mjs)只在 [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) 构建 `main` 时使用 `https://game-workshop.perillaroc.workers.dev`。本地和其他分支保持按需配置。更换正式域名时同步更新该默认值。

- **自动部署**　[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) 使用仓库根目录，生产分支为 `main`，构建命令为 `pnpm build`，部署命令为 `pnpm exec wrangler deploy`。
- **本机部署**　用 `pnpm exec wrangler login` 登录，通过 `pnpm run deploy --dry-run` 核对配置和产物。确认目标账户和 Worker 后，运行 `pnpm run deploy` 构建并发布。
