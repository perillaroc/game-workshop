# 火焰纹章 万紫千红

[攻略专区](https://game-workshop.perillaroc.workers.dev/games/fire-emblem-fortunes-weave/) · [从序幕开始](https://game-workshop.perillaroc.workers.dev/games/fire-emblem-fortunes-weave/guide/story/prologue-1/) · [同岗练法对照](https://game-workshop.perillaroc.workers.dev/games/fire-emblem-fortunes-weave/guide/reference/compare/)

工坊入口为 `/games/fire-emblem-fortunes-weave/`。适用 Ver. 1.2.0，包含扩充票第 1、2 弹。万缕千丝、萬縷千絲、萬紫千紅、Fortune’s Weave、FEFW 均指向同一专区。以普通首轮为基准，另列困难经典的站位、失误风险和替补。公开资料核对至 2026 年 12 月 29 日，保留资料冲突和实机待核项。

## 读者入口

| 当前位置 | 站内操作 |
| --- | --- |
| 刚选主角 | 工坊卡片可直达序幕，第二章末可选四位主角或直接进救世篇。专区可按路线翻序幕、第一部每线 12 章、战争篇每线 6 章、救世篇 6 个区分。章节先列整备和席位，后期战斗详情需主动展开。 |
| 调整阵容 | 查 67 人名册、151 条交涉记录和 230 对支援。64 人共 69 套练法，按 8 个岗位对照，3 名神祇只查固定战力。训练、考试、兵种许可和出击条件逐项核对。 |
| 安排一天 | 用日历转委托与外传，筛路线、日期和期限。信息不全的窗口单列。按地名看驿站与材料，按分期查迷宫。重复地点和分线记录都不额外发放奖励。 |
| 决定投入 | 例如从凯伊第 4 章进入 7 号枪，+1 到 +2 另需 2,000 金与雷石 5 份。用耐久试算调整战技顺序。预算与已持有、可装备分开确认。 |
| 合流与终盘 | 比对换线、跳过、召回和融合。按已办事项核对主殿与神祇委托，试算安娜商店余款，在终盘示例里选择已加入的同伴替换空缺。 |
| 追溯资料 | 各页末尾有核对依据。查阅资料中的争议记录按 R01～R06 列出暂行判断、受影响内容和实机核对步骤。 |

正文 254 篇，包括 80 篇流程、67 名个人、1 篇搭档、69 篇练法、4 篇试作品、15 篇系统说明和 18 篇查阅资料。含专区入口共 255 个静态网址。文章路径为 `guide/<group>/<id>/`，使用稳定 ID。普通全文检索用 Pagefind，专区快查优先匹配角色本人、专属技能和训练目标。可以试「媞雅拉 远程圣疗」「凯伊 枪骑」和「欧若拉」。

从列表进入攻略，返回时可还原筛选和定位。`done` 与 `prep` 表示读者手工核对的条件，撤销上游会清掉不再成立的下游。网页不会读取游戏存档。链接可能含检索词、核对结果和回程信息。只分享攻略正文时可复制不带参数的地址。

## 本地构建

使用 Node.js 24 与 pnpm 10。单独检出网站也可用仓库快照构建。以下命令在仓库根目录运行。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm fortunes:preview
```

预览只监听本机。打开[万紫千红专区](http://127.0.0.1:4378/games/fire-emblem-fortunes-weave/)。开发模板用 `pnpm dev`，核查全文搜索用构建后的预览。需要检查正式站点地图时，在构建环境中设置 `SITE_URL`。构建本身不会上线。

## 离线阅读与调研表

```sh
pnpm fortunes:offline "output/万紫千红攻略-含扩充票.html"
pnpm fortunes:book "output/pdf"
pnpm fortunes:export "output/调研表"
pnpm test:fortunes-exports
```

- 第一条从最新 `dist` 打包单文件阅读器。保存文件后用支持 JavaScript 和 `DecompressionStream` 的新版浏览器打开。可离线查正文、筛选、试算、跨页返回和检索，外部资料仍需联网。无需服务器。应用内预览拦截脚本时可改读手册。
- 第二条从同一份内容快照生成 197 页便携 PDF 和配套无脚本 HTML，含四线章节、全员练法、神祇及速查。需 Chromium 与可显示简体中文的系统字体。生成时逐页检查跳转目标与页边界。阅读器须支持文内链接才能点页码跳转。
- 第三条输出 41 份 UTF-8 TSV，按来源 ID 连接 `15-引用目录`。日期列以文本打开，防止软件自行补入年份。前三条命令会刷新指定路径的同名文件。最后一条复查表格关联、手册内容、跳转与无脚本窄屏显示，使用自定义路径可在命令后追加表格目录和手册 HTML 路径。

## 原稿与导入

1. 工作区原稿位于仓库外 `../../games/Fire Emblem Fortunes Weave/`。可设置 `FORTUNES_GUIDE_SOURCE` 指定另一处已存在的原稿根目录。在 `articles/<group>/<id>.md` 写正文，首部写标题、来源、关联和分组。互链写 `[可读文字](@id)`。改动事实表 `data/*.json` 时同步核对 `sources.json` 与 `reviews.json`。
2. 执行 `pnpm fortunes:import`，检查游戏 YAML、MDX、`src/data/fortunes/` 内的快照、目录和索引。不要直接改生成文件。导入器先验证整套内容，替换失败会恢复本轮已写入文件。再次导入应为 0 项变化。删除已有页面要先处理旧网址。
3. `pnpm dev`、`pnpm check` 和 `pnpm build` 会比较原稿与生成结果。缺省原稿目录不存在时，改用仓库的 `library.json` 重编译校验。显式设置的目录不存在会报错。`node scripts/fortunes/import.mjs --check --standalone` 可单独核对仓库快照。
4. `scripts/fortunes/` 管理导入、校验、调研表与离线输出。`src/lib/fortunes/` 管理地址、查询、价格、耐久、期限、席位和依赖计算。`src/components/fortunes/` 管理专题界面。原稿和完整参考数据留在构建侧。

## 验收

```sh
pnpm test:fortunes
pnpm test:guide-standalone
pnpm test:guide-links
pnpm test:guide-search
pnpm test:guide-layout
```

第一条依次运行数据反例、日期和路线计算、Astro 检查、全站构建、读者走查、断网单文件走查。单独运行 `pnpm test:fortunes-reader` 或 `pnpm test:fortunes-offline` 时，先更新 `dist`。浏览器测试使用 Playwright，可用 `CHROMIUM_PATH` 指向现有 Chromium，用 `FW_SHOTS` 指定截图目录。破坏性用例只操作临时副本。独立构建另查 255 个地址的站点地图与规范地址。扩充内容时同步更新覆盖数和边界用例。

网站、手册和调研表的共同上游是同一批原稿。网页截图与自动化检查只证明显示和计算行为。新增实机结论要保留版本、路线、难度、章节、触发前后状态和证据，再更新相应原稿。
