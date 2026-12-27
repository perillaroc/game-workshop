// Adapted from the offline reader's 91 ledger definitions. The stable tag,
// not a translated title or array position, is the interchange identity.
export function shelves(db) {
  const ledgers = new Map(),
    bySlug = new Map(),
    mapNotes = new Map(),
    byCell = new Map();
  function led(k, title, i, kind, summary, extract = () => true, name = (r, j) => r[0]) {
    if (!db[i]) return;
    const items = [];
    db[i].rows.forEach((r, j) => {
      if (!extract(r, j)) return;
      const id = name(r, j),
        tag = k + '/' + id;
      if (bySlug.has(tag)) throw Error('重复记录 ' + tag);
      // 名录仍可检索、写笔记和导入旧标记。留档行的勾只记已阅。
      const category = i === 142 ? r[7] : i === 137 || i === 139 || i === 301 ? r[4] : '';
      const refOnly = category === '留档' || category.startsWith('留档·');
      const o = { k, i, j, tag, id, title: summary(r, j), kind: refOnly ? '留档已阅' : kind, refOnly };
      bySlug.set(tag, o);
      const cells = i + '.' + j;
      if (!byCell.has(cells)) byCell.set(cells, []);
      byCell.get(cells).push(o);
      items.push(o);
      if (i === 109 || i === 101) mapNotes.set(r[0], o);
    });
    ledgers.set(k, { k, title, items });
  }
  led('save', '全程 · 八十项总册', 346, '已核', (r) => [
    r[3],
    r[1] + ' · ' + r[6] + '　' + (r[4] === '—' ? '自记' : r[4] + ' ' + r[5]) + '　' + r[9],
  ]);
  led('chron', '存档年表 · 十二类留记', 349, '已记', (r) => [
    r[1] + ' · 第 ' + Number(r[0].slice(-2)) + ' 笔',
    r[3] + '　' + r[4] + '　' + r[5],
  ]);
  led('routes', '进程 · 六条路线', 347, '走完', (r) => [
    r[1] + ' · ' + r[2] + '　' + r[3],
    r[5] + '　' + r[6] + ' · ' + r[8],
  ]);
  led('sections', '篇目 · 全书节次', 350, '已读', (r) => [r[1] + ' · ' + r[3], r[5] + ' · ' + r[2] + '　' + r[7]]);
  led('inventory', '图鉴 · 全部候选物号', 301, '见过', (r) => [
    r[1],
    r[2] + ' · ' + r[4] + '　' + r[7] + '　' + (r[4] === '留档' ? r[8] + '。' : '') + r[9],
  ]);
  led('career', '职业 · 十四张执照', 313, '已办', (r) => [r[1], r[6] + ' · ' + r[10] + '　' + r[11]]);
  led(
    'first',
    '职业 · 首职十二选一',
    332,
    '开局',
    (r) => [r[5] + ' · ' + r[1], r[8] + '　全档只记当初首选的一行。'],
    (r) => r[3] === '首职限定'
  );
  led('levels', '职业 · 百级', 313, '满级', (r) => [r[1], r[2] + ' · 写当前等级，满级后另看阶级。']);
  led('controls', '手柄 · 分配与试招', 341, '已试', (r) => [r[1] + ' · ' + r[2], r[3] + '　' + r[5]]);
  led(
    'kits',
    '战斗 · 四职配装',
    67,
    '已用',
    (r) => [r[3], r[5]],
    (r) => r[2] === '配装'
  );
  led('teams', '伙伴 · 三种同行与试战', 226, '用过', (r) => [
    r[1] + ' · ' + r[3],
    [r[6], r[7], r[8]].join('、') + '　' + r[11],
  ]);
  led('benefits', '伙伴 · 五百点能力', 225, '已学', (r) => [r[1], r[2] + ' · ' + r[11]]);
  led('souvenir', '交往 · 纪念物', 320, '已得', (r) => [r[8], r[1] + ' · ' + r[4] + '　' + r[3]]);
  led(
    'sites',
    '据点 · 发展评价',
    228,
    '已查',
    (r) => [r[3], r[5] + '　' + r[6] + '。最高与当前分开填。'],
    (r) => r[0] === '居02'
  );
  led(
    'houses',
    '据点 · 住宅与住户',
    321,
    '竣工',
    (r) => ['住户 ' + r[0].slice(3), '自记门牌和住户。图纸 P3 的示例门前位置 ' + r[11] + ' 可自行调整。'],
    (r) => r[1] === 'P3' && r[2] === '岛民房屋',
    (r) => r[0].slice(3)
  );
  led('debris', '据点 · 清障', 31, '清理', (r) => [
    r[2] + ' · ' + r[1] + ' 人',
    r[3] + ' ×' + r[4] + '　参考格 ' + r[5] + '，' + r[6],
  ]);
  led('openings', '旅程 · 功能开放', 312, '可用', (r) => [r[2], r[1] + ' · ' + r[3] + '　' + r[4] + '　' + r[5]]);
  led('fields', '据点 · 七种田', 37, '种过', (r) => [r[0], r[1] + ' · ' + r[2] + '　' + r[3]]);
  led('plot', '工程 · 逐件放样', 321, '放置', (r) => [
    r[1] + ' · ' + r[2],
    '左 ' + r[6] + ' 上 ' + r[7] + '　' + r[8] + ' × ' + r[9] + '　门廊 ' + r[11],
  ]);
  led('tracks', '工程 · 回路与距离', 323, '已走', (r) => [r[1] + ' · ' + r[2], r[7] + '　参考 ' + r[4] + ' 格']);
  led('tracklog', '工程 · 三期和三图', 322, '留影', (r) => [
    r[1],
    r[3] + ' 户 · ' + r[4] + ' 田 · ' + r[5] + ' 馆　' + r[2],
  ]);
  led('decor', '工程 · 室内外陈设', 324, '布置', (r) => [
    r[1] + ' · ' + r[5],
    r[3] + ' · ' + r[6] + '　' + r[8] + '　' + r[13],
  ]);
  led('order', '制作 · 成套工单', 67, '做完', (r) => [r[3], r[2] + ' · ' + r[4] + ' 件　' + r[5]]);
  led(
    'meals',
    '食药 · 普通与极品',
    304,
    '配对',
    (r) => [r[1], r[7] + ' 对 ' + r[0] + '　' + r[5]],
    (r) => r[7] !== '—'
  );
  led('money', '交易 · 按货号留账', 335, '已记', (r) => [
    r[1],
    r[4] + ' · ' + r[6] + '　' + r[7] + ' ' + r[8] + '　' + r[10],
  ]);
  led('port', '旅行 · 航班登记', 106, '可用', (r) => [r[2], r[1] + ' · ' + r[4] + '　' + r[5]]);
  led('zones', '大陆 · 七档开放', 111, '七档', (r) => [r[1], r[2] + ' · 先记当前可用最高档。' + r[12]]);
  led('gratitude', '大陆 · 回塔领奖', 111, '已领', (r) => [r[1], r[9] + ' · ' + r[10]]);
  led(
    'areas',
    '大陆 · 各区各档观察',
    108,
    '记录',
    (r) => [r[1] + ' · 第 ' + r[2] + ' 档', r[3] + ' 点 · ' + r[5]],
    () => true,
    (r) => r[0] + '-' + r[2]
  );
  led(
    'duels',
    '幻界 · 普通与进阶',
    251,
    '胜利',
    (r) => [r[1] === '100' ? '普通试炼' : '进阶试炼', r[1] + ' · ' + r[4] + '　' + r[5]],
    (r) => r[2] === '开放'
  );
  led('extras', '权益 · 单人及外部范围', 338, '核过', (r) => [r[2], r[3] + ' · ' + r[4]]);
  led('gifts', '领取 · 服装与特典', 339, '已得', (r) => [r[3], r[2] + ' · ' + r[7]]);
  led('codes', '领取 · 十一批公开暗号', 336, '已收', (r) => [r[1] + ' · ' + r[2], r[4]]);
  led('guides', '菜单 · 指南主题', 308, '熟悉', (r) => [r[1] + ' · ' + r[7], r[2] + '　' + r[4]]);
  led('changes', '旧档 · 调整与订正', 344, '核过', (r) => [r[1], r[5] + '　' + r[6]]);
  led('expedition', '迷宫 · 年代', 201, '走完', (r) => [
    r[1] + ' → ' + r[2] + ' 年前',
    '目标 ' + r[3] + ' 级 · 基础果实 ' + r[4] + (r[5] === r[4] ? '' : ' 或 ' + r[5]) + ' 枚',
  ]);
  led('ending', '迷宫 · 楼层终点', 203, '通过', (r) => [r[2], r[1] + ' · ' + r[4] + '　' + r[6]]);
  led('offering', '迷宫 · 女神像供品', 204, '献过', (r) => [r[4], r[1] + ' · ' + r[5]]);
  led(
    'aging',
    '熟成 · 原件与研磨件',
    208,
    '取回',
    (r) => [r[1], r[3] + ' · ' + r[4] + '　' + r[6] + '　' + r[10]],
    (r) => r[4] !== '无表'
  );
  led('fruit', '女神果实交换', 210, '换过', (r) => [r[1], r[2] + ' · ' + r[3] + ' 枚　' + r[5]]);
  led('return', '片尾前后', 211, '已办', (r) => [r[5], r[1] + ' · ' + r[2] + '　' + r[6]]);
  led('research', '暗之研究 · 鉴定', 213, '已学', (r) => [r[2] + ' · ' + r[4], r[1] + ' · ' + r[3] + '　' + r[12]]);
  led('seals', '深层 · 八处封印', 215, '解封', (r) => [r[2], r[1] + ' · 暗之炎 ' + r[3] + '　' + r[6]]);
  led('legend', '四系装备 · 工单', 218, '留用', (r) => [
    r[3],
    r[4] + ' · ' + r[7] + '　' + r[9] + ' ' + r[10] + '　研磨 ' + r[11],
  ]);
  led('master', '终局 · 十四职业', 223, '到达', (r) => [
    r[1] + ' · 绝世英雄',
    r[3] + ' · 末批 ' + r[7] + ' 项　全盘 ' + r[13] + ' 点',
  ]);
  led('island', '长期岛居 · 回访', 228, '记录', (r) => [r[2], r[4] + ' · ' + r[5] + '　' + r[6]]);
  led('dream', '梦境 · 行程', 229, '经历', (r) => [r[3], r[1] + ' · ' + r[2] + '　' + r[4]]);
  led('guest', '梦境 · 当局搭档', 233, '同行', (r) => [r[1], r[2] + ' · ' + r[5]]);
  led('tasks', '梦境 · 各地见闻', 234, '遇过', (r) => [r[2], r[1] + ' · ' + r[3] + '　' + r[4]]);
  led('dreame', '梦境 · 敌人', 235, '遇过', (r) => [r[1], r[2] + ' · ' + r[5] + '　' + r[7]]);
  led('dreamg', '梦境 · 采集物', 236, '见过', (r) => [r[2], r[1] + ' · ' + r[6] + '　' + r[7]]);
  led('monument', '梦境 · 石像', 240, '已答', (r) => [r[2], r[1] + ' · ' + r[3] + '　' + r[4]]);
  led('mission', '梦境 · 教学与终点', 243, '通过', (r) => [r[2], r[1] + ' · 推荐 ' + r[4] + '　' + r[8]]);
  led('store', '梦境商店 · 两柜合并', 253, '已换', (r) => [r[1], r[2] + ' · ' + r[5] + '　' + r[4] + '　' + r[14]]);
  led('dreamgoals', '床边记录与店级', 247, '已核', (r) => [r[2], r[1] + ' · ' + r[3] + '　' + r[8]]);
  led('standby', '幻界 · 七队试战', 250, '出战', (r) => [r[1], r[3] + '　' + r[8]]);
  led('proof', '幻界 · 两场战利品', 252, '已得', (r) => [r[4], r[1] + ' · ' + r[3] + '　' + r[12]]);
  led('display', '回岛 · 模型展位', 256, '布置', (r) => [r[4], r[2] + ' · ' + r[5] + '　观赏格 ' + r[12]]);
  for (const [k, name, code, op] of [
    ['story', '故事进程', '主线', '推进'],
    ['trials', '职业试炼', '职业试炼', '完成'],
    ['board', '五地公告栏', '公告栏', '已领'],
  ])
    led(
      k,
      name,
      128,
      op,
      (r) => [r[4], r[3] + ' · ' + r[5] + '　' + r[7]],
      (r) => r[1] === code && r[5] !== '章节提示' && r[5] !== '首职分支'
    );
  led('quests', '大家的委托', 123, '交回', (r) => [
    r[7],
    r[4] + ' · ' + r[5] + '　' + r[11] + (r[12] === '—' ? '' : ' · ' + r[12]) + '　' + r[18],
  ]);
  led('games', '竞技场', 126, '已胜', (r) => [r[5], r[1] + ' · ' + r[3] + '　推荐 ' + r[4] + ' 级　' + r[11]]);
  led(
    'stock',
    '玛可进货',
    49,
    '交回',
    (r) => [r[1] + ' ×' + r[2], r[0] + '　' + r[3]],
    () => true,
    (r, j) => '进' + String(j + 1).padStart(2, '0')
  );
  led('resident', '住户配方', 34, '已学', (r) => [r[3], r[1] + ' · ' + r[2] + '　' + r[4]]);
  led('skills', '技能面板', 2, '已学', (r) => [r[4], r[2] + ' · ' + r[5] + '　' + r[7] + ' 点　' + r[6]]);
  led('team', '伙伴加入', 135, '加入', (r) => [r[1], r[2] + ' · ' + r[3] + '　' + r[6]]);
  led('bond', '伙伴信赖', 135, '满信赖', (r) => [r[1], r[2] + '　满信赖纪念物 · ' + r[11]]);
  led(
    'boost',
    '伙伴强化',
    135,
    '已强化满',
    (r) => [r[1], r[2] + ' · ' + r[17]],
    (r) => r[0] !== 'B50'
  );
  led('enemies', '怪物与遭遇', 130, '击败', (r) => [r[1], r[2] + ' · ' + r[7]]);
  led('gather', '采集物', 133, '取得', (r) => [r[2], r[1] + ' · ' + r[6]]);
  led(
    'rides',
    '坐骑',
    136,
    '已得',
    (r) => [r[2], r[11] + ' · ' + r[3] + '　' + r[4]],
    (r) => r[0] !== '骑19'
  );
  led('district', '十五区', 111, '已查', (r) => [
    r[1],
    r[3] + '　塔格 ' + r[4] + '　木叶灵 ' + r[9] + '　' + r[11],
  ]);
  led('helpers', '聚落援助', 117, '援助', (r) => [r[1], r[2] + '　' + r[3]]);
  led('challenges', '区域挑战', 114, '完成', (r) => [r[4], r[2] + ' · ' + r[3] + '　' + r[6]]);
  led('isle', '诸岛开箱 · 内容', 102, '到手', (r) => [r[4] + ' ×' + r[5], r[1] + ' ' + r[2] + '　' + r[3]]);
  led(
    'ground',
    '诸岛与洞内 · 地点',
    101,
    '已访',
    (r) => [r[4], r[1] + ' ' + r[2] + ' · ' + r[3] + '　' + r[6] + ' / ' + r[7]],
    (r) => Number.isFinite(+r[6]) && r[6] !== ''
  );
  const specialLayers = {
    木叶灵: ['leaves', '木叶灵', '已找'],
    神祠: ['temples', '神祠', '通过'],
    宝箱: ['chests', '大陆宝箱 · 地点', '已访'],
    石像: ['stone', '石像', '已查'],
    塔: ['towers', '调查塔', '已开'],
  };
  for (const [layer, [k, title, kind]] of Object.entries(specialLayers))
    led(
      k,
      title,
      109,
      kind,
      (r) => {
        const alt = layer === '木叶灵' ? db[110].rows.find((t) => t[0] === r[0]) : null;
        return [
          r[4],
          r[1] +
            ' ' +
            r[2] +
            '　' +
            r[6] +
            ' / ' +
            r[7] +
            '　' +
            (alt ? alt[5] + '　' + alt[6] + ' ×' + alt[7] : r[5] !== '—' ? r[5] : r[8]),
        ];
      },
      (r) => r[3] === layer
    );
  led(
    'markers',
    '大陆 · 其他地点',
    109,
    '已访',
    (r) => [r[4], r[1] + ' ' + r[2] + ' · ' + r[3] + '　' + r[6] + ' / ' + r[7]],
    (r) => !Object.hasOwn(specialLayers, r[3])
  );
  led('drops', '大陆宝箱 · 内容', 119, '到手', (r) => [
    r[3] + ' ×' + r[4],
    r[1] + ' ' + r[2] + ' · ' + r[5] + '　' + r[8],
  ]);
  led(
    'recipes',
    '制作配方',
    50,
    '已学',
    (r) => [r[2] + (r[3] === '—' ? '' : ' · ' + r[3]), r[1] + ' · ' + r[8]],
    (r) => r[10] === '可排用料'
  );
  led(
    'crafted',
    '亲手制作',
    50,
    '已做',
    (r) => [r[2] + (r[3] === '—' ? '' : ' · ' + r[3]), r[1] + ' · ' + r[9]],
    (r) => r[10] === '可排用料'
  );
  led('outfit', '武具与工具', 137, '已得', (r) => [
    r[3],
    r[1] + ' · ' + r[2] + '　' + r[4] + (r[4].startsWith('留档') ? '。' + r[5] : ''),
  ]);
  led('looks', '造型与换色', 138, '可选', (r) => [r[3], r[1] + ' · ' + r[2] + '　' + r[6]]);
  led('home', '陈列与设计', 139, '收藏', (r) => [r[1], r[2] + ' · ' + r[4] + '　' + r[5]]);
  led('treasures', '梦境宝物', 141, '遇过', (r) => [r[1], r[2] + '　宝物折算 ' + r[5] + '　同名普通物 ' + r[6]]);
  led('special', '重要物品记录', 142, '已核', (r) => [
    r[2],
    r[3] + ' · ' + r[4] + '　' + r[7] + (r[7].startsWith('留档') ? '。' + r[6] : ''),
  ]);

  function shareRecord(i, fn) {
    db[i].rows.forEach((r, j) => {
      const cell = i + '.' + j,
        src = byCell.get(cell) || [];
      for (const tag of fn(r, j)) {
        const obj = bySlug.get(tag);
        if (obj && !src.includes(obj)) src.push(obj);
      }
      if (src.length) byCell.set(cell, src);
    });
  }
  for (const n of [303, 304, 305, 309]) shareRecord(n, (r) => ['inventory/' + r[0]]);
  shareRecord(301, (r) => [
    { D36: 'rides', D37: 'outfit', D39: 'home', D41: 'treasures', D42: 'special' }[r[6]] + '/' + r[7],
  ]);
  shareRecord(306, (r) => ['recipes/' + r[0], 'crafted/' + r[0]]);
  shareRecord(311, (r) => ['story/' + r[0]]);
  shareRecord(313, (r) => ['master/' + r[0]]);
  shareRecord(315, (r) => ['skills/' + r[0]]);
  shareRecord(318, (r) => ['team/' + r[4]]);
  for (const n of [319, 320]) shareRecord(n, (r) => ['team/' + r[0], 'bond/' + r[0], 'boost/' + r[0]]);
  shareRecord(326, (r) => ['district/' + r[0]]);
  shareRecord(327, (r) => ['enemies/' + r[0]]);
  shareRecord(328, (r) => ['gather/' + r[0]]);
  shareRecord(331, (r) => ['isle/' + r[0], 'drops/' + r[0]]);
  shareRecord(332, (r) => [
    { 主线: 'story', 职业试炼: 'trials', 公告栏: 'board', 大家的委托: 'quests', 竞技场: 'games' }[r[2]] +
      '/' +
      r[0],
  ]);
  shareRecord(334, (r) => ['mission/' + r[0], 'seals/' + r[0]]);
  shareRecord(337, (r) => ['codes/' + r[0].split('-')[0]]);
  shareRecord(143, (r) => ['save/' + r[0]]);
  shareRecord(28, (r) => ['board/板' + r[0].slice(1)]);
  shareRecord(3, (r) => ['trials/' + r[0], 'first/' + r[0]]);
  shareRecord(128, (r) => ['first/' + r[0]]);
  shareRecord(44, (r) => ['money/' + r[0]]);
  return { ledgers, bySlug, mapNotes, byCell };
}
