import assert from 'node:assert/strict';
import { pages, assets } from './catalog.mjs';
import { exactIndex, searchFiles } from './find.mjs';
import { associations } from './associations.mjs';
import { selection, isSpoiler, tableCode } from '../../src/lib/fli/shared.mjs';

export const dataFile = (key) => 'public' + assets + 'data/' + key + '.json';
export const catalogName = 'src/data/fli/tables.json';
export const fileSet = (baseline) => [
  catalogName,
  ...searchFiles,
  ...Object.keys(baseline.data).flatMap((code) => [dataFile(code), dataFile('links/' + code)]),
];

const actionGroup = { table: 0, notes: 1, read: 2 };

// The reader only needs one table at a time. Precompute the exact same joins
// as the offline book, but keep destinations out of the first table payload.
export function exportTables(input, result) {
  const db = input.book.tables;
  const { record, ledgers, bySlug } = associations(db);
  const anchors = {};
  const tables = [];
  const counts = {};
  for (const p of pages) {
    for (const name of input.baseline.chapters[p.sid].anchors) {
      assert(!Object.hasOwn(anchors, name), name);
      anchors[name] = p.url + '#' + name;
    }
  }
  for (const [serial, t] of Object.entries(db)) {
    const code = t.origin;
    assert.equal(code, tableCode(serial));
    const targets = [0, 0, 0, 0];
    const actions = t.rows.map((_, index) => {
      const list = record(+serial, index);
      for (const [kind, arg, value] of list) {
        targets[actionGroup[kind] ?? 3]++;
        if (kind === 'read') assert(anchors[arg], code + ' 章节链接 ' + arg);
        if (kind === 'figure') assert(anchors['fig-' + arg], code + ' 图号 ' + arg);
        if (kind === 'notes') assert(value ? bySlug.has(arg + '/' + value) : ledgers.has(arg), '随身册 ' + arg);
      }
      return list;
    });
    counts[code] = targets;
    assert.deepEqual(
      targets,
      input.audit
        .find((r) => r[0] === code)
        .slice(3, 7)
        .map(Number),
      code + ' 逐行关联有变化'
    );
    result.set(dataFile('links/' + code), '[\n' + actions.map((a) => JSON.stringify(a)).join(',\n') + '\n]\n');
  }

  // F33 adds compound filters to F32 while building its references. Export
  // after all joins, not in enumeration order.
  for (const t of Object.values(db)) {
    const { rows, ...meta } = t;
    const code = t.origin;
    if (code === 'F01') meta.jobs = Object.fromEntries(db[50].rows.map((row) => [row[0], row[1]]));
    tables.push({ code, name: t.name, group: t.group, count: rows.length });
    const col = { F10: 9, F11: 21, F12: 9, F50: 14 }[code];
    const cleaned =
      col === undefined
        ? rows
        : rows.map((row) => {
            const cells = [...row];
            if (code === 'F50') {
              cells[9] = '—';
              cells[13] = '—';
            }
            const anchor = row[col].split('#')[1];
            assert(anchors[anchor], code + ' 读本入口 ' + row[col]);
            cells[col] = anchors[anchor];
            return cells;
          });
    const body =
      JSON.stringify(meta).slice(0, -1) +
      ',"rows":[\n' +
      cleaned.map((row) => JSON.stringify(row)).join(',\n') +
      '\n]}\n';
    assert(!/工作资料\/|正文\/|file:\/\/|[a-zA-Z]:\\\\|\.tsv\b|\.html#s\d{4}/.test(body), code + ' 内部路径残留');
    result.set(dataFile(code), body);
  }
  for (const [sid, serial, query, col, shown, hidden] of input.entries) {
    const t = db[serial];
    const rows = t.rows.filter(selection(t, query, +col));
    assert(rows.length && rows.length === Number(shown) + Number(hidden), sid + ' ' + t.origin);
    assert.equal(rows.filter(isSpoiler).length, +hidden, sid);
  }
  const nav = input.book
    .$('button[data-table]')
    .toArray()
    .filter((el) => !input.book.$(el).closest('article').length)
    .map((el) => [tableCode(el.attribs['data-table']), input.book.$(el).text()]);
  assert.equal(nav.length, 7);
  exactIndex(input, anchors, result);
  result.set(catalogName, JSON.stringify({ tables, counts, anchors, nav }, null, 2) + '\n');
  return { ledgers, bySlug };
}
