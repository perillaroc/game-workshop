# 攻略编写与导入

[项目首页](../README.md) · [构建与部署](site.md)

[攻略目录](../src/content/docs/games/)按游戏划分。手写的 Markdown 可以直接编辑。若文件开头注明「由原稿生成」，请修改对应的原稿后重新导入，以免同步时丢失修改。

## 手写攻略

- **游戏**　在 [`src/content/games/`](../src/content/games/) 用 YAML 定义游戏。文件名去掉扩展名就是游戏 ID，例如 [`fire-emblem-engage`](../src/content/games/fire-emblem-engage.yaml)。`title` 和 `summary` 分别是标题和简介，`published: true` 表示公开。
- **章节**　文件放在 `src/content/docs/games/<游戏 ID>/guide/`。参照[章节示例](../src/content/docs/games/fire-emblem-engage/guide/introduction.md)填写 `title`、`description`、`gameId`、`sidebar.order` 和 `draft`。`gameId` 须与目录名一致。公开章节使用 `draft: false`，且所属游戏也要公开。
- **目录**　游戏的 `guideEntry` 指定阅读起点，`guideGroups` 定义分组目录、名称和顺序。分组的 `order` 与同级章节的 `sidebar.order` 一起排序。

## 原稿与快照

| 游戏 | 导入命令 | 指定原稿路径的环境变量 | 仓库快照 |
| --- | --- | --- | --- |
| 空之轨迹 the 1st | `pnpm sky:import` | `SKY_GUIDE_SOURCE` | [sky-guide.json](../src/data/sky-guide.json) |
| 火焰纹章 风花雪月 | `pnpm houses:import` | `HOUSES_GUIDE_SOURCE` | [houses-guide.json](../src/data/houses-guide.json) |
| 歧路旅人0 | `pnpm handbook:import` | `OCTOPATH_GUIDE_SOURCE` | [octopath-handbook.json](../src/data/octopath-handbook.json) |
| 十三机兵防卫圈 | `pnpm sentinels:import` | `SENTINELS_GUIDE_SOURCE` | [sentinels-guide.json](../src/data/sentinels-guide.json) |
| 符文工房 龙之天地 | `pnpm azuma:import` | `AZUMA_GUIDE_SOURCE` | [分章与资源清单](../src/data/azuma/manifest.json) |

[龙之天地维护与验收](azuma.md)说明多文件导入、独立构建和旧版手账编号的处理。该作默认验证仓库快照，导入时使用整个游戏项目目录。

[《空之轨迹》和《风花雪月》](../scripts/guides/files.mjs)以及[《歧路旅人0》](../scripts/octopath-handbook.mjs)的导入脚本默认从 `../../games/` 读取原稿，路径相对于仓库根目录。原稿在其他位置时，将对应的环境变量设为文件的绝对路径。导入生成的 MDX 章节和 JSON 快照应一同提交。

`pnpm dev`、`pnpm check` 和 `pnpm build` 也会同步手册。没有本地原稿时，站点直接使用仓库快照。要忽略本地原稿，可将对应的 `SKY_GUIDE_MODE`、`HOUSES_GUIDE_MODE`、`OCTOPATH_GUIDE_MODE` 或 `SENTINELS_GUIDE_MODE` 设为 `snapshot`。

### 更新《十三机兵防卫圈》

[导入脚本](../scripts/guides/sentinels.mjs)只读取 `../../games/13 Sentinels Aegis Rim/十三机兵防卫圈 低剧透通关与收集攻略.md`。通关后解析、底表和试读样章留在原稿目录。修改时保留各段的 `<a id="…"></a>` 和其后的空行，脚本会把跨章节的链接改写为站内地址。站内搜索默认折叠本作的匹配内容。

推荐游玩顺序从主册开头的 `itinerary` 到 `quick-reference` 之前，单独生成首篇 `guide/itinerary/`。保留五段开头的 `order-*` 锚点，方便按波次续读。原有 `guide/remembrance/#itinerary` 书签仍可打开新章节。

执行 `pnpm sentinels:import` 后一并保留生成的 30 篇 MDX 和 JSON 快照。运行 `pnpm build` 后用 `pnpm test:sentinels` 核对推荐路线、旧书签、人物、波次、编号、搜索和手机布局。

### 更新《歧路旅人0》攻略手册

在《歧路旅人0 角色培养与队伍攻略》原稿中保留章节编号。配队页的开战站位和同伴页的出场阵容来自同一份站位表，修改后运行 `pnpm handbook:import` 即可同步两处。
