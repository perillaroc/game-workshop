import { itemRanges, inRange } from './scopes.mjs';
import { toTool } from './shared.mjs';
import catalog from '../../data/fli/tables.json';
import {
  data,
  btn,
  block,
  content,
  el,
  field,
  grid,
  p,
  link,
  check,
  strong,
  select,
  facts,
  total,
  num,
  saveTsv,
  retry,
  integerField,
} from './ui.mjs';
import { home, tableUrl, tableCode, selection, isSpoiler, normalize, rowText } from './shared.mjs';

const lookup = new Map(catalog.tables.map((t) => [t.code, t]));
let ledgerTitles = new Map();
const size = 25;
const collator = new Intl.Collator('zh-CN', { numeric: true });
const chapter = (id) => (Object.hasOwn(catalog.anchors, id) ? catalog.anchors[id] : undefined);
const stable = new Set(['t', 'q', 'c', 'from']);
const source = (params) => (/^S\d{4}$/.test(params.get('from')) ? params.get('from') : undefined);

function picker(current) {
  const picker = select('table-select', []);
  const groups = new Map();
  for (const { group, code, name, count } of catalog.tables) {
    if (!groups.has(group)) {
      const optgroup = el('optgroup', { label: group });
      groups.set(group, optgroup);
      picker.append(optgroup);
    }
    groups.get(group).append(new Option(code + '　' + name + ' · ' + total(count), code, false, code === current));
  }
  picker.onchange = () => location.assign(tableUrl(picker.value));
  return field('选择附表', picker);
}

function relation([kind, id, value, mode, label], from) {
  if (kind === 'table') {
    const code = tableCode(id);
    return link(tableUrl(code, value, mode, from), label || lookup.get(code).name);
  }
  if (kind === 'pack') return link(toTool('craft', { pack: id }), '整单备料 · ' + id);
  if (kind === 'recipe') return link(toTool('craft', { recipe: id }), value || '试算用料 · ' + id);
  if (kind === 'map') return link(toTool('atlas', { area: id, pick: value, from }), mode || '查看地图');
  if (kind === 'calc') return link(toTool('expedition', { tool: id, entry: value, from }), '带入远征试算');
  if (kind === 'notes')
    return link(toTool('journal', { book: id, item: value, from }), '登记 · ' + (ledgerTitles.get(id) || id));
  if (kind === 'points') return link(toTool('skills', { job: id }), '试算配点');
  if (kind === 'read') return link(chapter(id), value);
  if (kind === 'figure') return link(chapter('fig-' + id), '在正文查看这张图纸');
  return null;
}

function profession(table, row) {
  if (!table.jobs) return '';
  const names = new Set((row[11].match(/R\d\d-\d{3}/g) ?? []).map((code) => table.jobs[code]).filter(Boolean));
  return names.size ? ' · ' + [...names].join('、') : '';
}

async function details(root, table, index, params) {
  const t = table.origin,
    row = table.rows[index];
  const args = new URLSearchParams([...params].filter(([k]) => stable.has(k)));
  const back = link(home + 'library/?' + args.toString(), '← 返回' + table.name);
  const box = block('folio-panel');
  root.replaceChildren(block('folio-line', back), box);
  async function open() {
    const name = [row[0], row[table.cols[0]], row[table.cols[1]]]
      .filter((s, i, all) => s && s !== '—' && all.indexOf(s) === i)
      .slice(0, 2);
    const caption = el('h2', { tabindex: -1 }, name.join('　') + profession(table, row));
    const related = block('folio-actions');
    const codes =
      t === 'F09'
        ? [11, 7, 6, 13, 15, 0, 1, 2, 3, 4, 12, 16, 21, 5, 22, 8, 19, 9, 10, 14, 17, 20, 18]
        : table.hd.map((_, i) => i);
    const fields = facts(codes.filter((n) => row[n] && row[n] !== '—').map((n) => [table.hd[n], content(row[n])]));
    box.replaceChildren(caption, related, fields);
    if (isSpoiler(row)) caption.focus();
    async function load() {
      try {
        const targets = (await data('links/' + t))[index];
        if (!ledgerTitles.size && targets.some((x) => x[0] === 'notes'))
          ledgerTitles = new Map((await data('journal/catalog')).map((b) => [b.key, b.title]));
        const items = targets.map((a) => relation(a, source(params))).filter(Boolean);
        if (['C19', 'C20', 'C23', 'F19', 'F20'].includes(t) && /^B\d\d$/.test(row[0]))
          items.unshift(link(toTool('buddies', { id: row[0] }), '人物与配队'));
        if (['F22', 'F25', 'C40'].includes(t) && /^(P[123]|[ABC])$/.test(row[0]))
          items.unshift(link(toTool('island', { plan: row[0] }), '查看施工图与本期预算'));
        if (t === 'D01' && row[6] === '—')
          items.unshift(
            link(toTool('atlas', { area: row[1], pick: row[0], from: source(params) }), '在区域列表查看提示')
          );
        if (t === 'D04' && !targets.some((x) => x[0] === 'map'))
          items.unshift(link(toTool('atlas', { area: row[0], from: source(params) }), '查看楼层路线'));
        if (t === 'F01') {
          if (row[4] === '留档') items.unshift(link(chapter(row[0]), '留档已阅 · 查看考证'));
          items.unshift(link(tableUrl('F48', row[4], 1, source(params)), '查看本组计数口径'));
        }
        if (t === 'F09') items.unshift(link(chapter(row[0]), '阅读物品考证'));
        related.replaceChildren(...items);
        related.hidden = items.length === 0;
      } catch {
        retry(related, load, '关联资料加载失败，当前记录仍可阅读。');
      }
    }
    await load();
  }
  if (isSpoiler(row)) {
    box.append(el('h2', {}, '这条记录涉及后期剧情'), btn('展开记录', open));
  } else await open();
}

export async function library(params) {
  const t = lookup.has(params.get('t')) ? params.get('t') : 'F01';
  const table = await data(t);
  const from = source(params);
  const query = params.get('q') || '';
  const mode = Number(params.get('c') ?? -1);
  const preset = selection(table, query, mode);
  const current = params.get('row');
  const rows = table.rows;
  return (root) => {
    const top = block('folio-tools', picker(t));
    if (from && chapter(from.toLowerCase()))
      top.append(link(chapter(from.toLowerCase()), '回到 ' + from.slice(1, 3) + '.' + from.slice(3) + ' 正文'));
    const target = block('folio-library');
    root.replaceChildren(top, target);
    if (current && /^\d+$/.test(current) && rows[+current]) {
      details(target, table, +current, params);
      return;
    }

    const old = history.state?.fliTable;
    const state = old?.t === t ? old : { t, text: '', page: 1, sort: -1, direction: 1, facets: {} };
    const search = el('input', {
      type: 'search',
      id: 'fli-query',
      placeholder: '输入名称、异名或编号',
      value: state.text,
    });
    const reveal = check('fli-show', '显示后期剧情', false, () => {
      state.facets = {};
      filters();
      refresh();
    });
    const hasHidden = rows.some(isSpoiler);
    const canShow = () => reveal.querySelector('input').checked;
    const controls = block('folio-tools');
    const clear = link(tableUrl(t, '', -1, from), '清除全部筛选');
    clear.onclick = () => history.replaceState({ ...history.state, fliTable: null }, '');
    const bar = block('folio-line', el('h2', {}, t + ' · ' + table.name), clear);
    const status = el('p', { role: 'status' });
    const results = block('folio-results');
    const pager = block('folio-actions');
    const intro = query ? p(strong('从原文带入　'), query.replaceAll('+', '、')) : null;
    const headings = Array.from(new Set([table.cols[0], 0, ...table.cols])).slice(0, 6);
    const texts = rows.map(rowText);
    const download = btn('导出筛选结果', () => saveTsv(t, [table.hd, ...found.map((i) => rows[i])]));
    target.append(bar);
    if (intro) target.append(intro);
    if (t === 'F01') {
      state.scope ??= params.get('scope') === 'solo' ? 'solo' : 'all';
      const range = select(
        'item-range',
        Object.entries(itemRanges).map(([k, [label]]) => [
          k,
          label + ' · ' + total(rows.filter((r) => inRange(k, r[4])).length),
        ]),
        state.scope
      );
      range.onchange = () => {
        state.scope = range.value;
        state.facets = {};
        filters();
        refresh();
      };
      const rule = el('details', {}, el('summary', {}, '二十组物号的取舍与计数'));
      const panel = block('item-criteria');
      rule.append(panel);
      async function rules() {
        try {
          const groups = (await data('F48')).rows;
          panel.replaceChildren(
            p(
              '单人实收按物号统计。本篇、终局、外观、交往、设施与设计共 3,069 条。同名、品质档和换色请回详表确认。'
            ),
            facts(
              groups.map((r) => [
                r[1],
                [
                  strong(r[2] + ' · ' + total(+r[3]) + ' 条'),
                  '　',
                  r[1] === '留档' ? '只记已阅。最新考证请查 15.05。' : r[8],
                  el('br'),
                  link(tableUrl('F01', r[1], 4, from), '查看本组'),
                ],
              ])
            ),
            link(chapter('item-review'), '九条物品考证')
          );
        } catch {
          retry(panel, rules);
        }
      }
      rule.addEventListener('toggle', () => {
        if (rule.open && !panel.hasChildNodes()) rules();
      });
      target.append(block('folio-tools', field('收集范围', range), rule));
    }
    const refine = el(
      'details',
      { open: Object.values(state.facets).some(Boolean) },
      el('summary', {}, '按字段筛选'),
      controls
    );
    target.append(
      block('folio-find', field('在表内查找', search), table.facets.length ? refine : null),
      block('folio-line', status, hasHidden ? reveal : null),
      results,
      pager,
      download
    );
    let found = [];
    function filters() {
      controls.replaceChildren();
      for (const c of table.facets) {
        const values = [
          ...new Set(
            rows
              .filter((r) => canShow() || !isSpoiler(r))
              .map((r) => r[c])
              .filter(Boolean)
          ),
        ];
        const f = select('facet-' + c, [['', '全部'], ...values], state.facets[c] ?? '');
        f.onchange = () => {
          state.facets[c] = f.value;
          refresh();
        };
        controls.append(field(table.hd[c], f));
      }
    }
    function refresh(reset = true) {
      if (reset) state.page = 1;
      state.text = search.value;
      const terms = normalize(state.text).split(/\s+/);
      found = [];
      let hidden = 0;
      rows.forEach((r, i) => {
        if (
          (t === 'F01' && !inRange(state.scope, r[4])) ||
          !preset(r, i) ||
          !terms.every((s) => texts[i].includes(s)) ||
          Object.entries(state.facets).some(([n, v]) => v && r[n] !== v)
        )
          return;
        if (!canShow() && isSpoiler(r)) {
          hidden++;
          return;
        }
        found.push(i);
      });
      const c = state.sort;
      if (c >= 0) found.sort((i, j) => collator.compare(rows[i][c], rows[j][c]) * state.direction);
      if (c < 0 && (state.text || (query && mode === -1)))
        found.sort((a, b) => {
          const rank = (i) => (rows[i].some((v) => normalize(v) === normalize(state.text || query)) ? 0 : 1);
          return rank(a) - rank(b);
        });
      status.textContent =
        total(found.length) +
        ' / ' +
        total(rows.length) +
        ' 条' +
        (hidden ? '　另有 ' + hidden + ' 条涉及剧情' : '');
      download.disabled = !found.length;
      draw();
    }
    function draw(scroll = false) {
      const pages = Math.ceil(found.length / size) || 1;
      state.page = num(state.page, 1, pages);
      // Preserve the browser Back destination without adding notes or typed
      // filters to the URL, referrer, or requests.
      try {
        history.replaceState({ ...history.state, fliTable: state }, '');
      } catch {}
      if (!found.length) {
        results.replaceChildren(p('没有符合条件的公开记录。可减少筛选条件，或检查剧情范围。'));
        pager.replaceChildren();
        return;
      }
      const index = (state.page - 1) * size;
      const head = headings.map((c) =>
        btn(table.hd[c] + (c === state.sort ? (state.direction === 1 ? ' ↑' : ' ↓') : ' ↕'), () => {
          state.direction = state.sort === c ? -state.direction : 1;
          state.sort = c;
          refresh();
          results.querySelectorAll('th button')[headings.indexOf(c)]?.focus({ preventScroll: true });
        })
      );
      const view = grid(
        '选择首列查看完整资料',
        head,
        found
          .slice(index, index + size)
          .map((n) =>
            headings.map((c, i) =>
              i === 0
                ? link(
                    tableUrl(t, query, mode, from, n),
                    (rows[n][c] || rows[n][0] || '详情') + profession(table, rows[n])
                  )
                : content(rows[n][c])
            )
          )
      );
      if (state.sort >= 0)
        view
          .querySelectorAll('thead th')
          [headings.indexOf(state.sort)]?.setAttribute(
            'aria-sort',
            state.direction === 1 ? 'ascending' : 'descending'
          );
      results.replaceChildren(view);
      const page = integerField('fli-page', state.page, 1, pages);
      const go = (n) => {
        state.page = n;
        draw(true);
      };
      page.onchange = () => go(page.value);
      pager.replaceChildren(
        btn('上一页', () => go(state.page - 1), { disabled: state.page === 1 }),
        field('页码', page),
        p('/ ' + pages + ' 页'),
        btn('下一页', () => go(state.page + 1), { disabled: state.page === pages })
      );
      if (scroll) {
        view.focus();
        view.scrollIntoView({ block: 'start' });
      }
    }
    search.oninput = () => refresh();
    filters();
    refresh(false);
  };
}
