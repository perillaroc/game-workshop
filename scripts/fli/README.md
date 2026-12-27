# 《幻想生活ｉ》网站输入

Nintendo Switch 2 Edition，简体中文 2.2.0。默认单人，可带游戏内伙伴。资料截至 2026-12-26，九条物品补订截至次日。17 组主机观察未执行。导入和网页检查不改变游戏验证状态。

## W01　核对书稿

在网站仓库根目录用 Node 24 和 pnpm 10 操作。外部原稿默认在 `../../games/Fantasy Life i The Girl Who Steals Time`。`FLI_GUIDE_SOURCE` 可指定含 `正文`、`工作资料`、`Web集成方案` 和合订读本的目录。仓库独立测试请设置 `FLI_GUIDE_MODE=snapshot`。

- `pnpm fli:inventory --plan` 逐行核对规划附件、全书输入及原始 17 份成品。只在本地持有完整交付物时运行。
- `pnpm fli:inventory` 对照当前输入基线并报告变更。核过差异后才用 `pnpm fli:inventory --write` 更新基线，复查 `git diff`。正文修订后有意保留旧规划中的初始原稿摘要，所以平时不用 `--plan`。图号、位置、表数、题名等结构变化要先同步相关索引。
- `pnpm test:fli-catalog` 检查分组、页面顺序、样章总量和错误输入。有书稿时还会检查具体文章和锚点。

| 仓库文件 | 约定 |
| --- | --- |
| [edition.json](edition.json) | 适用版本、资料日期与两批样章，各 9 节。 |
| [game.yaml](game.yaml) · [routes.tsv](routes.tsv) | 16 篇共 235 节。读本号是文本，例如 `00.01`。`file` 是相对 `guide/` 的固定网址，`order` 为站点顺序。已发布网址不能随标题改变。 |
| [inputs.json](inputs.json) | 235 个节号、原稿路径和摘要、385 幅图、章节计数、保留与保护的锚点、222 张数据表的编号和摘要。文本去 BOM、换行转 LF，PNG 和 17 份交付物按原始字节核对。 |

### 来源边界

- 从分篇 Markdown 读正文。`S0103` 表示第一份执照，`#s0103` 是节首。事件号、人物号、图号和三个开局的页内落点按原大小写保留。按来源文件区分两册锚点。九条补订归入 15.05，保留九个物号，均不计入单人缺项。
- 以阶段 F 的 12、13、14 表对照合订页码、原图和出处，以 15、16 表查六路行进记录。17 表保存章内预选，19 表对照总记录数。全书表序号 19 对应 `C19` 伙伴表，`B01` 才是其中的人物号。F09 与 F50 分别核对九项补订及书序。
- 合订 HTML 只用于比对结构、预选、公开数据及剧透边界。不要把合订页、原始工作目录、内部核验表、个人记录或本机路径作为网站静态资源。公开字段按功能逐批选择。

## 全量导入

1. 在源码目录运行 `pnpm fli:import`，再次运行应更新 0 个文件。`pnpm dev`、`pnpm check` 和 `pnpm build` 默认使用仓库快照。设置 `FLI_GUIDE_SOURCE` 或 `FLI_GUIDE_MODE=source` 后先核验外部书稿。`FLI_GUIDE_MODE=snapshot` 优先，适合无原稿检出，显式导入命令也只验快照。
2. 核对 [compile.mjs](compile.mjs) 和 [import.mjs](import.mjs) 管理的文件。网站配置写入 `src/content/games/`，235 节正文写入 `src/content/docs/games/fantasy-life-i-the-girl-who-steals-time/guide/`，封面和插图写入 `public/guides/fli/`。书稿由 Sätteri 转换。章节预选最多展示前五条主要字段，继续查阅可打开完整附表。
3. 检查 [快照清单](../../src/data/fli/manifest.json) 的 `inputs`、`files` 与 `integrity`。输入基线、导入器和生成结果一起复核。[换行约定](../../.gitattributes)将本作生成文本固定为 LF，二进制图片保持原样。发布验收直接对比静态文件的原始字节摘要。网站构建使用清单里的版本、目录、路线与锚点，不需要 Python 或合订 HTML。
4. 运行 `pnpm test:fli-import` 和 `pnpm test:fli-data`。前者检查生成范围、数量、保留锚点与剧透保护。有原稿时还会在临时目录验证首次写入、重复导入、单章变更、缺图、手改和中断恢复。后者逐条核对附表、章内筛选与关联目标。

源文件由 `inputs.json` 登记。导入使用单写入锁和事务日志。写入中断后，下一次执行先恢复上一版。发现未登记文件、摘要冲突或旧路径时，先保护人工修改，修订原稿或明确迁移路径后再导入。保留恢复日志直至恢复成功。

## 资料与浏览器

| 文件 | 核对要点 |
| --- | --- |
| [reading.mjs](reading.mjs) · [render.mjs](render.mjs) | 相邻翻页、专题互读、折叠外的书签、正文图表、引文与 15.05 补订。 |
| [tables.mjs](tables.mjs) · [associations.mjs](associations.mjs) | 合订读本表序为十进制编号，表格筛选使用从 0 开始的列号和行号。按表分别生成公开数据和关联文件，核对 298,776 次操作。F10、F11、F12、F50 的旧读本链接在导入时换成网站路径。 |
| [find.mjs](find.mjs) | 按需检索编号和多语别名，64 份索引不含受保护的别名。Pagefind 只收专区与章节。 |
| [atlas.mjs](atlas.mjs) | 按 62 个区域和入口拆分路线及地图。D01 和 D09 的坐标均可用时才绘点。图册保留章节落点，受保护的插图在正文展开。 |
| [shelves.mjs](shelves.mjs) · [journal.mjs](journal.mjs) | 生成 91 本随身册和 23,089 个记录号，导入前才读取全部合法记录号。游戏版本变化时同步更新 [journey.mjs](../../src/lib/fli/journey.mjs) 与版次资料。旧记录按编号预览，保留旧版存储。 |
| [工具与阅读器](../../src/lib/fli/) | 配点、伙伴、规划、工坊、地图、附表、远征、随身册。普通正文只显示链接与轻量书签，不请求整套数据。远征按项目动态加载算法和资料，按原书示例比对结果。 |

## 验收

日常运行 `pnpm test:fli`。提供原稿并设置 `FLI_GUIDE_MODE=source` 时会比对本地离线读本的试算结果和实际 JSON 导出。仓库独立测试以固定预期和合成数据复核同一流程。全站检查、快照回退、浏览器依赖和阅读路线见[全书与随身册](../../docs/fli.md)。
