function materials(rows, by) {
  /* 同名宝物和普通物由不同键表示。折算与投炉用的是不同单位。 */
  const samples = [];
  for (const r of rows(237))
    samples.push({
      id: r[0],
      name: r[1],
      group: '噩梦素材',
      rate: +r[2],
      charge: +r[3],
      pref: r[4],
      i: 237,
      code: r[0],
    });
  for (const r of rows(244).slice(0, 24))
    samples.push({
      id: r[0],
      name: r[2],
      group: r[1] === '素材' ? '普通物' : r[1],
      rate: +r[3],
      charge: +r[4] || 0,
      pref: '—',
      i: 244,
      code: r[0],
    });
  for (const r of rows(141)) {
    samples.push({
      id: r[0],
      name: r[1],
      group: '宝物',
      rate: +r[5],
      charge: +r[7] || 0,
      pref: r[8],
      i: 141,
      code: r[0],
    });
    if (Number.isFinite(+r[6]) && !samples.some((v) => v.name === r[1] && v.group !== '宝物'))
      samples.push({ id: '普' + r[0].slice(1), name: r[1], group: '普通物', rate: +r[6], i: 141, code: r[0] });
  }
  const sampleId = by(samples, (r) => r.id);
  return { sampleId, samples };
}
export function fuel({
  ctx,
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
  ref,
  go,
  cmd,
  pick,
  qty,
  tiny,
  tbl,
  actions,
  output,
  finder,
  fillFinder,
  addGoods,
  lineDraw,
}) {
  const { sampleId, samples } = materials(rows, by);
  const getMat = (t) => t.split('、').map((x) => x.split('×'));
  function energy(v) {
    return (ctx.fever === '1' ? 2 : 1) * (v.pref === find(239, ctx.bot)[1] ? 2 : 1) * v.charge;
  }
  function benefit(list, limit) {
    /* 有界背包。满槽先减损失，再少投件数，最后减少溢出。不可满时优先充得最多。 */
    const dp = Array(limit + 1);
    dp[0] = { val: 0, lost: 0, n: 0 };
    for (const v of list) {
      let count = Math.min(+ctx.bag[v.id], Math.ceil(limit / energy(v))),
        step = 1;
      while (count > 0) {
        const q = Math.min(step, count);
        count -= q;
        step *= 2;
        for (let x = limit - 1; x >= 0; x--) {
          const base = dp[x];
          if (!base) continue;
          const val = base.val + energy(v) * q,
            y = Math.min(limit, val),
            old = dp[y],
            lost = base.lost + q * v.rate,
            n = base.n + q;
          if (!old || old.lost > lost || (old.lost === lost && (old.n > n || (old.n === n && old.val > val))))
            dp[y] = { val, lost, n, prev: base, id: v.id, q };
        }
      }
    }
    const best = dp.filter(Boolean).at(-1),
      take = heap();
    for (let p = best; p.prev; p = p.prev) add(take, p.id, p.q);
    return { ...best, take };
  }
  const fuel = samples.filter((v) => v.charge > 0 && Number.isFinite(v.rate));
  return topic(
    '投料试算',
    '1405',
    '只填愿意交出的库存。切换机器或狂热，读下方建议。优先填满一槽，先省结算点数，再少投件数，材料不足时尽量补高。保命和终点工具先留在身上。',
    [237, 239, 244, 141],
    {
      init: () => ({ bot: rows(239)[0][0], fever: '0', charge: 0 }),
      picks: () => [
        pick(
          'bot',
          '机器人',
          rows(239).map((r) => [r[0], r[1] + ' · ' + r[2]]),
          true
        ),
        pick('fever', '状态', [
          ['0', '普通'],
          ['1', '狂热'],
        ]),
        qty('charge', '槽内已有', ctx.charge, 1000),
        cmd('demo', '本机示例'),
      ],
      pool: () => fuel.map((v) => [v.id, v.group + ' · ' + v.name + ' · ' + energy(v) + ' 充能']),
      find: () => finder('其他可用材料、单手剑或宝物'),
      focus: (i, r) => {
        if (i === 239) ctx.bot = r[0];
        if (i === 237) addGoods(r[0]);
      },
      demo: () => {
        ctx.charge = 0;
        ctx.fever = '0';
        ctx.bag = heap();
        for (const [name, n] of getMat(find(239, ctx.bot)[8])) ctx.bag[find(237, name, 1)[0]] = +n;
      },
      change: (k) => {
        if (k === 'bot') {
          document.getElementById('wkcharge').value = 0;
          ctx.charge = 0;
        }
        fillFinder();
        lineDraw();
      },
      lines: () => {
        const extra = Object.keys(ctx.bag).filter((x) => sampleId[x].i !== 237);
        const vs = rows(237)
          .map((r) => sampleId[r[0]])
          .concat(extra.map((k) => sampleId[k]));
        return tbl(
          '可以拿来投的物品',
          '物品|愿投件数|每件充能|少折算|加成参考',
          vs.map((v) => [
            ref(v.i, v.code, v.name),
            tiny('bag.' + v.id, v.name + '允许投料件数', ctx.bag[v.id], 9999),
            fmt(energy(v)),
            fmt(v.rate),
            v.pref === find(239, ctx.bot)[1] ? '对口 ×2' : v.group,
          ])
        );
      },
      paint: () => {
        const bot = find(239, ctx.bot),
          want = Math.max(0, +bot[2] - ctx.charge),
          items = Object.keys(ctx.bag)
            .filter((id) => ctx.bag[id] > 0)
            .map((id) => sampleId[id]);
        const best = benefit(items, want);
        const sum = total(items, (v) => ctx.bag[v.id] * energy(v)),
          missing = Math.max(want - best.val, 0);
        output(
          [
            ['满槽还需', want],
            ['愿投库存充能', sum],
            ['建议投料', best.n + ' 件'],
            ['合计充能', best.val],
            ['少结算', best.lost + ' 点'],
          ],
          missing
            ? hint('库存还差 ' + fmt(missing) + ' 点充能。可以先备齐再投。', true)
            : hint(
                want
                  ? '这组可以填满，超过所需 ' + fmt(best.val - want) + ' 点。'
                  : '已到达或超过满槽。暂时不用再投。'
              ),
          tbl(
            '建议投料',
            '物品|投几件|充能|少结算|余量',
            Object.entries(best.take).map(([id, n]) => {
              const v = sampleId[id];
              return [ref(v.i, v.code, v.name), fmt(n), fmt(n * energy(v)), fmt(v.rate * n), fmt(ctx.bag[id] - n)];
            })
          ),
          heading(bot[1] + ' · ' + (ctx.fever === '1' ? '狂热' : '普通')),
          hint(
            '间隔 ' +
              bot[ctx.fever === '1' ? 6 : 5] +
              '。' +
              bot[7] +
              '。' +
              bot[3] +
              (bot[2] === '1000' ? '。草、花和其他可能加成先用一份看读数。' : '优先。')
          ),
          hint('这里按资料值拟单，实投仍要看槽。梦醒折算只记最后留下的物品。'),
          actions(go('settle', '转到梦醒结算'))
        );
      },
    }
  );
}
export function settle({
  ctx,
  topic,
  rows,
  find,
  heap,
  by,
  total,
  fmt,
  heading,
  hint,
  small,
  ref,
  cmd,
  pick,
  qty,
  tiny,
  del,
  tbl,
  actions,
  output,
  finder,
  fillFinder,
  addGoods,
  query,
  cart,
}) {
  const { sampleId, samples } = materials(rows, by);
  const bands = rows(247).filter((r) => r[1] === '累计'),
    highs = rows(247).filter((r) => r[1] === '单次最高');
  return topic(
    '梦醒结算与折算',
    '1407',
    '先按实际所在栏添加物品。宝物独立记，通例与单件只记其一。未定价的条目先留空。已看到实际结算时可在“实结”填入，累计、最高与购买力改按它算。',
    [244, 141, 247, 245],
    {
      init: () => ({ category: '*', past: 0, high: 0, frag: 0, actual: '', example: 'slip' }),
      top: () => [
        qty('past', '出发前累计'),
        qty('high', '原单次最高'),
        qty('frag', '当局黄金碎片', ctx.frag, 99999),
        qty('actual', '实结 · 可空', ctx.actual, 999999999, 0, '按小票'),
      ],
      picks: () => [
        query(
          '载入示例',
          [
            ['slip', '宝物财宝袋 · 31,200'],
            ['cash', '普通财宝袋 · 36,200'],
            ['level', '186 万到 207 万'],
          ],
          '示例 · 替换当前小票'
        ),
        pick('category', '折算类别', [
          ['*', '全部'],
          ...[...new Set(samples.map((v) => v.group))].map((x) => [x, x]),
        ]),
      ],
      pool: () =>
        samples
          .filter((v) => ctx.category === '*' || v.group === ctx.category)
          .map((v) => [
            v.id,
            v.group +
              ' · ' +
              v.name +
              ' · ' +
              (Number.isFinite(v.rate) ? fmt(v.rate) + ' 点' : '待核') +
              ' · ' +
              v.id,
          ]),
      find: () => finder('背包里的物品'),
      focus: (i, r) => {
        if (i === 141) addGoods(r[0]);
        if (i === 244) addGoods(+r[0].slice(1) < 25 ? r[0] : find(141, r[2], 1)[0]);
      },
      change: () => fillFinder(),
      demo: () => {
        ctx.bag = heap();
        ctx.price = heap();
        ctx.category = '*';
        ctx.past = 0;
        ctx.high = 0;
        ctx.frag = 0;
        ctx.actual = '';
        if (ctx.example === 'level') {
          ctx.past = 1860000;
          ctx.high = 260000;
          ctx.actual = 210000;
          ctx.frag = 3;
        } else {
          for (const [id, n] of [
            ['宝120', 1],
            [ctx.example === 'cash' ? '折16' : '宝017', 1],
            ['折06', 1],
            ['折12', 2],
            ['P33-0529', 20],
          ])
            addGoodsSet(id, n);
        }
        function addGoodsSet(id, n) {
          ctx.bag[id] = n;
        }
      },
      lines: () =>
        tbl(
          '待折算背包',
          '物品|类别|件数|单值参考|现场单值|操作',
          Object.entries(ctx.bag).map(([id, n], j) => {
            const v = sampleId[id];
            return [
              ref(v.i, v.code, v.name),
              v.group,
              tiny('bag.' + id, v.group + v.name + '件数', n),
              Number.isFinite(v.rate) ? fmt(v.rate) : '待核',
              tiny('price.' + id, v.group + v.name + '单值', ctx.price[id], 9999999, '可空'),
              del(j),
            ];
          })
        ),
      paint: () => {
        const items = Object.entries(ctx.bag)
          .filter(([, n]) => n > 0)
          .map(([id, n]) => ({
            v: sampleId[id],
            n: +n,
            x: ctx.price[id] !== '' && ctx.price[id] != null ? +ctx.price[id] : sampleId[id].rate,
          }));
        const known = items.filter((p) => Number.isFinite(p.x)),
          unknown = items.filter((p) => !Number.isFinite(p.x)),
          sum = total(known, (p) => p.n * p.x),
          actual = ctx.actual !== '',
          score = actual ? +ctx.actual : sum;
        const now = +ctx.past + score,
          top = Math.max(+ctx.high, score),
          next = bands.find((r) => +r[3] > now),
          gift = highs.filter((r) => +r[3] <= top).at(-1);
        ctx.purchase = score;
        output(
          [
            ['小票已知', sum],
            ['本局计入', score],
            ['更新累计', now],
            ['单局最高', top],
            ['本局碎片', +ctx.frag],
          ],
          unknown.length
            ? hint(
                '尚缺 ' +
                  unknown.length +
                  ' 项单值。' +
                  unknown.map((p) => p.v.name).join('、') +
                  ' 未计入小票。' +
                  (actual ? '已填实际结算。' : '这里只能作已知小计。'),
                true
              )
            : '',
          actual ? hint('实结与小票已知差额 ' + fmt(score - sum) + '。复核刚投过的物品和同名宝物。') : '',
          ctx.high > +ctx.past ? hint('原单次最高超过原累计。请核对这两栏。', true) : '',
          heading('床边进度'),
          hint(
            (next
              ? '按较早门槛，离 ' + next[2] + ' 还有 ' + fmt(next[3] - now) + ' 点。'
              : '累计已到店级 5 参考线。') +
              '店级 1 有 30 万、50 万两种记录。' +
              (gift ? '单次最高达 ' + gift[2] + '，检查赠品。' : '单次最高未到铜档。')
          ),
          tbl(
            '店级门槛',
            '累计档|参考值|还差|到达后',
            bands.map((r) => [ref(247, r[0], r[2]), fmt(+r[3]), fmt(Math.max(r[3] - now, 0)), r[8]])
          ),
          actions(cmd('budget', '把本局点数和碎片带到购物单', true)),
          hint('只替换购物单的两种余额，清单里的货物不变。店级看累计，购物只用当局余额。'),
          tbl(
            '小票逐件',
            '来源|件数|单价|小计',
            items.map(({ v, n, x }) => [
              small(v.name, v.group),
              fmt(n),
              Number.isFinite(x) ? fmt(x) : '待核',
              Number.isFinite(x) ? fmt(x * n) : '未计',
            ])
          )
        );
      },
      action: (op) => {
        if (op === 'budget') cart({ coins: ctx.purchase, gold: ctx.frag });
      },
    }
  );
}
