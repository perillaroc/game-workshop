import {
  el,
  block,
  btn,
  select,
  options,
  field,
  check,
  grid,
  stats,
  link,
  saveTsv,
  chapterLink,
  tableLink,
  tables,
  total as fmt,
  num,
  retry,
  integerField,
} from './ui.mjs';
import { normalize, tableCode, tableUrl, toTool } from './shared.mjs';

const rites = () => import('./expedition-rites.mjs');
const forge = () => import('./expedition-forge.mjs');
const dream = () => import('./expedition-dream.mjs');
const shop = () => import('./expedition-shop.mjs');

// Each worksheet declares its own inputs. Read only the tables used for the
// active calculation. Related reference pages stay ordinary links.
export const desks = {
  age: ['祭坛熟成', '13.04', rites, [201, 207, 208, 209]],
  tablet: ['石板与暗之炎', '13.07', rites, [212, 213, 214, 215]],
  forge: ['装备工单', '13.09', forge, [218, 219, 220, 221, 245, 250]],
  fuel: ['投料试算', '14.05', dream, [237, 239, 244, 141]],
  settle: ['梦醒结算与折算', '14.07', dream, [237, 244, 141, 247]],
  shop: ['两柜购物', '14.07', shop, [245, 256]],
  luck: ['黄金碎片掉落', '14.08', shop, [243, 248]],
  supply: ['幻界试炼行囊', '14.09', shop, [249, 250]],
  craft: ['回岛制作', '14.11', forge, [245, 253, 254, 255, 256]],
};

function backup(view, title, summary) {
  const log = [[title, 'Ver. 2.2.0'], [summary]];
  for (const node of view.querySelectorAll('.folio-field')) {
    const input = node.querySelector('input,select');
    if (!input || ['wkgearfilter', 'wkfilter', 'wkchoice', 'wkexample'].includes(input.id)) continue;
    log.push([node.querySelector('label').textContent, input.selectedOptions?.[0]?.textContent ?? input.value]);
  }
  const text = (element) => {
    const copy = element.cloneNode(true);
    for (const input of copy.querySelectorAll('input')) {
      const real = document.getElementById(input.id);
      input.replaceWith(real.type === 'checkbox' ? (real.checked ? '是' : '否') : real.value || '—');
    }
    for (const label of copy.querySelectorAll('.cut,.sr-only')) label.remove();
    for (const s of copy.querySelectorAll('small')) s.before(' ');
    return copy.textContent.trim();
  };
  for (const el of view.querySelectorAll('.folio-stats>div,h3,caption,tr,.exp-result p')) {
    if (el.matches('tr,.folio-stats>div')) log.push([...el.children].map(text));
    else log.push([text(el)]);
  }
  saveTsv('幻想生活-' + title, log);
}

export async function expedition(params) {
  return (root) => {
    const menu = select(
      'desk-name',
      Object.entries(desks).map(([id, [n]]) => [id, n]),
      params.get('tool')
    );
    const view = block('expedition-sheet'),
      cache = new Map();
    const clear = btn('重置当前试算', () => {
      cache.delete(menu.value);
      open(menu.value);
    });
    const download = btn('另存试算清单', () =>
      backup(view, desks[menu.value][0], view.querySelector('.exp-summary').textContent)
    );
    root.replaceChildren(
      block('folio-tools', field('试算项目', menu), block('folio-actions', clear, download)),
      view
    );
    let version = 0;
    async function open(key, origin = '', transfer = null) {
      const rev = ++version;
      const [title, chapter, get, ids] = desks[key];
      menu.value = key;
      clear.disabled = download.disabled = true;
      view.replaceChildren(
        el('p', { role: 'status' }, '正在读取 ' + title + '…'),
        chapterLink(chapter, '阅读 ' + chapter + ' 正文')
      );
      try {
        const [db, mod] = await Promise.all([tables(...ids), get()]);
        if (rev !== version) return;
        const ctx = cache.get(key) || {
          bag: Object.create(null),
          stock: Object.create(null),
          price: Object.create(null),
        };
        const { job, show } = worksheet(view, key, ctx, db, mod[key], open);
        if (!cache.has(key)) Object.assign(ctx, job.init?.());
        cache.set(key, ctx);
        if (origin && /^\d+\.\d+$/.test(origin)) {
          const [i, j] = origin.split('.').map(Number);
          if (db[i]?.[j]) job.focus?.(i, db[i][j], j);
        }
        if (transfer) job.receive?.(transfer);
        show();
        clear.disabled = download.disabled = false;
      } catch (error) {
        if (rev !== version) return;
        console.error(error);
        retry(view, () => open(key, origin, transfer), '无法载入本项资料，可重试或选择其他试算。');
        view.append(chapterLink(chapter, '阅读 ' + chapter + ' 正文'));
      }
    }
    menu.onchange = () => open(menu.value);
    open(menu.value, params.get('entry'));
  };
}

function worksheet(view, key, ctx, db, create, open) {
  const [, chapter] = desks[key];
  const rows = (i) => db[i],
    find = (i, id, col = 0) => rows(i).find((r) => r[col] === id);
  const index = (i, id, col = 0) => rows(i).findIndex((r) => r[col] === id);
  const nn = (v, m = 99999) => num(v, 0, m);
  const add = (o, k, n = 1) => (o[k] = (o[k] || 0) + n);
  const heap = () => Object.create(null);
  const by = (arr, fn) => arr.reduce((m, x) => ((m[fn(x)] = x), m), heap());
  const total = (a, fn = (x) => x) => a.reduce((v, x) => v + fn(x), 0);
  const percent = (x) => (Number.isFinite(x) ? (x > 99.99 && x < 100 ? '＞99.99%' : x.toFixed(2) + '%') : '—');
  const topic = (title, href, desc, related, job) => ({ ...job, title, href, desc, related });
  const heading = (s) => el('h3', {}, s);
  const hint = (s, alert = false) => el('p', { class: alert ? 'exp-warning' : 'exp-tip' }, s);
  const small = (v, d) => [v, el('small', {}, d)];
  const ref = (i, id, title, col = 0) => {
    const row = index(i, id, col);
    return row < 0 ? title : link(tableUrl(tableCode(i), id, col, undefined, row), title);
  };
  const production = (id) => link(toTool('craft', { recipe: id }), id);
  const go = (k, t, origin = '', transfer = null) =>
    btn(t, () => {
      open(k, origin, transfer);
      document.getElementById('desk-name').focus();
    });
  const cart = (transfer) => {
    open('shop', '', transfer);
    document.getElementById('desk-name').focus();
  };
  const cmd = (k, t, big = false) =>
    btn(
      t,
      () => {
        if (k === 'demo') {
          job.demo();
          show();
        } else job.action?.(k);
      },
      { class: big ? 'solid' : undefined }
    );
  const pick = (k, title, list, big = false, v = ctx[k]) => {
    const s = select('wk' + k, list, v);
    s.onchange = () => {
      ctx[k] = s.value;
      if (k !== 'example') {
        if (job.change) job.change(k);
        else job.paint();
      }
    };
    const control = field(title, s);
    if (big) control.classList.add('exp-wide');
    return control;
  };
  const number = (k, v, max = 9999, min = 0, placeholder = '0') => {
    const input = integerField('wk' + k, v ?? '', min, max);
    input.placeholder = placeholder;
    input.oninput = () => {
      const val = input.value === '' && min === 0 ? '' : num(input.value, min, max);
      if (input.value !== '' && +input.value !== val) input.value = val;
      const [prop, ...rest] = k.split('.');
      if (!rest.length) ctx[prop] = val;
      else ctx[prop][rest.join('.')] = val;
      job.paint();
    };
    input.onchange = () => {
      if (input.value === '' && min > 0) input.value = min;
    };
    return input;
  };
  const qty = (k, title, v = ctx[k], max = 999999999, min = 0, placeholder = '0') =>
    field(title, number(k, v, max, min, placeholder));
  const tiny = (k, title, v, max = 9999, ph = '0') => {
    const input = number(k, v, max, 0, ph);
    return [el('label', { for: input.id, class: 'sr-only' }, title), input];
  };
  const flag = (name, id, label) =>
    check('wk' + name + id, label, !!ctx[name][id], (e) => {
      ctx[name][id] = e.target.checked ? 1 : 0;
      job.paint();
    });
  const del = (j) =>
    btn(
      '移除',
      () => {
        delete ctx.bag[Object.keys(ctx.bag)[j]];
        lineDraw();
        (lines.querySelector('button.cut') || view.querySelector('#wkchoice'))?.focus({ preventScroll: true });
      },
      { class: 'cut', 'aria-label': '移除第 ' + (j + 1) + ' 行' }
    );
  const tbl = (title, head, body) => (!body.length ? null : grid(title, head.split('|'), body));
  const actions = (...elements) => block('folio-actions', elements);
  const controls = block('exp-controls'),
    search = block('exp-search'),
    lines = block('exp-lines'),
    result = block('exp-result');
  const meter = el('div', { 'aria-live': 'polite', 'aria-atomic': 'true' });
  const output = (pairs, ...body) => {
    meter.replaceChildren(stats(pairs.map(([key, v]) => [key, typeof v === 'number' ? fmt(v) : v])));
    result.replaceChildren(...body.flat(Infinity).filter(Boolean));
  };
  const words = (s) => normalize(s).split(/\s+/);
  function filter(kind, label, pool, add) {
    const input = el('input', {
      id: 'wk' + kind,
      type: 'search',
      autocomplete: 'off',
      placeholder: '输入名称或编号',
    });
    const match = select(kind === 'filter' ? 'wkchoice' : 'wkgear', []);
    function draw() {
      const terms = words(input.value);
      const choices = pool().filter(([id, title]) => terms.every((w) => normalize(id + ' ' + title).includes(w)));
      match.replaceChildren(
        ...options(choices.length ? choices : [['', '没有匹配项']], add ? match.value : ctx.gear)
      );
      match.disabled = !choices.length;
      if (add) button.disabled = !choices.length;
      else {
        ctx.gear = match.value;
        job.paint();
      }
    }
    const button = btn(
      '加入',
      () => {
        if (!match.value) return;
        if (job.add) job.add(match.value);
        else addGoods(match.value);
        lineDraw();
      },
      { class: 'solid' }
    );
    if (!add)
      match.onchange = () => {
        ctx.gear = match.value;
        job.paint();
      };
    input.oninput = draw;
    input.onkeydown = (e) => {
      if (add && e.key === 'Enter' && !e.isComposing && match.options.length === 1) {
        e.preventDefault();
        button.click();
      }
    };
    const bar = block(
      'folio-tools',
      field(add ? '筛选' : '筛选装备', input),
      field(label, match),
      add ? button : null
    );
    draw();
    return { bar, draw };
  }
  let fill = () => {};
  function finder(title) {
    const tool = filter('filter', title, job.pool, true);
    fill = tool.draw;
    search.replaceChildren(tool.bar);
  }
  const fillFinder = () => fill();
  const addGoods = (id, max = 9999) => {
    if (id) ctx.bag[id] = Math.min((+ctx.bag[id] || 0) + 1, max);
  };
  const query = (label, sets, name = '示例或套单') => [
    pick('example', name, sets, true, ctx.example ?? sets[0][0]),
    cmd('demo', label),
  ];
  function show() {
    const summary = el('p', { class: 'exp-summary' }, job.desc);
    const related = block(
      'folio-footer',
      chapterLink(chapter, '回读 ' + chapter),
      job.related.map((n) => tableLink(tableCode(n), tableCode(n) + ' 详表'))
    );
    view.replaceChildren(summary, controls, search, meter, lines, result, related);
    const top = job.top?.(),
      picks = job.picks?.();
    controls.replaceChildren(
      ...[
        job.gear ? filter('gearfilter', '放入的装备', job.gear, false).bar : null,
        top ? block('folio-tools', top) : null,
        picks ? block('folio-tools', picks) : null,
      ].filter(Boolean)
    );
    if (job.find) job.find();
    lineDraw();
  }
  function lineDraw() {
    lines.replaceChildren(...[job.lines?.()].flat(Infinity).filter(Boolean));
    job.paint();
  }
  const job = create({
    ctx,
    key,
    topic,
    rows,
    find,
    index,
    nn,
    add,
    heap,
    by,
    total,
    fmt,
    percent,
    heading,
    hint,
    small,
    ref,
    production,
    go,
    cmd,
    pick,
    qty,
    tiny,
    flag,
    del,
    tbl,
    actions,
    output,
    finder,
    fillFinder,
    addGoods,
    query,
    draw: show,
    lineDraw,
    cart,
  });
  return { job, show };
}
