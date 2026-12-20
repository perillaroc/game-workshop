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

### 更新《火焰纹章 风花雪月》

修改 `../../games/Fire Emblem Three Houses/全角色培养攻略（完整版）.md`。起步配队在 §9，学院和招募页的日期都来自 §11.3。外传与相关的准备动作各占一行，例如第 5 章拿枪和第 7～11 章希尔凡外传。新增或改名时同步维护[日历标识与关联](../scripts/guides/calendar.mjs)。调整日期、奖励和补救说明时只改原稿，并更新相应的边界测试。

`pnpm houses:import` 生成 44 篇 MDX 和快照。另有 13 篇保留页，需要同时核对原稿与站内正文。若改动首篇，同步修订[站内导读](../src/content/docs/games/fire-emblem-three-houses/guide/introduction.md)。复核后，在[修订清单](../scripts/guides/data/fire-emblem-three-houses/edition.json)登记本版原稿摘要、链接统计和已改保留页的正文与文件摘要。保留初次迁移的清单以便回退。摘要计算前去掉 BOM 并将换行统一为 LF。

§2.2 的授课周计划在 `systems.md`，§3.2 的认证条件和 §3.3 的通用特技表在 `certification.md`。新版新增的表头在 `edition.json` 的 `addedTables` 中按页面和锚点登记。正文改动后更新行号与原稿摘要，首次迁移的三份清单保留原样。

§12 的每条等级分歧使用 `**存档核对 · [人物](#人物标识) · 招式。**` 开头，正文写采用值、各资料的名称与等级、存档核对步骤和替代用法，资料链接放在句末。导入时按人物标识与招式匹配，在人物卡、查询结果和双人对比中显示。复核等级时同时检查人物习得表和 `tests/houses-skills.mjs`。

[进度与回程](../src/lib/houses.mjs)共用游戏章数。学院书签如 `summary/teams/?house=be&chapter=11#academy`，黑鹫第 12 章选定路线才加 `route=cf` 或 `route=ss`。战争篇如 `summary/teams/?chapter=13#am`。在 `reference/recruitment/` 的 `#events` 中，`scope=all` 跨班查阅，`dlc=1` 包含扩展票，`time=expired` 查已过期的事项。原文表格和旧锚点继续保留。

[招募导入器](../scripts/guides/recruits.mjs)从 §11.1 的五张表读取入队时段、路线例外、主角属性和支线进度，从 §11.2 读取六档支援折算。三线第 13 章的到场名单和批次复用 §9 的出击表。修改表格缩写时，在导入器中补充识别和拒绝未知写法的测试。不要直接编辑 `src/data/houses-guide.json`。

- [招募和出击](../src/lib/houses-enlist.mjs)分别判断可否邀请和主线能否上场。限时条件优先，已有队员的存活、支线完成情况和实际等级由玩家确认。第 6、7、11 章的出击限制、支援解锁和特殊归队逻辑修改后须重跑[边界测试](../tests/houses-enlist.mjs)。
- 招募页 `#trial` 与人物页共用[试算表单](../src/components/guides/RecruitTool.astro)。`unit` 指人物，`amount` 指主角等级或基础属性，`rank` 指科目等级，`bond` 指支援，`avatar`、`inherited`、`side` 只在适用时使用。链接中的加号写作 `%2B`。选择培养阶段会在本页地址中记下 `stage`，留空显示全部。自动定位仅使用原稿明确标注的章节或战争篇。
- 名册 `#bow-pair` 先按出击规则判断本章及下一战，再按 §9.6.3、§10.3 比较亚修与萨米亚。变更配装建议时核对[对照内容](../src/components/guides/ArcherPair.astro)与[装备交接](../src/lib/houses-archers.mjs)。可选的战斗预报仅计算普通命中的总伤害和所需命中次数，未写入网址。
- 人物页 `#personal-skills` 与[反查页](../src/components/guides/Learnsets.astro)共用 §12 的个人习得表。`skill` 可填中文名或英文名，`category` 限定类别，`learner` 标明发起查询的人物，`available=1` 隐藏本章确定不能上场的人。独立打开习得表时默认显示全部 40 人，带进度时沿用扩展票选择。无需扩展票的 35 人包括免费更新的伊艾里扎。
- 名册 `#compare` 通过 `left`、`right` 指定人物。岗位推荐 `#roles` 通过 `job` 和 `focus` 筛选。[编队](../src/lib/houses-team.mjs)在 `#team` 核对必上、到场批次及名额，[资源分配](../src/lib/houses-resources.mjs)分别检查飞行团、知识宝珠和每周指导点。临时草稿只留在当前标签页，切换周目时各自独立。

#### 手账与备份兼容性

`#journal` 由玩家主动开启。[周目](../src/lib/houses-journal.mjs)与[人物、目标、外传和编队](../src/lib/houses-records.mjs)保存在当前站点的 `localStorage` 键 `workshop.houses.journal`。分享链接只传递查阅上下文，切勿把周目名、目标文本和编队写入网址或请求。手账中只有已保存的编队会进入备份。

[JSON 备份](../src/lib/houses-backup.mjs)使用 `format: workshop.houses`、版本 2、ISO 导出时间、当前周目标识和周目列表。读取版本 1 时在内存补齐空记录。调整人物或事件标识后，先验证旧手账仍能列出失效条目、导出和继续查看。含未知标识的外部文件会在预览时被拒绝，需先核对标识映射。文件损坏时提供原始记录下载。不要用空记录覆盖无法读取的手账。

构建后用 `pnpm exec node tests/houses-journal-access.mjs` 核对跨页分享、旧数据、双标签写入、键盘与触屏操作。用 `pnpm exec node tests/houses-backup-view.mjs` 验证下载、在新浏览器恢复、取消与清空。复现问题和截图请使用[虚构周目](../tests/houses-journal-fixtures.mjs)。

#### 逐章实战攻略

[金鹿第 1 章](houses-battles.md)有独立的[关卡资料](../src/data/houses-battles/gd-01-sources.json)和[分段正文](../src/data/houses-battles/gd-01.json)。编辑实战攻略时保留培养手册的原稿与迁移清单。页面路径为 `/games/fire-emblem-three-houses/battles/gd-01/`，入口在专区与金鹿第 1 章的行动页。手册可以单独回退，回退时不生成这份实战页。

从样章跳转到培养手册时，`battle` 标识关卡，`step` 标识出发段。回程只接受已知章节、学级和段落。编队使用关卡资料中的部署上限与必上名单。运行 `pnpm exec node tests/houses-battle-data.mjs` 核对正文和来源，构建后运行 `pnpm exec node tests/houses-battle-view.mjs` 核对互链、搜索、书签以及无脚本和无图阅读。

#### 验证培养攻略

先跑 `pnpm test:houses`、`pnpm check` 和 `pnpm build`，再跑 `pnpm test:houses-publication`、`pnpm test:houses-training`、`pnpm test:houses-browser`、`pnpm test:houses-layout` 和 `pnpm test:houses-change`。培养测试检查 40 张人物卡、四人各五项指挥特技和 11 门通用特技。在手机与桌面视口分别打开七份示例，核对培养选择、对比、手账和刷新。实机习得等级另按原稿 §12 核实。布局测试覆盖 24 个阅读场景、4 种宽度、深浅色和两档字号。可将 `GUIDE_SCREENSHOTS` 设为输出目录，以便保留截图与测量结果。改稿测试在临时副本中改变招募门槛、外传时段和一人习得的招式，核对生成页和反查链接。

### 更新《十三机兵防卫圈》

[导入脚本](../scripts/guides/sentinels.mjs)只读取 `../../games/13 Sentinels Aegis Rim/十三机兵防卫圈 低剧透通关与收集攻略.md`。通关后解析、底表和试读样章留在原稿目录。修改时保留各段的 `<a id="…"></a>` 和其后的空行，脚本会把跨章节的链接改写为站内地址。站内搜索默认折叠本作的匹配内容。

推荐游玩顺序从主册开头的 `itinerary` 到 `quick-reference` 之前，单独生成首篇 `guide/itinerary/`。保留五段开头的 `order-*` 锚点，方便按波次续读。原有 `guide/remembrance/#itinerary` 书签仍可打开新章节。

执行 `pnpm sentinels:import` 后一并保留生成的 30 篇 MDX 和 JSON 快照。运行 `pnpm build` 后用 `pnpm test:sentinels` 核对推荐路线、旧书签、人物、波次、编号、搜索和手机布局。

### 更新《歧路旅人0》攻略手册

在《歧路旅人0 角色培养与队伍攻略》原稿中保留章节编号。配队页的开战站位和同伴页的出场阵容来自同一份站位表，修改后运行 `pnpm handbook:import` 即可同步两处。
