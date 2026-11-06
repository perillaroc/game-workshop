# Perillaroc 游戏工坊

一个以游戏为入口的中文个人攻略与工具站。首页和游戏专区由 Astro 生成，攻略使用 Starlight，静态搜索使用 Pagefind。

## 阅读已迁入的攻略

在仓库根运行 `pnpm install --frozen-lockfile`、`pnpm build`、`pnpm preview --port 4322`，打开终端显示的地址。从首页选择游戏后，可以按原稿顺序阅读，也可以从速查表点进角色详情。《结合》和《歧路旅人0》的角色速查在第二篇，《风花雪月》在第三篇。《歧路旅人0》还可以从阵容表点选队员，从附录技能索引跳到对应职业或同伴的技能小节。构建预览支持中文正文搜索。

工作区 `guide/` 中有三份 Markdown 原稿。网站构建所需正文已存入本仓库，原稿目录仅用于迁移核对。

| 原稿 | 迁移进度 |
| --- | --- |
| 《火焰纹章：结合》全角色培养攻略 | 已迁入八个部分，41 名角色各有详情页。游戏版本、评级、存疑数值和来源沿用原稿，原稿没有配图 |
| 《火焰纹章 风花雪月》全角色培养攻略（K3） | 已迁入培养系统总论、角色培养详解和横向总结，共 51 页。39 名角色各有详情页，速查表可直接跳转，队伍构筑覆盖四条路线 |
| 歧路旅人0 角色培养与队伍攻略 | 已迁入第二版全六篇，共 87 页。包含主角八职业、35 名同伴、16 组前后排配对和 7 套分阶段阵容 |

《歧路旅人0》的[原稿锚点映射](docs/migrations/octopath-traveler-0-anchors.json)记录了 6 个篇入口和 80 个章节在 `/games/octopath-traveler-0/guide/` 下的地址。各章的小节沿用原稿 ID。例如 `#chapter_C06` 对应梅西的 `characters/c06/`，`#section_C06_03` 对应 `characters/c06/#section_C06_03`。

## 打开测试站

在本仓库目录运行以下命令。使用 pnpm 10.33.2，安装时会同时获取项目锁定的 Node.js 24.22.2。

```sh
pnpm install --frozen-lockfile
pnpm demo
```

打开终端显示的本地地址。依次进入《潮汐图志》、选择“开始阅读”、翻到《雾湾测深》。搜索“信标”应找到本章，切到“全站”后也能找到《余烬驿站》中的章节。搜索框可用 Ctrl/Cmd + K 打开，按 Esc 返回阅读。

两款游戏、章节、工具及游戏封面均为测试资料。每次运行 `pnpm demo` 都会从当前源码和 `tests/fixtures/` 创建独立工程副本，用与正式站相同的流程生成 HTML 和搜索索引，再启动本机预览。修改测试内容后重新运行即可查看。仅需要测试静态文件时用 `pnpm demo:build`，输出位置会显示在终端。临时工程位于已忽略的 `.workshop-demo/`。

## 编辑和构建正式内容

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 热更新预览 `src/content/` 中的正式内容和草稿。完整搜索使用构建预览 |
| `pnpm check` | 检查原稿、发布关系和 Astro / TypeScript 类型 |
| `pnpm build` | 校验正式内容，构建到 `dist/`，生成搜索索引并检查站内链接、锚点和资源 |
| `pnpm preview` | 打开正式构建的本地预览 |
| `pnpm test` | 构建独立测试站，运行三个错误输入用例和真实浏览器中的阅读、搜索、移动布局检查 |

浏览器测试优先使用 Playwright Chromium，Windows 也可使用本机 Microsoft Edge。其他环境可先运行 `pnpm exec playwright install chromium`，或设置环境变量 `CHROMIUM_PATH` 指向兼容浏览器。

首篇正式攻略的最小录入步骤：

1. 在 `src/content/games/<game>.yaml` 填写游戏的 `title`、`summary` 和 `published`。游戏 ID 取自文件名，只用小写英文、数字和连字符。
2. 在 `src/content/docs/games/<game>/guide/` 新增 Markdown。填写 `title`、`description`、`gameId`、`sidebar.order` 和显式布尔值 `draft`。先用 `draft: true` 编辑。需要分组时在游戏记录的 `guideGroups` 登记相对目录、显示名和顺序。同级普通章节与分组共用顺序。
3. 审校后将攻略设置为 `draft: false`，同时将游戏设为 `published: true`。运行检查与构建。专区目录、侧栏、翻页和游戏内搜索会使用这组内容。
4. 可选的工具详情放在 `src/content/tools/`，仅有外部入口的作品放在 `src/content/links/`。用 `games` 关联游戏，用 `published: true` 公开。带说明的多游戏工具共用一个详情地址。字段示例见 `tests/fixtures/content/`。

本地静态资源的 URL 从 `public/` 根开始。该目录里的文件都会发布，仅放可公开的素材。测试游戏专用封面在 `tests/fixtures/public/images/`，普通构建不会复制。页面默认采用中文，无已发布游戏时展示空目录。

## 部署

Netlify 构建命令为 `pnpm build`，发布目录为 `dist`。生产网址优先读取 `SITE_URL`，其次使用 Netlify 的 `URL`。本地需要检查 sitemap 与 canonical 时，先设定 `SITE_URL` 为预期的生产源站地址。当前使用本机预览，正式发布前核对攻略和站点地址。

<details>
<summary>插画来源与生成提示</summary>

三张插画由内置 ImageGen 生成并转换为 WebP。

- `public/images/workshop-hero.webp`：Premium editorial illustration for a quiet personal independent videogame field guide website. Wide full-bleed limited-ink print, tactile paper grain, hand carved woodcut detail, low view across a dark forest-green coastal archipelago with a cream lighthouse on the RIGHT third projecting a very pale beam, tiny vermillion cabin on a trail, distant terraced islands and broad calm bay in cold seafoam, soft cream sky and muted orange rising sun. Restrained graphic silhouette, refined atmospheric mid-century travel poster, layered depth. Panorama composition 2:1, most interest and focal lighthouse at right, left is spare and quiet. No text or lettering whatsoever, no logos, no badges, no border, no mockup.
- `tests/fixtures/public/images/tide-atlas.webp`：Wide landscape printmaking cover art, no text. A lonely vermilion-sailed research skiff charts the flooding stairs leading to a white beacon on a sea stack; soft seafoam layers of curling tidal contours, very dark pine-green islets, deep distant mountains, pale coral evening disc. Limited spot-ink risograph / Japanese woodcut, gorgeous flat cut-paper silhouettes, finely imperfect ink grain, brave negative space, art directed for a real independent expedition videogame. Full bleed edge to edge, horizontal 3:2 composition. No margins, frames, typography, lettering, logos or mockup.
- `tests/fixtures/public/images/ember-relay.webp`：Wide landscape printmaking cover art, no text. An isolated alpine relay hut emitting amber lantern light on a rugged ridge; narrow trail crossing steep sweeping vermilion and burnt-orange slopes, foreground grasses framing a faraway transmission tower at dusk, muted burgundy shadows, ochre sky. Limited-ink woodcut and risograph print, finely imperfect grain, bold artistic silhouettes, atmospheric and quietly adventurous, art directed for a real independent videogame. Full bleed 3:2 composition, no margins, text, logos, badges or game UI.

</details>
