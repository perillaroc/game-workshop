import assert from 'node:assert/strict';
import path from 'node:path';
import { read, root } from '../scripts/guides/files.mjs';
import { tableCode } from '../src/lib/fli/shared.mjs';
const project = process.env.GUIDE_PROJECT || root;
const readData = (code) => JSON.parse(read(path.join(project, 'public/guides/fli/data', code + '.json')));
const rows = (n) => readData(tableCode(n)).rows;

import { createJourney, storageName, edition, preview } from '../src/lib/fli/journey.mjs';

const books = readData('journal/catalog');
const known = new Set(readData('journal/tags'));
assert.equal(books.length, 91);
assert.equal(known.size, 23089);
assert.equal(edition, JSON.parse(read(path.join(project, 'scripts/fli/edition.json'))).version);
const links = new Map();
for (const b of books) {
  const entries = readData('journal/' + b.key);
  assert.equal(entries.length, b.count);
  if (b.key === 'sections') assert.equal(entries.length, 235);
  if (b.key === 'inventory') assert.equal(entries.filter((x) => x.refOnly).length, 9);
  for (const x of entries) {
    assert(known.has(b.key + '/' + x.id));
    assert(x.kind && x.title[0] && x.title[1]);
    assert(!x.refOnly || x.kind === '留档已阅');
    if (!links.has(x.i)) links.set(x.i, rows(x.i));
    assert(links.get(x.i)[x.j]);
  }
}
const mark = { d: true, n: '1', m: '标记' };
const baseTag = 'team/B01',
  otherTag = 'save/记01',
  archiveTag = 'inventory/P40-0219';
const backup = (items) => JSON.stringify({ book: 'FLi-SC', schema: 1, items });
function local() {
  const values = new Map();
  let fail = false;
  const access = () => ({
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => {
      if (fail) throw new DOMException('full', 'QuotaExceededError');
      values.set(k, v);
    },
  });
  return {
    values,
    access,
    full: () => {
      fail = true;
    },
  };
}
const memory = local(),
  a = createJourney(memory.access);
const foreign = JSON.stringify({ book: 'another', schema: 1, items: {} });
for (const raw of [
  '{}',
  '{',
  foreign,
  backup(null),
  backup([]),
  JSON.stringify({ book: 'FLi-SC', schema: 2, items: {} }),
]) {
  assert.throws(() => a.review(raw, known));
}
const big = backup(Object.fromEntries([...known].map((t) => [t, mark])));
assert.equal(a.merge(a.review(big, known)), known.size);
assert.equal(a.review(a.backup(), known).skipped.length, known.size);
assert.equal(a.undo().count, known.size);
assert.deepEqual(Object.keys(a.current.items), []);
assert(a.note(baseTag, mark));
const sample = backup({
  [baseTag]: { d: false, m: '外部' },
  [otherTag]: mark,
  'missing/1': mark,
  [archiveTag]: { m: 'x'.repeat(241) },
});
const plan = a.review(sample, known);
assert.deepEqual(
  [plan.added.length, plan.conflicts.length, plan.unknown.length, plan.skipped.length],
  [1, 1, 1, 1]
);
a.select('2');
assert.equal(a.merge(plan), false);
assert.equal(Object.keys(a.current.items).length, 0);
a.select('1');
assert.equal(a.merge(plan), 1);
assert.equal(a.merge(plan), false);
assert.deepEqual(a.current.items[baseTag], mark);
assert.deepEqual(a.current.items[otherTag], mark);
a.note(otherTag, { m: '合并后改动' });
assert.equal(a.undo().kept, 1);
assert.equal(a.current.items[otherTag].m, '合并后改动');
assert.equal(a.merge(a.review(sample, known), true), 2);
assert.deepEqual(a.current.items[baseTag], { ...mark, m: '外部' });
assert.equal(a.undo().count, 2);
const next = createJourney(memory.access, '2.3.0');
assert.equal(Object.keys(next.current.items).length, 0);
assert.equal(next.merge(next.review(a.backup(), known)), 2);
assert.deepEqual(a.current.items, next.current.items);
next.note(otherTag, mark);
assert.notDeepEqual(a.current.items, next.current.items);
const stale = createJourney(memory.access);
const stalePlan = stale.review(big, known);
a.note(archiveTag, mark);
assert.equal(stale.merge(stalePlan), false);
assert.equal(stale.current.mode, 'changed');
const original = memory.values.get(storageName('1'));
memory.full();
assert.equal(a.merge(a.review(big, known)), false);
assert.equal(memory.values.get(storageName('1')), original);
assert.equal(a.current.mode, 'full');
const corrupt = local();
corrupt.values.set(storageName('1'), '{');
const broken = createJourney(corrupt.access);
assert.equal(broken.current.mode, 'damaged');
assert.equal(broken.note(baseTag, mark), false);
assert.equal(broken.backup(), '{');
assert.equal(preview(backup({ constructor: mark }), known, {}).unknown.length, 1);
const poison = '{"book":"FLi-SC","schema":1,"items":{"__proto__":{"d":true}}}';
assert.equal(preview(poison, known, {}).unknown.length, 1);
assert.equal({}.d, undefined);
console.log('三档、91 册和 23,089 个编号，版本隔离、未知项、撤销、并发写入及空间不足通过。');
