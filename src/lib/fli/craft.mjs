import { workshop, packRows, bill } from './craft-model.mjs';
import { layouts, layout } from './plans.mjs';
import { toTool, normalize } from './shared.mjs';
import {
  el,
  block,
  p,
  btn,
  select,
  options,
  integerField,
  num,
  check,
  strong,
  tables,
  grid,
  field,
  facts,
  chapterLink,
  tableLink,
  link,
  total,
  stats,
  saveTsv,
} from './ui.mjs';
const tag = (r) => [r[0], r[1], r[2], r[3] === '—' ? '' : r[3]].filter(Boolean).join(' · ');
const cost = (n, c = '金币') => total(n) + ' ' + c;

export async function craft(params) {
  const db = await tables(44, 50, 56, 67, 322, 324, 325);
  const book = workshop(db),
    packs = db[67];
  const index = db[50].map((r) => [r, normalize([...r.slice(0, 5), r[12], r[13]].join(' '))]);
  return (root) => {
    const inventory = new Map(),
      choices = new Map(),
      supply = new Map(),
      yields = new Map();
    const src = params.get('plan'),
      id = params.get('recipe'),
      bag = params.get('pack');
    const initial = layouts.includes(src) ? 'plan' : packs.some((x) => x[0] === bag) ? 'pack' : 'single';
    const mode = select(
      'order-mode',
      [
        ['single', '单件配方'],
        ['plan', '建设图 · 本期增量'],
        ['pack', '整套清单 · 原书全量'],
      ],
      initial
    );
    const plan = select(
      'order-plan',
      db[322].map((r) => [r[0], r[0] + '　' + r[1]]),
      src
    );
    const method = select(
      'order-method',
      [
        ['make', '台椅自制'],
        ['buy', '台椅买入'],
      ],
      params.get('method')
    );
    const pack = select(
      'order-pack',
      packs.map((r) => [r[0], r[0] + '　' + r[3]]),
      bag
    );
    const input = el('input', { type: 'search', id: 'recipe-find', placeholder: '如 R09-001、木匠、南国椅子' });
    const recipe = select('order-recipe', []),
      quantity = integerField('recipe-amount', 1, 1, 999);
    const bar = block('folio-tools'),
      description = block('craft-description'),
      lines = block('craft-products'),
      summary = block('craft-summary');
    const needs = block('craft-needs'),
      purchases = block('craft-purchases'),
      cart = block('craft-cart');
    const download = btn('另存本次清单', () => exportOrder());
    const clear = btn('清空库存', () => {
      inventory.clear();
      update();
    });
    const notice = el('p', { role: 'status' }),
      searchResult = el('span', { role: 'status' });
    let orders = [],
      fixed = 0,
      name = '',
      planResult;
    root.replaceChildren(
      bar,
      description,
      lines,
      summary,
      notice,
      cart,
      needs,
      purchases,
      block(
        'folio-actions',
        chapterLink('08.09', '木工入门'),
        link(toTool('island'), '查看六图'),
        tableLink('C50', '六职全部配方'),
        tableLink('C44', '单机门店与补货')
      )
    );
    function filter(pref) {
      const words = normalize(input.value).split(/\s+/);
      const matches = index.filter(([, text]) => words.every((w) => text.includes(w)));
      recipe.replaceChildren(
        ...options(
          matches.map(([r]) => [r[0], tag(r)]),
          pref
        )
      );
      recipe.disabled = !matches.length;
      searchResult.textContent = total(matches.length) + ' 条';
    }
    function choose() {
      const selects = [field('备料方式', mode)];
      if (mode.value === 'single')
        selects.push(field('查找配方', input), field('配方', recipe), field('所需件数', quantity));
      if (mode.value === 'plan') selects.push(field('施工图', plan), field('初始方案', method));
      if (mode.value === 'pack') selects.push(field('整套清单', pack));
      bar.replaceChildren(...selects);
      load();
    }
    function load() {
      orders = [];
      fixed = 0;
      choices.clear();
      supply.clear();
      yields.clear();
      lines.replaceChildren();
      description.replaceChildren();
      if (mode.value === 'single') {
        const r = book.recipe.get(recipe.value);
        description.append(searchResult);
        if (r) {
          name = tag(r);
          description.append(
            block(
              'folio-panel',
              el('h2', {}, name),
              facts([
                ['取得', r[8]],
                ['制作力', r[6]],
                ['一批用料', r[9]],
                ['口径', r[10] + (r[11] !== '—' ? ' · ' + r[11] : '')],
              ]),
              tableLink('C50', '查阅原始配方与出处', r[0], 0)
            )
          );
          if (book.mats.has(r[0])) orders.push({ id: r[0] });
        }
        quantity.disabled = !orders.length;
      } else {
        let items;
        if (mode.value === 'plan') {
          const state = layout(db, plan.value);
          fixed = state.fixed;
          name = state.row[1] + ' · 本期';
          items = state.orders.map((x) => {
            if (x.bench && method.value === 'buy') choices.set(x.row[5], '');
            return x.rid;
          });
          description.append(
            p(strong(name), '　设施与扩建 ', cost(fixed), '。首户另记，赠品、沿用件与加展不计入本单。'),
            link(toTool('island', { plan: plan.value, method: method.value }), '回看布局、距离与增建量')
          );
        } else {
          const set = packs.find((r) => r[0] === pack.value);
          name = set[3];
          items = packRows(set);
          description.append(p(strong(name), '　', set[17]), tableLink('C67', '原书整单用量', set[0], 0));
        }
        const products = block('craft-list');
        for (const [i, rid] of items.entries()) {
          const item = check('craft-product-' + i, book.recipe.get(rid)[2] + ' · ' + rid, true, update);
          orders.push({ id: rid, item: item.querySelector('input') });
          products.append(item);
        }
        lines.append(
          el('details', { open: true }, el('summary', {}, '勾选本次需要的成品 · ' + items.length + ' 件'), products)
        );
      }
      update();
    }

    function edit(node, map, key, limits) {
      node.onchange = () => {
        map.set(key, limits ? num(node.value, ...limits) : node.value);
        update();
        document.getElementById(node.id)?.focus({ preventScroll: true });
      };
      return node;
    }
    function orderRow(x, i) {
      const current = x.root ? [x.root] : book.sources.get(x.name) || [];
      const stock = integerField('stock-' + i, x.stock);
      const controls = block('folio-actions', field('已有 ' + x.name, edit(stock, inventory, x.key, [0, 99999])));
      if (current.length) {
        const how = select(
          'craft-how-' + i,
          [...current.map((key) => [key, '自制 · ' + key]), ['', '购买或自取']],
          x.rid
        );
        controls.append(field('取得方式', edit(how, choices, x.key)));
      }
      if (x.rid)
        controls.append(
          field('每批产出', edit(integerField('craft-yield-' + i, x.each, 1, 999), yields, x.key, [1, 999]))
        );
      const title = el('h3', {}, x.name, '　× ', total(x.need));
      const info = x.rid
        ? tableLink('C50', book.recipe.get(x.rid)[1] + ' ' + x.rid, x.rid, 0)
        : tableLink('C44', '单机货源', x.name, 3);
      const action = x.net ? (x.rid ? '做 ' + total(x.batches) + ' 批' : '外备 ' + total(x.net) + ' 件') : '已备齐';
      return block(
        'craft-line',
        block('folio-line', title, info),
        controls,
        p(
          '抵扣 ' + total(x.taken) + '　缺 ' + total(x.net) + '　',
          strong(action),
          x.extra ? '，多出 ' + total(x.extra) + ' 件' : ''
        ),
        x.rid && x.net ? p('每批　', book.recipe.get(x.rid)[9]) : null
      );
    }
    function buyRow(x, i) {
      const opts = [
        ...x.opts.map((o) => [o.id, o.code + ' · ' + o.store + ' · ' + cost(o.price, o.currency)]),
        ['', '自行取得或暂无报价'],
      ];
      const store = select('craft-from-' + i, opts, x.chosen?.id || '');
      const chosen = x.chosen;
      return block(
        'craft-line',
        el('h3', {}, x.name + ' × ' + total(x.net)),
        field('购买地点', edit(store, supply, x.key)),
        chosen
          ? p(
              strong(cost(x.pay, chosen.currency)),
              '　',
              chosen.gate,
              chosen.stock === '—' ? '' : '，资料库存 ' + chosen.stock,
              '　',
              tableLink('C44', '查门店', chosen.id, 0)
            )
          : p('未计价，另行备齐。　', tableLink('C53', '查找材料来源', x.name, 0))
      );
    }
    function update() {
      const count = new Map();
      for (const { id, item } of orders)
        if (!item || item.checked) count.set(id, (count.get(id) || 0) + (item ? 1 : num(quantity.value, 1, 999)));
      planResult = bill(book, count, { inventory, choices, supply, yields });
      const { cash, result, make, purchases: buy, raw, loops } = planResult;
      needs.replaceChildren();
      purchases.replaceChildren();
      summary.replaceChildren();
      cart.replaceChildren();
      if (!orders.length) {
        notice.textContent = recipe.value ? '此条只供查阅，请核对取得条件与原件。' : '没有匹配的配方。';
        return;
      }
      const costs = new Map(cash);
      costs.set('金币', (cash.get('金币') || 0) + fixed);
      summary.replaceChildren(
        stats(
          [...costs]
            .map(([unit, n]) => [unit + '参考', total(n)])
            .concat([
              ['制作批次', total(make.reduce((s, x) => s + x.batches, 0))],
              ['另备未计价', raw.length + ' 种'],
            ])
        )
      );
      notice.textContent =
        (fixed ? '含设施与扩建 ' + cost(fixed) + '。' : '') +
        (raw.length ? '另备　' + raw.map((x) => x.name + ' × ' + total(x.net)).join('、') + '。' : '') +
        (loops.size ? '循环配方已改为外备。' : '') +
        '每批默认一件，可按游戏预览修改。';
      cart.append(
        block('folio-actions', download, clear),
        p('库存只在当前页面保留。切换清单会沿用已有数量，每次按所选方案独立试算。')
      );
      needs.append(el('h2', {}, '成品与逐层用料'), block('craft-columns', result.map(orderRow)));
      if (!count.size) needs.append(p('本次未勾选成品。'));
      if (buy.length)
        purchases.append(
          el('h2', {}, '购买与自取'),
          p('参考价优先选金币门店，按所需总量估算。库存、开张进度与补货条件另查门店。'),
          block('craft-columns', buy.map(buyRow))
        );
      if (make.length)
        purchases.append(
          grid(
            '从原料开始，按顺序制作',
            ['顺序', '制品', '配方', '批次', '每批产出', '多出'],
            make.map((x, i) => [i + 1, x.name, tableLink('C50', x.rid, x.rid, 0), x.batches, x.each, x.extra])
          )
        );
    }
    function exportOrder() {
      saveTsv('幻想生活-' + name, [
        ['清单', name],
        ['设施与扩建（金币）', fixed],
        ['物件', '配方或门店', '所需', '已有', '抵扣', '缺少', '批次', '每批', '币种', '支出'],
        ...planResult.result.map((x) => [
          x.name,
          x.rid || x.chosen?.id || '另备',
          x.need,
          x.stock,
          x.taken,
          x.net,
          x.rid ? x.batches : '',
          x.rid ? x.each : '',
          x.chosen?.currency || '',
          x.pay ?? '',
        ]),
        ['制作顺序', ...planResult.make.map((x) => x.rid + ' ×' + x.batches)],
      ]);
    }
    mode.onchange = choose;
    plan.onchange = method.onchange = pack.onchange = recipe.onchange = load;
    input.oninput = () => {
      filter(recipe.value);
      load();
    };
    quantity.onchange = () => {
      quantity.value = num(quantity.value, 1, 999);
      update();
    };
    filter(book.recipe.has(id) ? id : 'R09-001');
    choose();
  };
}
