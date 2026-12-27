import assert from 'node:assert/strict';
import path from 'node:path';
import { load } from 'cheerio';
import { read, root } from '../scripts/guides/files.mjs';
import { pages, hub, pageFile } from '../scripts/fli/catalog.mjs';
import { dataFile, catalogName } from '../scripts/fli/tables.mjs';
import { loadBaseline } from '../scripts/fli/inventory.mjs';
import { selection, tableCode, normalize, rowText, isSpoiler } from '../src/lib/fli/shared.mjs';
import { shelves } from '../scripts/fli/shelves.mjs';

const json = (name) => JSON.parse(read(path.join(root, name)));
const catalog = json(catalogName);
const baseline = loadBaseline();
const all = new Map(catalog.tables.map((t) => [t.code, json(dataFile(t.code))]));
assert.equal(all.size, 222);
assert.equal(catalog.nav.length, 7);
assert.equal(
  [...all.values()].reduce((n, t) => n + t.rows.length, 0),
  61396
);
const db = Object.fromEntries([...all].map(([k, v]) => [baseline.data[k].serial, v]));
const { ledgers, bySlug } = shelves(db);
assert.equal(ledgers.size, 91);
assert.equal(bySlug.size, 23089);
const labels = new Map(),
  texts = new Map();
function has(n, q, mode) {
  const t = db[n];
  assert(t, '找不到表 ' + n);
  if (!q) return t.rows.length > 0;
  if (mode === -3) return t.presets[q]?.length > 0;
  if (mode === -1) {
    if (!texts.has(n)) texts.set(n, t.rows.map(rowText));
    const words = normalize(q).split(/\s+/);
    return texts.get(n).some((t) => words.every((w) => t.includes(w)));
  }
  const key = n + '@' + mode;
  if (!labels.has(key))
    labels.set(
      key,
      new Set(t.rows.map((r) => (mode === -2 ? normalize(r[t.cols[0]]) : r[mode >= 0 ? mode : -10 - mode])))
    );
  return labels.get(key).has(mode === -2 ? normalize(q) : q);
}
let links = 0,
  inputs = 0;
for (const [code, t] of all) {
  const actions = json(dataFile('links/' + code));
  assert.equal(actions.length, t.rows.length);
  const totals = [0, 0, 0, 0];
  actions.forEach((list, j) => {
    for (const [kind, arg, q, mode] of list) {
      const note = code + ' / ' + j + ' → ' + [kind, arg, q, mode].join(' ');
      links++;
      totals[{ table: 0, notes: 1, read: 2 }[kind] ?? 3]++;
      if (kind === 'table') assert(has(arg, q, mode), note);
      else if (kind === 'notes') assert(q ? bySlug.has(arg + '/' + q) : ledgers.has(arg), note);
      else if (kind === 'read' || kind === 'figure')
        assert(catalog.anchors[(kind === 'figure' ? 'fig-' : '') + arg], note);
      else if (kind === 'points') assert(db[0].rows[arg], note);
      else if (kind === 'recipe')
        assert(
          db[50].rows.some((r) => r[0] === arg && r[10] === '可排用料'),
          note
        );
      else if (kind === 'pack')
        assert(db[67].rows.some((r) => r[0] === arg) || db[42].rows.some((r) => r[0] === arg), note);
      else if (kind === 'map')
        assert(
          [101, 109].some((i) => db[i].rows.some((r) => r[1] === arg && (!q || r[0] === q))),
          note
        );
      else if (kind === 'calc') {
        assert(['age', 'tablet', 'forge', 'fuel', 'settle', 'shop', 'luck', 'supply', 'craft'].includes(arg), note);
        const [table, index] = q.split('.').map(Number);
        assert.equal(db[table].origin, code, note);
        assert.equal(index, j, note);
      } else assert.fail(note);
    }
  });
  assert.deepEqual(totals, catalog.counts[code]);
}
assert.equal(links, 298776);
for (const p of pages) {
  const $ = load(read(path.join(root, pageFile(p))));
  for (const node of $('.fli-sheet')) {
    const a = $(node).find('a.fli-open');
    assert.equal(a.length, 1, p.key);
    const url = new URL(a.attr('href'), 'https://local.invalid');
    assert.equal(url.pathname, hub + 'library/');
    const get = (k) => url.searchParams.get(k);
    assert.equal(get('from'), p.sid);
    const t = all.get(get('t'));
    const rows = t.rows.filter(selection(t, get('q') || '', +(get('c') ?? -1)));
    const visible = rows.filter((r) => $(node).parents('.fli-spoiler').length || !isSpoiler(r));
    assert(visible.length > 0, p.key);
    assert.equal(rows.length, +node.attribs['data-count'], p.key);
    assert.equal($(node).find('li').length, Math.min(5, visible.length), p.key);
    inputs++;
  }
}
assert.equal(inputs, 1505);
for (const [code, label] of catalog.nav) assert(all.get(code)?.rows.length && label);
for (const [i, t] of Object.entries(db)) assert.equal(tableCode(i), t.origin);
console.log('222 表、61,396 行、1,505 处预选、7 处直达、298,776 次逐行关联，所有目标可达。');
