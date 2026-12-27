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
| 幻想生活ｉ | `pnpm fli:import` | `FLI_GUIDE_SOURCE` | [全书快照清单](../src/data/fli/manifest.json) |

[幻想生活ｉ全书与随身册](fli.md)说明如何构建五卷 235 节正文、分表数据、地图、试算与旅程记录。常规站点默认使用仓库快照。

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
- 招募页 `#trial` 与人物页共用[公开门槛表](../src/components/guides/RecruitTool.astro)。六档支援折算直接来自原稿。旧个人属性、培养阶段等参数不再改变正文。
- 名册 `#bow-pair` 先按出击规则判断本章及下一战，再按 §9.6.3、§10.3 比较亚修与萨米亚。变更配装建议时核对[对照内容](../src/components/guides/ArcherPair.astro)与[装备交接](../src/lib/houses-archers.mjs)。用敌人剩余 35 点体力的固定算例说明两次攻击的取舍。
- 人物页 `#personal-skills` 与[反查页](../src/components/guides/Learnsets.astro)共用 §12 的个人习得表。`skill` 可填中文名或英文名，`category` 限定类别，`learner` 标明发起查询的人物，`available=1` 隐藏本章确定不能上场的人。独立打开习得表时默认显示全部 40 人，带进度时沿用扩展票选择。无需扩展票的 35 人包括免费更新的伊艾里扎。
- 名册 `#compare` 通过 `left`、`right` 指定人物。岗位推荐 `#roles` 通过 `job` 和 `focus` 筛选。旧 `#team` 指向固定部署示例与资源取舍，首战名单和人数来自关卡数据。不要再访问 `houses.lineup.v1` 系列会话键。

#### 人物与培养路线

人物标题后用 `<!-- builds:人物标识 -->` 到 `<!-- /builds -->` 标注路线正文，格式样例见[输入测试](../tests/houses-builds.mjs)。简介和首选各一段，目录按推荐顺序链接同人物下的 `build-人物标识-路线标识`。随后每篇依次写适用、打法、关键、培养、取舍、选择理由和站位图，再填写成型配置、培养项目、职业、特技、战技与魔法、装备、战例、速查和来源。每个小节采用带粗体标签的项目列表。固有能力、专用招式和可选提示以「◇」开头，和出击时要手动装备的格子分开。站位图每个字占一格，斜线换行。

[路线解析器](../scripts/guides/builds.mjs)保留原稿行号，按人物和稳定英文标识生成 `builds/标识/`。改名或调整顺序时保留标识。原人物地址、训练入口、个人习得与教学锚点继续指向同一人物。新人物整组导入后才有路线入口。

40 人的[总览](../src/components/guides/BuildIndex.astro)和[路线子页](../src/pages/games/fire-emblem-three-houses/guide/%5Bgroup%5D/%5Bperson%5D/builds/%5Bbuild%5D.astro)共用同一份快照。当前收录 77 篇独立路线，示例按 `golden-deer/leonie/`、`builds/sniper/` 和 `builds/bow-knight/` 复核。直接打开子页可以查阅，按同一人物的另一条路线跳到相同小节。构建后运行 `pnpm test:houses-builds`。局部走读可用 `BUILD_PEOPLE` 限定逗号分隔的人物标识，成品核对始终检查全员。

#### 路线的全部培养项目

每条路线在成型配置后写 `##### 培养项目`。每个字段单独一行，用 `- **主修**　枪 A` 的写法。以[解析规则](../scripts/guides/projects.mjs)和[异常输入测试](../tests/houses-builds.mjs)为准。标题和站位图仍在原位置。推荐区保留五行，完整清单从相同人物的表格生成。

| 字段 | 编辑时核对 |
| --- | --- |
| 主修、副修、选修、无需投入 | 每门科目只归一类。用「、」分隔，等级前留一个空格。主修和副修写完整配置要求，正文另说较低成本的停点。无需投入用科目名，不标等级。没有项目填「无」。 |
| 职业路径、额外精通 | 职业路径用「 → 」连接，最后一项决定在职效果和法术次数。按入队职业起步，额外精通只列职业名，以「、」分隔。 |
| 取舍、属性、纹章与遗产 | 说明主要收益、固定条件、属性投资和没有稀有品时的选择。保留分线、性别与限时条件。 |
| 装备门槛、指挥与计策、支援与副官 | 实际携带的武器要满足等级并匹配战技。区分团战力和个人生命。核对支援、站位以及飞行配团与副官限制。 |

[共用数值](../scripts/guides/project-facts.mjs)按人物表的 HP、力量、魔力、技巧、速度、幸运、防守、魔防、魅力顺序记录职业基础、成长和在职变化。法术与战技按英文名引用基础射程与次数或消耗。个人习得和等级争议仍从人物表读取。添加法术、职业或战技时同步核对[项目生成规则](../scripts/guides/projects.mjs)、[目录匹配](../scripts/guides/route-keywords.mjs)与[配置测试](../tests/houses-projects.mjs)。

每篇使用 `#路线标识-projects` 定位全部项目。科目、职业、战技、魔法、属性、队伍六组分别用 `study`、`classes`、`moves`、`magic`、`stats`、`team`。例如 `#grappler-projects-moves-list` 直接展开综合格斗家的战技。目录多词须在同一人物的同一条路线匹配。岗位按实际可用的能力匹配，战例里的敌人不计。

#### 检索、配件与出击示例

专区与名册共用[路线关键词](../scripts/guides/route-keywords.mjs)和[分词规则](../src/lib/houses-reader.ts)。一组词必须同时命中一条练法。人物、配件、招式、外传各自成组，跨学级的外传需主动查全部路线。全文搜索仍覆盖原文及独立页面。修改后至少核对「雷欧妮 猎箭齐发」「佩托拉 引敌」「主教 传送」「雷欧妮 法师」四组词。

[回程参数](../src/lib/houses-origin.ts)保留在链接里。人物和练法从学院篇进入时用 `from=academy`，从战争篇进入时用 `from=teams`。直接从任务打开人物前先核对所属路线。快查的 `via=quick` 和名册的 `via=roster` 分别恢复原词和筛选，允许跨线查阅。名册的 `story` 只控制显示的去留信息，`route` 指向原章。有效的 `battle=gd-01` 与 `step` 优先返回[原战役段落](../src/lib/houses-walkthrough.ts)。

配件的效果、出处、推荐、替代、依据和分段提示来自 §9 开头的两张表。章节范围从序章 0 连续到 22。[配件导入器](../scripts/guides/accessories.mjs)按「出击装备」、配件详解和其他提及区分用途。每人同一时间只戴一件，使用练法数与人物数分列。配置和装备详解用 `owner`、`build` 和 `part` 返回原段。反查时 `at`、`catalog` 分别表示查阅章节和版本，均独立于原章。

翠风第 19～22 章的首发、缺员和交接表位于 §9.5 的 `vw` 小节。[逐章校验](../scripts/guides/verdant.mjs)把新增人选接到同一组八人核心后，主角与库罗德只占两个席位。每个缺员情形只替一人。修改时核对部署上限、入队条件、截止外传、配件持有人和难度。第 19、20 章为连战，第 20 章只能查外传条件。[日历](../src/lib/houses.mjs)和[邀请条件](../src/lib/houses-enlist.mjs)共用无自由日判断。

#### 全员路线发布核对

1. 在人物原稿中维护简介、首选、菜单和正文。每条路线都要有独立的稳定标识。同一终职的两种打法按行动命名，例如佩托拉的 dragon-strike 与 dragon-lure。
2. [现行版本](../scripts/guides/data/fire-emblem-three-houses/edition.json)记录完整原稿的 LF 摘要、保留页的独立摘要、修订的标题和表格及 publishedBuilds 清单。增加路线要同步登记，导入时拒绝漏登、误删、重复或改坏的地址。调整显示顺序无需改地址。旧版的 content-inventory、file-baseline 和 url-baseline 继续作为首次迁移依据。
3. 运行 pnpm houses:import 两次，第二次不得产生差异。提交生成页、版次和快照。所有人物都以新总览开头，学习表与成长期信息保留为参考资料。目录按姓名、分工、职业或招式组合筛选，故事分线单独查阅。
4. 构建后运行 pnpm test:houses-finder 检查目录及搜索。pnpm test:houses-audit 核对 40 人和 77 条路线的来源、职业限制、链接、槽数、战例、搜索收录与 320 像素大字阅读。需要导出核对表时将 GUIDE_AUDIT_TSV 设为已有目录下的文件名。pnpm test:houses-builds 从总览逐条走读后回程。
5. 在隔离副本运行 pnpm test:guide-recovery、pnpm test:guide-standalone 与 pnpm test:guide-rollback。独立站以 HOUSES_GUIDE_MODE=snapshot 读取站内快照。回退时一并恢复已改写的保留页，并检查另一部作品及重新恢复后的新版地址。

运行 `pnpm test:houses-reading` 检查 375 × 812 下的 77 条配置首行、同项对照、回程焦点、原稿阅读与打印。来源经校验后，详情小节和项目书签沿用页首的返回链接。直接查阅的书签保持原状。指定 `GUIDE_FIRST_ROW` 可写出测量 JSON，指定 `GUIDE_SCREENSHOTS` 目录可导出菲力克斯与莉丝缇亚的打印样例。详见[发布前核对与上线复查](houses-release.md)。

网页测试只证明公开查阅可用。英谷莉特「一击即离」、巴鲁塔札尔「天使」「休息」、杜笃外传的 C 支援条件和银雪「分隔世界的墙壁」截止时间仍待实机核对。武僧已学圣疗时的次数按减半与职业自带的同名加成推算，另待实机复点。

#### 公开查阅

按章节查公开条件、切换角色和查招式无需建档。旧 `#journal` 落到人物名册。全站停止读取、写入或清除个人手账，移除记录入口、个人待办请求及 JSON 文件操作。运行 `pnpm exec node tests/houses-public.mjs` 检查旧浏览器和新浏览器的公开内容。

#### 逐章实战攻略

[金鹿第 1 章](houses-battles.md)有独立的[关卡资料](../src/data/houses-battles/gd-01-sources.json)和[分段正文](../src/data/houses-battles/gd-01.json)。编辑实战攻略时保留培养手册的原稿与迁移清单。页面路径为 `/games/fire-emblem-three-houses/battles/gd-01/`，入口在专区与金鹿第 1 章的行动页。手册可以单独回退，回退时不生成这份实战页。

从样章跳转到培养手册时，`battle` 标识关卡，`step` 标识出发段。回程只接受已知章节、学级和段落。固定部署示例沿用首战资料，不记录个人阵容。运行 `pnpm exec node tests/houses-battle-data.mjs` 核对正文和来源，构建后运行 `pnpm exec node tests/houses-battle-view.mjs` 核对互链、搜索、书签以及无脚本和无图阅读。

#### 验证培养攻略

先跑 `pnpm test:houses`、`pnpm check` 和 `pnpm build`，再跑 `pnpm test:houses-publication`、`pnpm test:houses-training`、`pnpm test:houses-browser`、`pnpm test:houses-layout` 和 `pnpm test:houses-change`。培养测试检查 40 张人物卡、四人各五项指挥特技和 11 门通用特技。在手机与桌面视口分别打开七份示例，核对培养选择、对比、查阅和刷新。实机习得等级另按原稿 §12 核实。布局测试覆盖 24 个阅读场景、4 种宽度、深浅色和两档字号。可将 `GUIDE_SCREENSHOTS` 设为输出目录，以便保留截图与测量结果。改稿测试在临时副本中改变招募门槛、外传时段和一人习得的招式，核对生成页和反查链接。

### 更新《十三机兵防卫圈》

[导入脚本](../scripts/guides/sentinels.mjs)只读取 `../../games/13 Sentinels Aegis Rim/十三机兵防卫圈 低剧透通关与收集攻略.md`。通关后解析、底表和试读样章留在原稿目录。修改时保留各段的 `<a id="…"></a>` 和其后的空行，脚本会把跨章节的链接改写为站内地址。站内搜索默认折叠本作的匹配内容。

推荐游玩顺序从主册开头的 `itinerary` 到 `quick-reference` 之前，单独生成首篇 `guide/itinerary/`。保留五段开头的 `order-*` 锚点，方便按波次续读。原有 `guide/remembrance/#itinerary` 书签仍可打开新章节。

执行 `pnpm sentinels:import` 后一并保留生成的 30 篇 MDX 和 JSON 快照。运行 `pnpm build` 后用 `pnpm test:sentinels` 核对推荐路线、旧书签、人物、波次、编号、搜索和手机布局。

### 更新《歧路旅人0》攻略手册

在《歧路旅人0 角色培养与队伍攻略》原稿中保留章节编号。配队页的开战站位和同伴页的出场阵容来自同一份站位表，修改后运行 `pnpm handbook:import` 即可同步两处。

逐人配置、技能学习、装备更换与精粹取舍另见[配队与培养维护](octopath-builds.md)。修改后运行 `pnpm test:octopath-builds`，构建后用 `pnpm test:octopath-reader` 核对人物、队伍与附录之间的往返。
