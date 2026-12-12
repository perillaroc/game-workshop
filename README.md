# Perillaroc 游戏工坊

一个以游戏为入口的中文个人攻略与工具站。首页和游戏专区由 Astro 生成，攻略使用 Starlight，静态搜索使用 Pagefind。

## 阅读已迁入的攻略

在仓库根运行 `pnpm install --frozen-lockfile`、`pnpm build`、`pnpm preview --port 4322`，打开终端显示的地址。从首页进入游戏专区后，可以按原稿顺序阅读，也可以从速查表点进角色详情。构建预览支持中文正文搜索。

攻略原稿位于工作区的 `games/`。网站构建所需正文和手册快照分别存放在本仓库的 `src/content/docs/games/` 和 `src/data/`。

| 攻略 | Web 阅读入口 |
| --- | --- |
| 《火焰纹章：结合》全角色培养攻略 | 第二篇可查角色速查表，也可按阵营浏览 41 名角色的详情 |
| 《火焰纹章 风花雪月》全角色培养攻略（完整版） | 第 1 章是 40 人目录，第 9 章按四条战争路线配队，第 11、12 章可查招募、外传、战技与法术 |
| 《歧路旅人0》角色培养与队伍攻略（第三版） | 开篇按八个进度阶段找队伍，第三篇查招募与职责，第六篇按名称查装备、精粹和技能 |
| 《空之轨迹 the 1st》角色培养与队伍搭配攻略（第 10 版） | 从六个存档阶段查整队配装，也可查八名角色的培养路线、魔法与地区收集 |

《歧路旅人0》的[第二版锚点映射](docs/migrations/octopath-traveler-0-anchors.json)记录了旧篇章在 `/games/octopath-traveler-0/guide/` 下对应的第三版地址。旧配队和搭档页面会跳转到第三版对应小节。旧角色书签 `characters/c06/#section_C06_03` 仍可直达梅西的自有战斗技能。

### 更新《空之轨迹 the 1st》和《火焰纹章 风花雪月》

从仓库根执行。安装依赖使用 `pnpm install --frozen-lockfile`。原稿位于仓库外，路径中的空格和中文属于文件名。

| 手册 | 默认原稿 | 单独更新 | 自定义原稿绝对路径 | 仓库快照 |
| --- | --- | --- | --- | --- |
| [空之轨迹](http://127.0.0.1:4322/games/trails-in-the-sky-1st-chapter/) | `../../games/Trails in the Sky 1st Chapter/空之轨迹1st_角色培养攻略.md` | `pnpm sky:import` | `SKY_GUIDE_SOURCE` | [sky-guide.json](src/data/sky-guide.json) |
| [风花雪月](http://127.0.0.1:4322/games/fire-emblem-three-houses/) | `../../games/Fire Emblem Three Houses/全角色培养攻略（完整版）.md` | `pnpm houses:import` | `HOUSES_GUIDE_SOURCE` | [houses-guide.json](src/data/houses-guide.json) |

编辑原稿后运行对应导入命令，检查 `git diff --stat` 和受影响页面。提交时同时包含该作的 JSON 与 MDX。空轨生成六地进度、八人培养和两篇查表页，另保留 11 篇手写攻略。风花雪月生成 40 篇人物页及名册、出击、招募与外传、个人习得四篇攻略，另保留 13 篇手写攻略。两作沿用原有公开路径和书签。

`pnpm dev` 监听可用的原稿，`pnpm check` 和 `pnpm build` 会在 Astro 启动时按游戏同步。默认原稿缺失时自动读该作快照。显式路径错误会停止导入。需要暂时跳过正在改写的原稿时，在新的 PowerShell 窗口中清除失效的原稿路径，并为对应游戏设置模式。下例使用两款新手册的快照，《歧路旅人0》仍按原有配置处理。

```powershell
$env:SKY_GUIDE_SOURCE = $null
$env:HOUSES_GUIDE_SOURCE = $null
$env:SKY_GUIDE_MODE = 'snapshot'
$env:HOUSES_GUIDE_MODE = 'snapshot'
pnpm check
pnpm build
pnpm preview --port 4322
```

预览结束后关闭该窗口即可恢复默认模式。用构建预览验证 Pagefind。可从[柏斯整备](http://127.0.0.1:4322/games/trails-in-the-sky-1st-chapter/guide/progress/bose/?plan=shield-scherazard#party-now-2)进入奥利维尔，从[苍月出击](http://127.0.0.1:4322/games/fire-emblem-three-houses/guide/summary/teams/?chapter=13#am)进入杜笃，再检查两处返回入口。

#### 改稿、查错与旧书签

1. [空轨迁移档案](docs/migrations/trails-in-the-sky-1st-chapter/) 和 [风花雪月迁移档案](docs/migrations/fire-emblem-three-houses/) 各含三份基线。`content-inventory.json` 登记章节、表头和目标，`file-baseline.json` 限定首次替换路径和原始哈希，`url-baseline.json` 登记旧标题所属小节和整页跳转。常规导入不改这些档案。
2. 若提示手写页有差异，按错误行对照原稿与保留页。确认正文后同步维护该手写页、`content-inventory.json` 中的 `bodyHash` 和保留页的哈希记录，保留迁移前记录供审查。表头、时间窗口和人物关系有变化时先更新相应的 [解析与映射](scripts/guides/)，补失败用例再导入。`--migrate` 仅供核对原始哈希后的首次路径替换。已登记的 MDX 被手改时，先保存差异，把修改转入源文件再恢复生成页。导入器会保留现有文件并指出冲突路径。
3. 仅调整显示标题时也要保留旧标题的书签和所属章节，尤其要逐个检查重复标题。跨页迁移时在 [整页跳转](scripts/guide-redirects.mjs) 登记原路径，片段更名需在目标内容上保留旧锚点并更新相应映射及测试。不要用当前输出覆盖旧地址基线。`node scripts/guides/urls.mjs` 将本次地址写入 `.workshop-demo/guide-inventory/`，用于比对。
4. 检查失败时按原稿行或受管路径修复后重跑对应导入。写入异常会回滚。若进程被强制停止，保留 `.workshop-demo/pending-<游戏键>/` 日志，重新运行该作导入，恢复完成后再构建。若系统报告中断后有新编辑，先另存改动并核对备份。缺失的受管页可通过完整快照重建。快照损坏时从同一条已验证提交恢复快照和受管页。
5. 有原稿的开发环境先执行 `pnpm check`、`pnpm build`，再按[工程回归记录](docs/migrations/guides-verification.md)运行专项核对。跨页状态使用本作来源键和章节参数，正式书签始终保留正文片段。设置 `GUIDE_SCREENSHOTS` 为输出目录后运行 `pnpm test:guide-layout`，可得到两个专区的三种屏幕、三类页面截图。

#### 单独回退一款手册

先运行 `pnpm test:guide-rollback`。它需要本地 Git 历史包含[迁移前版本](docs/migrations/handbooks-baseline.md) `c974bec`，通过 `git show` 读取原始文件。脚本在两个新副本中分别回退 `sky` 和 `houses`，只在副本上写入，完成后清理。构建完成后检查原有公开地址、旧标题及正文书签、整页跳转、通用专区，以及保留手册的快照哈希、搜索和人物往返。演练脚本见 [guide-rollback.mjs](tests/guide-rollback.mjs)。

需要实际回退时，在独立分支按以下范围准备一次提交。若只想绕过未完成的改稿，先使用上面的单作快照模式。

1. 停止正在写文件的本地开发进程。保存当前变更、原稿、该作快照与三份迁移档案。核对 `file-baseline.json` 中 `managed` 为真的条目与快照 `managedPages`。若当前 MDX 哈希有差异、出现同名 MD 或原始文件哈希不符，先保留并核对差异再继续。迁移以来的原稿更新需要另行合入恢复的手写页。
2. 只从 [Astro 同步列表](astro.config.mjs) 和 [专区注册表](src/lib/field-guides.ts) 移出目标游戏。共享组件仍支持两种手册，保留 `Edition` 的完整联合类型 `'sky' | 'houses'`。保留其他游戏的注册项和[既有跳转](scripts/guide-redirects.mjs)，包括风花雪月旧名册。
3. 逐项取回 `c974bec` 中 `from` 对应的 MD，按统一换行后的 SHA-256 核对。仅替换该作已登记的 `to` 文件，空轨 16 篇，风花雪月 44 篇。保留目录页等未托管文件。将该作的 `src/data/<游戏键>-guide.json` 及迁移目录中的三份 JSON 同步移出工作版本，保留原分支的档案供复核。
4. 运行 `pnpm check`、`pnpm build` 和 `pnpm preview --port 4322`。用备份的地址清单比对旧链接，确认被回退的游戏显示通用专区、原手写页可读。复查另一作的搜索、整备或出击、人物返回及快照哈希。只提交目标游戏与上述注册调整。恢复增强版时，从同一个已验证版本成套恢复该作注册、档案、快照和 MDX，避免与手写 MD 同路径并存。

### 更新《歧路旅人0》攻略手册

编辑工作区的 `games/Octopath Traveler 0/歧路旅人0 角色培养与队伍攻略.md` 后，在网站仓库根目录运行以下命令。原稿在其他位置时，将 `OCTOPATH_GUIDE_SOURCE` 设为文件的绝对路径。`pnpm dev` 也会监听这份原稿。

```sh
pnpm handbook:import
pnpm check
pnpm build
pnpm test:publication
```

`pnpm handbook:import` 可单独更新生成文件。`pnpm build` 会先同步手册再生成静态站与搜索索引。`pnpm test:publication` 从原稿逐格读取开战表，核对正式 HTML 中的站位、同伴反查、战技和详解，并逐项比对迁移前的公开地址与书签。

导入器按卷首进度和章节编号生成 `src/data/octopath-handbook.json`。`stages` 保存分组入口，`formations` 保存开战站位、回合打法、替补与变阵。`companions` 和 `jobs` 用 `identity` 对应队员，`openingPositions` 可反查阵容、列、排与搭档。每名同伴有六节正文和逐项战技，`skills[].sp` 为 `null` 时，模板应显示原稿的 `cost` 说明。`sections` 按源编号保存带公开链接的 Markdown、原稿行号与章节地址。[生成的数据](src/data/octopath-handbook.json)

随仓库保存 JSON、八个配队阶段和 35 个同伴培养页的 MDX。`characters/` 的 5.0 目录列出所有同伴。默认位置没有原稿时，独立检出或 Cloudflare 构建会使用仓库快照。若工作区原稿正在修订，可在构建进程中设置 `OCTOPATH_GUIDE_MODE=snapshot` 使用上一次完整结果。

在单独检出的仓库中，使用以下命令构建并预览完整站点。打开[《歧路旅人0》游戏专区](http://127.0.0.1:4322/games/octopath-traveler-0/)，从「六到八人」进入配队页。正式产物和 Pagefind 搜索索引都在 `dist/`。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm preview --host 127.0.0.1 --port 4322
```

专区按存档进度列出八个阶段，也可按姓名查找 35 名同伴。配队页按原稿编号切换阵容，“复制所选链接”可分享当前队伍。打开原有的阵容、搭档或配装书签时，页面会选中所属队伍并展开对应的详解。

同伴页先展示本人的上场时机和第一笔 JP。“战斗技能”可查看消耗、效果、学习建议、本人制作精粹的资格与出处。“阵容与搭档”按阶段列出实际开战位置，并展示原稿提供的替补和变阵建议。`characters/c10/#section_C10_03` 等旧书签仍可直达相应小节。

点站位里的同伴时，人物地址用 `?formation=` 记录来源阵容。阅读战技时可直接返回这套阵容。单独打开人物页，或来源与本人不符时，“阵容与搭档”会打开本人的参战记录。搜索结果按页面计数，可以点开命中的战技、搭档或配装小节。

改章节标题时保留源编号即可沿用原地址。发现重复编号、未登记的增删、失效引用或表格错误时，导入器报告原稿位置并保留上次结果。整版迁移时，先准备新版覆盖清单及地址映射，同页合并登记旧锚点，整页退役登记重定向。导入器按快照中的 `managedPages` 核对生成文件的归属和旧页去向。

运行 `pnpm test:handbook` 需要原稿。测试在临时副本处理重复导入、异常输入及章节增删，并实际构建交换前、后的两份网站。只交换 1.2.1 六人队前排的梅西与弗恩，逐格对照全部阵容和每名同伴的反查。另用两个全新的工程目录独立构建。一个直接用仓库快照生成完整站点，另一个先移除全部 43 份生成页，再从交换后的快照逐字节恢复。这两个目录均复用已安装的依赖。

运行 `pnpm build` 后，用 `pnpm test:stages` 核对八个阶段的站位、出处和旧书签，并在浏览器中测试选队、剧情展开、同伴查询、链接分享和不同宽度下的布局。

`pnpm test:companions` 读取同一份构建产物，逐人核对培养摘要、战技、参战记录、出处和书签，并用浏览器验证技能展开、搭档跳转、替补说明与不同屏幕宽度下的阅读。

`pnpm test:navigation` 用浏览器实测三端从专区到七人队、皮乌斯战技和返回的路径，也打开全部旧跳转，检查跨游戏搜索、旧角色书签、窄屏长表和无脚本阅读。用 `pnpm test:navigation --screenshots ./本次验收截图` 可留存三种尺寸的专区、配队、培养页，以及梅西、亚芬、配装长表和九套阵容选择器。设置 `OCTOPATH_PREVIEW_DIR` 可单独重拍阶段 05 的三张指定截图。

核对全稿覆盖与迁移书签时，先运行 `pnpm build`，再运行 `pnpm handbook:inventory`。命令按阶段核对开战表，并从构建出的 HTML 提取公开地址、锚点和旧页跳转，将本次结果写入 `.workshop-demo/octopath-inventory/`。第三版迁移前的两份归档供后续导入与比对使用。[原稿覆盖清单](docs/migrations/octopath-traveler-0-v3/content-inventory.json) · [地址与书签基线](docs/migrations/octopath-traveler-0-v3/url-baseline.json)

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

## 部署到 Cloudflare Workers

Wrangler 从 `dist/` 发布 Astro 生成的静态页面、搜索索引和资源。部署命令会先构建站点并校验内容与站内链接。

### 从本机发布

在仓库根目录安装依赖并登录 Cloudflare。首次部署可使用 Wrangler 返回的 `workers.dev` 地址。

```powershell
pnpm install --frozen-lockfile
pnpm exec wrangler login
pnpm run deploy
```

本地检查部署配置与构建产物可运行 `pnpm run deploy --dry-run`。

### 通过 Workers Builds 自动发布

将项目和 `wrangler.jsonc` 推送到 GitHub。在 Cloudflare 打开 **Workers & Pages → Create application → GitHub**，授权 Cloudflare 访问该仓库。已有同名 Worker 时，从该 Worker 的 **Settings → Builds → Connect** 连接仓库。 [Workers Builds 接入步骤](https://developers.cloudflare.com/workers/ci-cd/builds/#get-started)

| 设置 | 值 |
| --- | --- |
| Worker 名称 | `perillaroc-game-workshop` |
| 生产分支 | `main` |
| 根目录 | 留空（仓库根目录） |
| 构建命令 | `pnpm build` |
| 部署命令 | `pnpm exec wrangler deploy` |
| API token | 使用 Cloudflare 自动生成的构建令牌 |

保存后，向 `main` 推送会触发生产构建与发布。Cloudflare 在所选账户下管理构建令牌，构建环境会从 `.node-version` 和 `package.json` 读取 Node.js 与 pnpm 版本。 [构建设置](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [构建工具版本](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)

### 设置正式网址

可在 Worker 的 **Settings → Domains & Routes → Add → Custom Domain** 绑定自己的域名。确认正式网址后，在 Workers Builds 的 **Build variables and secrets** 中将 `SITE_URL` 设为完整的 HTTPS 地址（例如 `https://games.example.com`），再重新部署以生成对应的站点地图和规范链接。本机发布时，在运行 `pnpm run deploy` 前设置 PowerShell 的 `$env:SITE_URL`。 [自定义域名配置](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

<details>
<summary>插画来源与生成提示</summary>

插画由内置 ImageGen 生成并转换为 WebP。

- `public/images/octopath-handbook.webp` — Wide 2:1 full-bleed editorial woodcut landscape for a Chinese RPG travel handbook. At soft morning a winding ochre road leads across an arched stone bridge into an imaginary medieval river market, with tiny travelers and distant terraced ridges. Strong readable silhouettes, fine linocut strokes and paper grain. Limited ink palette of warm wheat, terracotta, moss and darkest pine green. The bridge, hamlet and rising sun sit in the right two thirds; left shaded by a dark forest slope for page typography. Original illustration, no text, border, logo or game characters.

- `public/images/workshop-hero.webp`：Premium editorial illustration for a quiet personal independent videogame field guide website. Wide full-bleed limited-ink print, tactile paper grain, hand carved woodcut detail, low view across a dark forest-green coastal archipelago with a cream lighthouse on the RIGHT third projecting a very pale beam, tiny vermillion cabin on a trail, distant terraced islands and broad calm bay in cold seafoam, soft cream sky and muted orange rising sun. Restrained graphic silhouette, refined atmospheric mid-century travel poster, layered depth. Panorama composition 2:1, most interest and focal lighthouse at right, left is spare and quiet. No text or lettering whatsoever, no logos, no badges, no border, no mockup.
- `tests/fixtures/public/images/tide-atlas.webp`：Wide landscape printmaking cover art, no text. A lonely vermilion-sailed research skiff charts the flooding stairs leading to a white beacon on a sea stack; soft seafoam layers of curling tidal contours, very dark pine-green islets, deep distant mountains, pale coral evening disc. Limited spot-ink risograph / Japanese woodcut, gorgeous flat cut-paper silhouettes, finely imperfect ink grain, brave negative space, art directed for a real independent expedition videogame. Full bleed edge to edge, horizontal 3:2 composition. No margins, frames, typography, lettering, logos or mockup.
- `tests/fixtures/public/images/ember-relay.webp`：Wide landscape printmaking cover art, no text. An isolated alpine relay hut emitting amber lantern light on a rugged ridge; narrow trail crossing steep sweeping vermilion and burnt-orange slopes, foreground grasses framing a faraway transmission tower at dusk, muted burgundy shadows, ochre sky. Limited-ink woodcut and risograph print, finely imperfect grain, bold artistic silhouettes, atmospheric and quietly adventurous, art directed for a real independent videogame. Full bleed 3:2 composition, no margins, text, logos, badges or game UI.

</details>
