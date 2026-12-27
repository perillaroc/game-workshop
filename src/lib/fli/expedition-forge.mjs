import { el } from './ui.mjs';
export function forge({
  ctx,
  key,
  topic,
  rows,
  find,
  add,
  heap,
  by,
  total,
  fmt,
  heading,
  hint,
  small,
  ref,
  production,
  cmd,
  qty,
  tiny,
  flag,
  del,
  tbl,
  actions,
  output,
  finder,
  addGoods,
  query,
  cart,
}) {
  /* 直接料按同名合并。真·时之的前身先冲掉可交库存，余下才加一次工序。 */
  const f = key === 'forge';
  const workGear = f
    ? rows(218).map((r) => ({
        i: 218,
        code: r[0],
        id: r[4],
        name: r[3],
        group: r[2],
        power: r[8],
        job: r[7],
        mat: r[21],
        grind: r[11] !== '—',
        base: r[2] === '真·时之' ? rows(218).find((v) => v[1] === r[1] && v[2] === '时之')[4] : '',
      }))
    : [];
  const workCraft = rows(245)
    .filter((r) => r[12] !== '—')
    .map((r) => ({
      i: 245,
      code: r[0],
      id: r[12],
      name: r[2],
      group: r[1],
      power: r[15],
      job: r[14],
      mat: r[16],
      grind: false,
      book: r[3],
      price: +r[5],
    }));
  const gearById = f
      ? by(workGear.concat(workCraft.filter((v) => find(221, '套08')[22].includes(v.id))), (v) => v.id)
      : heap(),
    craftById = by(workCraft, (v) => v.id);
  const workGoods = () => (key === 'forge' ? gearById : craftById);
  const getMat = (t) => t.split('、').map((x) => x.split('×'));
  const knownGear = f ? rows(220).map((r) => r[1]) : [],
    knownCraft = f ? [] : rows(254).map((r) => r[0]);
  const orderDemo = (code) => {
    const f = key === 'forge',
      row = find(f ? 221 : 255, code);
    if (!row) return;
    ctx.bag = heap();
    ctx.bases = heap();
    ctx.stock = heap();
    ctx.owned = heap();
    ctx.stone = 0;
    const ids = row[f ? 22 : 17].split('、');
    for (const id of ids) addGoods(id);
    if (f)
      for (const id of ids) {
        const parent = gearById[id].base;
        if (!parent) continue;
        if (ctx.bag[parent]) {
          if (!--ctx.bag[parent]) delete ctx.bag[parent];
        } else add(ctx.bases, id);
      }
  };
  function sumOrder() {
    const f = key === 'forge',
      goods = workGoods(),
      mats = heap(),
      runs = heap(),
      use = heap(),
      list = Object.entries(ctx.bag);
    let keep = 0,
      steps = 0,
      turns = 0,
      grind = 0,
      coins = 0,
      gold = 0,
      bookNo = 0;
    function craft(id, n) {
      const g = goods[id];
      for (const [name, amt] of getMat(g.mat)) {
        if (g.base && name === goods[g.base].name) {
          const x = Math.min(n, +ctx.bases[id] || 0);
          add(use, g.base, x);
          turns += x;
          craft(g.base, n - x);
        } else add(mats, name, n * +amt);
      }
      add(runs, id, n);
      steps += n;
    }
    for (const [id, q] of list) {
      const n = +q,
        g = goods[id];
      keep += n;
      if (f && g.grind) grind += n;
      if (!f && n && !ctx.owned[id]) {
        bookNo++;
        if (g.book === '梦境点数') coins += g.price;
        else gold += g.price;
      }
      craft(id, n);
    }
    const ordered = (f ? knownGear : knownCraft).filter((x) => Object.hasOwn(mats, x));
    const other = Object.keys(mats).filter((x) => !ordered.includes(x));
    const mat = ordered.concat(other).map((name) => {
      const item = (f ? knownGear : knownCraft).indexOf(name);
      const stock = Math.min(+ctx.stock[name] || 0, mats[name]),
        need = mats[name] - stock;
      const shop = rows(245).filter(
        (r) =>
          r[2] === name &&
          r[8] === '可重复' &&
          (f ? knownGear.indexOf(name) >= 0 && knownGear.indexOf(name) < 8 : true)
      );
      const cash = shop.find((r) => r[3] === '梦境点数'),
        frag = shop.find((r) => r[3] === '黄金碎片');
      const packs = (r) => (r ? Math.ceil(need / +r[4]) : 0),
        price = (r) => (r ? packs(r) * +r[5] : 0);
      return {
        name,
        item,
        stock,
        need,
        all: mats[name],
        cash,
        frag,
        points: price(cash),
        gold: price(frag),
        left: frag ? packs(frag) * frag[4] - need : 0,
      };
    });
    return { keep, steps, turns, grind, coins, gold, bookNo, mat, runs, use };
  }
  return topic(
    f ? '装备工单' : '回岛制作',
    f ? '1309' : '1411',
    f
      ? '添加要留下的新装备。真·时之可填愿意交掉的旧件，保留自用的不填。库存按本次可动用数填写。单次研磨按成功一次估石。'
      : '按配方选择份数，已有图纸勾选“已学”。每张只计一次买图钱。材料是直接消耗，中间品可点配方另算，重复库存只抵一次。',
    f ? [218, 219, 220, 221, 250] : [253, 254, 255, 256],
    {
      init: () => ({ example: f ? '套16' : '单批18', owned: heap(), bases: heap(), stone: 0 }),
      picks: () => [
        query(
          '载入套单',
          rows(f ? 221 : 255).map((r) => [
            r[0],
            r[0] + ' · ' + r[f ? 1 : 2] + ' · ' + r[f ? 2 : 3] + (f ? ' 件' : ' 张'),
          ]),
          '成套示例 · 载入会替换本工单'
        ),
        f ? qty('stone', '自备闪亮石', ctx.stone, 99999) : null,
      ],
      pool: () =>
        Object.values(workGoods()).map((g) => [
          g.id,
          g.name + ' · ' + g.id + ' · ' + g.job + ' ' + g.power + ' · ' + g.code,
        ]),
      find: () => finder(f ? '新制装备' : '要做的物品'),
      demo: () => orderDemo(ctx.example),
      focus: (i, r) => {
        if (i === 218) addGoods(r[4]);
        if (i === 253 && craftById[r[10]]) addGoods(r[10]);
        if (i === 221 || i === 255) {
          ctx.example = r[0];
        }
        if (i === 250) for (const id of r[5].split('、')) if (gearById[id]) addGoods(id);
        if (i === 219) {
          const ids = r[5].match(/R\d\d-\d{3}/g) || [];
          if (ids.length && ids.every((id) => gearById[id])) {
            const last = ids.at(-1);
            addGoods(last);
            if (ids.length > 1 && (ids.length > 2 || !gearById[last].base)) addGoods(ids[0]);
            if (gearById[last].base && r[7] !== '—') add(ctx.bases, last);
          }
        }
      },
      lines: () => {
        const g = workGoods(),
          arr = Object.entries(ctx.bag);
        if (!arr.length) return hint('可先载入一单，或从下拉框添加。填写库存后看下方合计。');
        const targets = arr.map(([id, n], j) => {
          const a = g[id],
            refRow = [ref(a.i, a.code, a.name), el('small', {}, a.id + ' · ' + a.job + ' ' + a.power)];
          return [
            refRow,
            tiny('bag.' + id, a.name + '数量', n),
            f
              ? a.base
                ? tiny('bases.' + id, '可交' + g[a.base].name, ctx.bases[id])
                : '—'
              : flag('owned', id, '已学'),
            f ? (a.grind ? '可磨' : '—') : small(fmt(a.price), a.book),
            del(j),
          ];
        });
        const parts = sumOrder().mat;
        return [
          heading('本次目标'),
          tbl('留下的成品', '成品|' + (f ? '留用件数|可交旧件|研磨' : '制作批数|图纸|首购') + '|调整', targets),
          heading('材料库存'),
          hint('输入可动用的件数，缺料与报价会一同更新。'),
          tbl(
            '可用库存',
            '名称|现有|名称|现有',
            Array.from({ length: Math.ceil(parts.length / 2) }, (_, j) =>
              parts
                .slice(j * 2, j * 2 + 2)
                .flatMap((v) => [
                  ref(f ? 220 : 254, v.name, v.name, f ? 1 : 0),
                  tiny('stock.' + v.name, v.name + '已有', ctx.stock[v.name]),
                ])
            )
          ),
        ];
      },
      paint: () => {
        const g = workGoods(),
          result = sumOrder(),
          { keep, steps, turns, grind, coins, gold, bookNo, mat, runs, use } = result;
        const need = mat.filter((x) => x.need),
          all = total(mat, (x) => x.all),
          net = total(need, (x) => x.need),
          points = total(mat, (x) => x.points),
          silk = mat.find((x) => x.name === '暗黑丝绸')?.need || 0;
        const frags = total(mat, (x) => x.gold),
          cashOnly = total(
            mat.filter((x) => !x.frag),
            (x) => x.points
          ),
          stones = Math.max(0, grind - ctx.stone);
        const exchange = need.filter((v) => v.cash || v.frag),
          ordered = Object.entries(runs)
            .filter(([, n]) => n)
            .sort(([a], [b]) => Number(!!g[a].base) - Number(!!g[b].base));
        const out = [];
        if (!f)
          out.push(
            heading('首购图纸'),
            hint(
              '还需 ' +
                bookNo +
                ' 张 · ' +
                fmt(coins) +
                ' 梦境点数、' +
                fmt(gold) +
                ' 黄金碎片。限购图纸与材料开销分开记。'
            )
          );
        if (keep) {
          out.push(
            heading('先备料，再开工'),
            tbl(
              '工序与批数',
              '工作台|配方|成品|批数|制作力',
              ordered.map(([id, n]) => [g[id].job, production(id), g[id].name, fmt(n), g[id].power])
            )
          );
          const submitted = Object.entries(use)
            .filter(([, v]) => v)
            .map(([id, n]) => g[id].name + ' ×' + fmt(n));
          if (submitted.length) out.push(hint('另交背包中的 ' + submitted.join('、') + '。已从工序里扣除。'));
          out.push(
            heading('合并用料'),
            tbl(
              '直接用料',
              '材料|合计|抵扣|还缺',
              mat
                .filter((v) => v.all)
                .map((v) => [ref(f ? 220 : 254, v.name, v.name, f ? 1 : 0), fmt(v.all), fmt(v.stock), fmt(v.need)])
            )
          );
          if (exchange.length) {
            out.push(
              heading('可换材料 · 每行选一种货币'),
              tbl(
                '两柜估算',
                '材料|缺额|点数方案|碎片方案|余料',
                exchange.map((v) => [
                  v.name,
                  fmt(v.need),
                  v.cash ? ref(245, v.cash[0], fmt(v.points) + ' 点') : '—',
                  v.frag ? ref(245, v.frag[0], fmt(v.gold) + ' 枚') : '—',
                  v.frag ? fmt(v.left) : '—',
                ])
              ),
              hint(
                '全用点数换约 ' +
                  fmt(points) +
                  ' 点。优先用碎片换约 ' +
                  fmt(frags) +
                  ' 枚' +
                  (cashOnly ? '，另加 ' + fmt(cashOnly) + ' 点' : '') +
                  '。按同名原料合包并向上取整，余料只列碎片买法。' +
                  (silk
                    ? '暗黑丝绸每件按 12 万点。若现场价为 8 万，点数合计改为 ' + fmt(points - 40000 * silk) + '。'
                    : '')
              ),
              actions(cmd('cartpoints', '在购物单追加点数买法'), cmd('cartgold', '在购物单追加碎片买法'))
            );
          }
          const extra = need.filter((v) => !v.frag && !v.cash);
          if (extra.length)
            out.push(
              hint(
                '另找 ' +
                  extra.length +
                  ' 种、' +
                  fmt(total(extra, (x) => x.need)) +
                  ' 件。这里没有给它们估价。点材料名查去处。'
              )
            );
          if (f)
            out.push(
              heading('只磨最后留下的装备'),
              hint(
                '名额 ' +
                  fmt(grind) +
                  ' 件，按每件成功一次。扣库存后要补 ' +
                  fmt(stones) +
                  ' 颗闪亮石，全换另需 ' +
                  fmt(stones * 3) +
                  ' 枚黄金碎片。盾和五件防具不计。' +
                  (stones ? '重试和已消耗的石头另加。' : '')
              ),
              stones ? actions(cmd('stonecart', '只追加闪亮石')) : null
            );
          if (!f && bookNo) out.push(actions(cmd('bookcart', '在购物单追加未学图纸')));
        }
        output(
          f
            ? [
                ['留用', keep],
                ['工序次数', steps],
                ['另交旧件', turns],
                ['新料总件', all],
                ['扣库存后', net],
              ]
            : [
                ['成品批数', keep],
                ['要买图纸', bookNo],
                ['用料种数', mat.filter((v) => v.all).length],
                ['直用件数', all],
                ['扣库存后', net],
              ],
          out
        );
      },
      action: (op) => {
        const plan = sumOrder(),
          goodsCart = [];
        if (op === 'stonecart') goodsCart.push(['梦货025', Math.max(plan.grind - ctx.stone, 0)]);
        if (op === 'bookcart')
          for (const [id, q] of Object.entries(ctx.bag))
            if (q && !ctx.owned[id]) goodsCart.push([craftById[id].code, 1]);
        if (op === 'cartgold' || op === 'cartpoints')
          for (const part of plan.mat) {
            const sale = op === 'cartgold' ? part.frag || part.cash : part.cash || part.frag;
            if (sale && part.need) goodsCart.push([sale[0], Math.ceil(part.need / +sale[4])]);
          }
        if (goodsCart.length) cart({ goods: goodsCart });
      },
    }
  );
}

export { forge as craft };
