# 《歧路旅人0》配队与培养维护

## 资料分工

- 原稿位于仓库上两级的 `games/Octopath Traveler 0/歧路旅人0 角色培养与队伍攻略.md`。章节编号、站位、双表、技能、变阵关系与原始出处由它维护。运行 `pnpm handbook:import` 同步快照和生成页。仓库单独构建时使用 `src/data/octopath-handbook.json`。禁止手改生成的 MDX。
- `src/data/octopath/teams.json` 维护每场的取舍。按 `number` 和 `members[].actor` 关联开战表。导入器合并原稿同队双表的自有战技、支援、装备与额外精粹，逐项采用补充数据中明确写出的修订。引用别队章节不会继承对方配装。成员顺序、前后排、搭档和跳转地址均由原稿决定。
- `skills`、`support` 是自有项，`gear` 为当前装备，`change` 说明升级、分配或退让。`active`、`passive` 引用附录精粹名，分别最多三项、两项。空数组表示建议留空，原因写入 `slots`。未核实的效果写清限制和保底走法。未录入整队建议时仅显示原稿，已录入的队伍必须覆盖每个非空位。空后排没有配装。
- `src/data/octopath/variants.json` 按阵容编号和原稿变阵两人的有序身份关联，补战前替换的收益与损失。招募目标和替补不加入开战表。
- `action` 写每列实际能做的关键动作，主动换人后同列不再追加普通行动，回合末追击、随机段数和概率再动按实际触发处理。引用玩家的站位或流程时，用 `record` 说明引用范围，并在原稿「资料与实战」段给出网页出处。其余方案统一标明按技能推演。
- `src/data/octopath/routes.json` 每名同伴或主角职业一条。起步两项、建议新增五项、停手点、解锁、装备、自己装与制给别人的精粹分开维护。出场节点以阵容编号关联，角色页本队配置直接查同一条开战记录。
- `src/data/octopath/abilities.json` 登记每人的可用武器和四项自有支援。与[角色资料](https://monogamer.net/games/ot0-characters/)、[主角职业](https://monogamer.net/games/ot0-job/)及原稿逐人核对，不能由职业名推断。普里姆萝洁的回避与速度按[角色表](https://appmedia.jp/octopathtraveler0/79557017)和原稿列序。自有支援在新增第 2 至 5 项战技后依次开放，剧情例外以当期菜单为准。
- 6.3.1 / 6.3.2 技能反查表提供持有人和可制名单，用于检查全部战技、支援与推荐制作项。保留「列出的持有人均可制」「某人可制，某人自有、不可制」等资格句式及人物锚点。6.1 精粹附录提供槽型、武器要求和具体取得路径。对未单列的自有战技与支援，培养路线回链人物条目。
- 同队同种精粹仅一人优先，其余注明「（第二枚）」或「（有余量）」，并给出未取得时的行动。稀有装备放在实际接收者的 `gear` 字段，别人的退让和交接写入 `change`。装备与精粹附录的应用入口从这些记录反查。

## 变更检查

`src/lib/octopath-builds.ts` 在写入快照前和页面渲染时使用同一套校验。逐个检查成员与阵容、重复记录、缺项、精粹类别、槽数、学习路线与制作资格。修改双表栏目或精粹写法时同步修改解析器及失败用例，保留原章节锚点。

1. 运行 `pnpm handbook:import` 与 `pnpm test:octopath-builds`。重复导入应无额外变化。
2. 运行 `pnpm check`、`pnpm build` 和 `pnpm test:octopath-reader`。检查站位、个人配置与全队清单是否对应，培养分项、分享地址、搜索与附录是否可往返。换标题时在 `src/lib/octopath-labels.mjs` 维护网站用语，保留原稿编号和历史链接。
3. 对导入器、站位或书签的变动运行 `pnpm test:handbook`。本测试在临时目录中检查原稿、独立快照、换位和错误恢复。
4. 运行 `pnpm test:publication`、`pnpm test:stages`、`pnpm test:companions`、`pnpm test:navigation` 和 `pnpm test:guide-search` 检查历史入口、不同屏宽和站内搜索。
