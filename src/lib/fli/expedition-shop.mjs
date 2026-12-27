import { el } from './ui.mjs';
export function shop({
  ctx,
  topic,
  rows,
  find,
  heap,
  total,
  fmt,
  hint,
  ref,
  go,
  pick,
  qty,
  tiny,
  del,
  tbl,
  actions,
  output,
  finder,
  fillFinder,
  query,
}) {
  const workCraft = rows(245)
    .filter((r) => r[12] !== '—')
    .map((r) => ({ code: r[0] }));
  function addGoodsToCart(id, n = 1) {
    const item = find(245, id);
    if (item) ctx.bag[id] = Math.min((+ctx.bag[id] || 0) + n, item[8] === '限一' ? 1 : 9999999);
  }
  return topic(
    '两柜购物',
    '1407',
    '填写本局可花余额，选货号、币种和包数。现场价按每包填写，留空用参考价。限一的货号最多放一包。换过的、没上架的先从清单移除。',
    [245, 246, 247, 253],
    {
      init: () => ({ coins: 0, gold: 0, example: 'shop', currency: '*' }),
      receive: ({ coins, gold, goods = [] }) => {
        if (coins !== undefined) ctx.coins = coins;
        if (gold !== undefined) ctx.gold = gold;
        for (const [id, n] of goods) addGoodsToCart(id, n);
      },
      top: () => [
        qty('coins', '剩余梦境点数', ctx.coins, 99999999999999),
        qty('gold', '剩余黄金碎片', ctx.gold, 99999999),
      ],
      picks: () => [
        query(
          '载入示例',
          [
            ['shop', '五笔购物 · 32 万与 4 枚'],
            ['arch', '十一项岛建 · 含待核'],
            ['books', '九十三张图纸 · 跨局总价'],
            ['models', '五座模型 · 跨局总价'],
          ],
          '示例 · 替换清单与余额'
        ),
        pick('currency', '选择柜台', [
          ['*', '两柜'],
          ['梦境点数', '梦境点数'],
          ['黄金碎片', '黄金碎片'],
        ]),
      ],
      pool: () =>
        rows(245)
          .filter((r) => ctx.currency === '*' || ctx.currency === r[3])
          .map((r) => [r[0], r[0] + ' · ' + r[2] + ' ×' + r[4] + ' · ' + r[5] + ' ' + r[3] + ' · ' + r[1]]),
      find: () => finder('整包商品'),
      change: () => fillFinder(),
      add: addGoodsToCart,
      focus: (i, r) => {
        if (i === 245) addGoodsToCart(r[0]);
      },
      demo: () => {
        ctx.bag = heap();
        ctx.price = heap();
        ctx.currency = '*';
        ctx.coins = 0;
        ctx.gold = 0;
        if (ctx.example === 'shop') {
          ctx.coins = 320000;
          ctx.gold = 4;
          for (const x of ['241', '018', '026', '025', '001']) addGoodsToCart('梦货' + x);
        }
        if (ctx.example === 'arch') for (const r of rows(245).slice(258, 269)) addGoodsToCart(r[0]);
        if (ctx.example === 'books') for (const row of workCraft) addGoodsToCart(row.code);
        if (ctx.example === 'models') for (const r of rows(256).slice(0, 5)) addGoodsToCart(r[6]);
      },
      lines: () =>
        tbl(
          '购物明细',
          '商品|货币|包数|每包|参考价|现场整包价|库存|操作',
          Object.entries(ctx.bag).map(([id, n], j) => {
            const r = find(245, id);
            return [
              [ref(245, id, r[2]), el('small', {}, id)],
              r[3],
              tiny('bag.' + id, id + '包数', n, r[8] === '限一' ? 1 : 9999999),
              r[4],
              r[5],
              tiny('price.' + id, id + '现场价', ctx.price[id], 99999999, '可空'),
              r[8],
              del(j),
            ];
          })
        ),
      paint: () => {
        const items = Object.entries(ctx.bag)
          .filter(([, n]) => +n)
          .map(([id, n]) => {
            const r = find(245, id),
              v = ctx.price[id],
              edit = v != null && v !== '',
              cost = edit ? +v : +r[5];
            return { r, n: +n, q: r[4] * n, x: cost * n, edit };
          });
        const known = items.filter((v) => Number.isFinite(v.x)),
          gap = items.filter((v) => !Number.isFinite(v.x));
        const cost = (curr) =>
          total(
            known.filter((v) => v.r[3] === curr),
            (v) => v.x
          );
        const point = cost('梦境点数'),
          gold = cost('黄金碎片'),
          p = +ctx.coins - point,
          g = +ctx.gold - gold;
        const warning = gap.length
          ? hint(
              '未计价 ' +
                gap.length +
                ' 行。请补每包现场价。' +
                gap.map(({ r }) => r[0] + ' ' + r[2]).join('、') +
                '。未计价时不能凭小计确认能买齐。',
              true
            )
          : '';
        const changes = items.filter(({ r }) => r[20] !== '—');
        output(
          [
            ['商品行', items.length],
            ['点数已知', point],
            ['碎片已知', gold],
            [p < 0 ? '点数还缺' : '点数余量', Math.abs(p)],
            [g < 0 ? '碎片还缺' : '碎片余量', Math.abs(g)],
          ],
          warning,
          items.length
            ? hint(
                p < 0 || g < 0
                  ? '当前余额不足。两种货币不能互相补差。'
                  : gap.length
                    ? '先核实价格。'
                    : '按填入的价格，两种余额都够。再核实货架、店级和库存。',
                p < 0 || g < 0
              )
            : '',
          tbl(
            '购物小票',
            '领取|件数|价目|小计|店级栏|上架参考|对柜',
            items.map(({ r, q, x, edit }) => [
              ref(245, r[0], r[2]),
              fmt(q),
              edit ? '现场' : r[19],
              Number.isFinite(x) ? fmt(x) + ' ' + r[3] : '未计',
              r[6],
              r[7] === '—' ? '—' : r[7] + '%',
              r[13] === '—' ? '—' : ref(245, r[13], r[13]),
            ])
          ),
          changes.length ? hint(changes.map(({ r }) => r[0] + ' ' + r[20]).join('　')) : '',
          actions(go('settle', '梦醒折算'), go('craft', '回岛制作'), go('forge', '装备工单'))
        );
      },
    }
  );
}
export function luck({ ctx, topic, rows, find, heading, hint, ref, cmd, pick, qty, tbl, output, draw }) {
  return topic(
    '黄金碎片掉落',
    '1408',
    '只适用于有对应掉落行的梦中战斗目标。输入当场合计加成百分数。右边的进阶额外行另算，不能把两项直接相加当作出货概率。',
    [243, 248, 232, 235],
    {
      init: () => ({ bonus: 0, target: '梦任务09' }),
      picks: () => [
        pick(
          'target',
          '目标',
          rows(243).map((r) => [r[0], r[0] + ' · ' + r[2] + ' · ' + r[4]]),
          true
        ),
        qty('bonus', '掉落率加成 %', ctx.bonus, 5000),
        cmd('boundary', '演示 +234%'),
      ],
      action: () => {
        ctx.bonus = 234;
        draw();
      },
      paint: () => {
        const r = find(243, ctx.target),
          roll = (n) => Math.min(100, Math.floor((n * (100 + +ctx.bonus)) / 100));
        const showA = r[12].includes('30%'),
          showB = r[12].includes('5%');
        output(
          [
            ['30% 行', showA ? roll(30) + '%' : '未用'],
            ['5% 行', showB ? roll(5) + '%' : '未用'],
            ['推荐值', r[4]],
          ],
          hint(r[1] + ' · ' + r[12] + '。' + r[8]),
          showA
            ? hint(
                '示算按基础百分比 ×（100 ＋ 加成百分数）÷ 100 向下取整，最高 100%。装备能否凑齐、加成叠法和实际结算待核。'
              )
            : hint('这一场没有采用战斗终点的两行基础率。另记现场收获。', true),
          heading('其他来源单独看'),
          tbl(
            '分支记录',
            '分支|目标|参考|判定条件',
            rows(248)
              .filter((v) => v[1] !== '加成示算')
              .map((v) => [ref(248, v[0], v[1]), v[2], v[4], v[5]])
          )
        );
      },
    }
  );
}
export function supply({
  ctx,
  topic,
  rows,
  find,
  index,
  heap,
  total,
  fmt,
  heading,
  hint,
  ref,
  go,
  pick,
  qty,
  tiny,
  tbl,
  actions,
  output,
  query,
}) {
  const meds = rows(249).map((r) => ({
    r,
    id: r[0],
    price: r[8] === '—' ? null : +r[9].match(/Z39-\d+\s*(\d+)金币/)[1],
  }));
  return topic(
    '幻界试炼行囊',
    '1409',
    '按出发前的目标件数和背包现货填表。只给波罗有记录的七种补给算金币。其余药和料理列缺口，点名称查看制作与其他供货。',
    [249, 250, 251, 252],
    {
      init: () => ({ example: 'sample', plan: rows(250)[0][0], money: 0 }),
      picks: () => [
        pick(
          'plan',
          '队伍参考',
          rows(250).map((r) => [r[0], r[0] + ' · ' + r[1]]),
          true
        ),
        qty('money', '携带金币'),
        query(
          '载入行囊',
          [
            ['sample', '物理队 · 六样'],
            ['magic', '法术队 · 喷雾替换'],
          ],
          '备药示例'
        ),
      ],
      demo: () => {
        ctx.stock = heap();
        ctx.bag = heap();
        for (const { r, id } of meds) ctx.bag[id] = +r[6];
        if (ctx.example === 'magic') {
          ctx.bag['行囊06'] = 0;
          ctx.bag['行囊07'] = 5;
        }
      },
      lines: () =>
        tbl(
          '随身补给',
          '物品|目标件数|背包已有|波罗单价|作用',
          meds.map(({ r, id, price }) => [
            ref(249, id, r[1]),
            tiny('bag.' + id, r[1] + '目标数', ctx.bag[id]),
            tiny('stock.' + id, r[1] + '现货', ctx.stock[id]),
            price == null ? '另找' : fmt(price),
            r[3],
          ])
        ),
      paint: () => {
        const buy = meds
          .map((v) => ({ ...v, n: Math.max(0, (ctx.bag[v.id] || 0) - (ctx.stock[v.id] || 0)) }))
          .filter((v) => v.n > 0);
        const price = total(buy, (v) => v.price * v.n),
          team = find(250, ctx.plan);
        output(
          [
            ['还缺种数', buy.length],
            ['补给件数', total(buy, (v) => v.n)],
            ['波罗金币', price],
            [
              '店外件数',
              total(
                buy.filter((v) => !v.price),
                (v) => v.n
              ),
            ],
            [price > ctx.money ? '金币还差' : '金币余量', Math.abs(price - ctx.money)],
          ],
          tbl(
            '补给清单',
            '物品|缺少|波罗小计|使用时机',
            buy.map(({ r, id, n, price }) => [ref(249, id, r[1]), fmt(n), price ? fmt(n * price) : '另备', r[5]])
          ),
          heading(team[1] + ' · ' + team[2]),
          hint(team[3] + '。' + team[8] + '。' + team[9] + '。' + team[10]),
          actions(
            go('forge', '把本队主角装备加入工单', '250.' + index(250, team[0])),
            ref(250, team[0], '本队详表')
          )
        );
      },
    }
  );
}
