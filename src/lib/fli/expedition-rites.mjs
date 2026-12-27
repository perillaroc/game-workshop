export function age({
  ctx,
  topic,
  rows,
  find,
  heap,
  total,
  fmt,
  heading,
  hint,
  ref,
  pick,
  tiny,
  del,
  tbl,
  output,
  finder,
  addGoods,
  query,
}) {
  const gearText = (r) => r[1] + ' · ' + r[3] + ' · ' + r[4] + ' · ' + r[0];
  return topic(
    '祭坛熟成',
    '1304',
    '选祭坛可放的实物和这棵树的终点。再把素材按种类加入，修改件数看星档。池号与物号用于核对同名件。',
    [201, 207, 208, 209],
    {
      init: () => ({ gear: 'P30-0119', end: '年01' }),
      gear: () => rows(208).map((r) => [r[0], gearText(r)]),
      top: () =>
        pick(
          'end',
          '终点年代',
          rows(201).map((r) => [r[0], r[2] + ' 年前'])
        ),
      picks: () =>
        query(
          '载入配料',
          [
            ['first', '空手 · 一星'],
            ['half', '黑玛瑙与银币袋 · 500'],
            ['full', '钻石与两种钱袋 · 1,000'],
          ],
          '配料示例'
        ),
      pool: () => rows(209).map((r) => [r[0], r[1] + ' · ' + r[3] + ' 点 · ' + r[0]]),
      find: () => finder('备选素材'),
      focus: (i, r) => {
        if (i === 208) ctx.gear = r[0];
        if (i === 209) addGoods(r[0]);
        if (i === 201) ctx.end = r[0];
        if (i === 207) {
          ctx.gear = find(208, r[1], 4)[0];
          ctx.end = find(201, r[3], 8)[0];
        }
      },
      demo: () => {
        ctx.bag =
          ctx.example === 'half'
            ? { 埋011: 2, 埋171: 2 }
            : ctx.example === 'full'
              ? { 埋012: 4, 埋043: 1, 埋171: 1 }
              : heap();
      },
      lines: () =>
        tbl(
          '本次投料',
          '素材|单件点数|件数|三星需此物|调整',
          Object.entries(ctx.bag).map(([id, n], j) => {
            const r = find(209, id);
            return [ref(209, id, r[1]), r[3], tiny('bag.' + id, r[1] + '数量', n), r[5], del(j)];
          })
        ),
      paint: () => {
        const gear = find(208, ctx.gear),
          period = find(201, ctx.end)[8],
          p = total(Object.entries(ctx.bag), ([id, n]) => +find(209, id)[3] * n);
        const stars = (p >= 1000 ? 3 : p >= 500 ? 2 : 1) + '星',
          pool = gear ? rows(207).filter((r) => r[1] === gear[4] && r[3] === period && r[4] === stars) : [];
        const note = gear ? [gear[1], gear[4], gear[5], gear[6]].join(' · ') : '请修改装备筛选条件';
        output(
          [
            ['素材合计', p],
            ['当前档', stars],
            ['距二星', Math.max(500 - p, 0)],
            ['距三星', Math.max(1000 - p, 0)],
            ['候选项', pool.length],
          ],
          hint(note, !pool.length),
          p > 1000 ? hint('高出三星线 ' + fmt(p - 1000) + ' 点。先减少零头，星档到此为止。', true) : '',
          pool.length
            ? [
                heading(period + ' 年前 · ' + stars),
                tbl(
                  '本档全部候选',
                  '效果|数值|单项约率|表内档号',
                  pool.map((r) => [ref(207, r[0], r[6]), r[7], r[8], r[10]])
                ),
                hint('每行是一种可能。参考权重经过舍入，合计可能不正好是 100%。点效果核对出处。'),
              ]
            : hint('没有可核的候选表。请在祭坛确认物品，可换一件再试。', true)
        );
      },
    }
  );
}
export function tablet({
  ctx,
  topic,
  rows,
  find,
  nn,
  total,
  fmt,
  percent,
  heading,
  hint,
  ref,
  cmd,
  pick,
  qty,
  flag,
  tbl,
  actions,
  output,
  lineDraw,
}) {
  const weight = total(rows(213), (r) => +r[6]);
  return topic(
    '石板与暗之炎',
    '1307',
    '石板按重复独立抽取作估算。暗之炎按还想开的封印算。两种收成分列，库存只填当前可用数。',
    [212, 213, 214, 215],
    {
      init: () => ({
        want: '鉴011',
        stones: 10,
        flame: 0,
        seal: Object.fromEntries(rows(215).map((r) => [r[0], 1])),
        enemy: '研01',
        count: 1,
      }),
      top: () => [
        pick(
          'want',
          '想要的配方或设计',
          rows(213).map((r) => [r[0], r[2] + ' · ' + r[4] + ' · ' + r[1]])
        ),
        qty('stones', '石板枚数'),
        qty('flame', '已有暗之炎'),
      ],
      picks: () => [
        pick(
          'enemy',
          '参考敌人或采集物',
          rows(212).map((r) => [r[0], r[0] + ' · ' + r[3] + ' · ' + r[5]])
        ),
        qty('count', '重复次数'),
        actions(cmd('six', '六处配方'), cmd('eight', '全选'), cmd('none', '全不选')),
      ],
      action: (k) => {
        for (const r of rows(215)) ctx.seal[r[0]] = k === 'eight' || (k === 'six' && r[8] !== '—') ? 1 : 0;
        lineDraw();
      },
      focus: (i, r) => {
        if (i === 213) ctx.want = r[0];
        if (i === 212) ctx.enemy = r[0];
      },
      lines: () => [
        heading('只勾还要去的封印'),
        tbl(
          '八处封印',
          '地点|需求|纳入|收获',
          rows(215).map((r) => [ref(215, r[0], r[2]), r[3], flag('seal', r[0], '计入'), r[6]])
        ),
      ],
      paint: () => {
        const s = find(213, ctx.want),
          p = +s[6] / weight,
          q = +s[8] / weight,
          g = total(rows(215), (r) => +r[3] * ctx.seal[r[0]]);
        const enemy = find(212, ctx.enemy),
          counts = [...new Set([1, nn(ctx.stones, 1e9), +s[10], Math.ceil(Math.log(0.1) / Math.log1p(-p))])].sort(
            (a, b) => a - b
          );
        const chance = (x, n) => percent(-Math.expm1(Math.log1p(-x) * n) * 100);
        const mean = (v) =>
          /^[约]?\d+(\.\d+)?%$/.test(v)
            ? '约 ' +
              ((parseFloat(v.replace('约', '')) * ctx.count) / 100).toLocaleString('zh-CN', {
                maximumFractionDigits: 3,
              })
            : '待核';
        output(
          [
            ['选中档至少一次', chance(p, ctx.stones)],
            ['同名任一档', chance(q, ctx.stones)],
            ['暗之炎需求', g],
            ['还缺', Math.max(g - ctx.flame, 0)],
          ],
          heading(s[2] + ' · ' + s[4]),
          tbl(
            '累计至少一次',
            '枚数|选中档|同名任一档',
            counts.map((n) => [fmt(n), chance(p, n), chance(q, n)])
          ),
          hint(
            '单档权重 ' +
              s[6] +
              '，同名合计 ' +
              s[8] +
              '，总权重 ' +
              weight +
              '。已学配方再出时查补偿表，重复不承诺另发新图。'
          ),
          heading(enemy[0] + ' · ' + enemy[3] + ' · ' + fmt(+ctx.count) + ' 次'),
          tbl('单项均值', '收成|基础记录|平均命中次数', [
            ['石板', enemy[6], mean(enemy[6])],
            ['暗之炎', enemy[7], mean(enemy[7])],
          ]),
          hint(enemy[4] + ' · ' + enemy[10] + '。' + enemy[11])
        );
      },
    }
  );
}
