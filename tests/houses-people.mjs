import assert from 'node:assert/strict';
import { importHouses } from '../scripts/guides/source.mjs';
import { people } from '../scripts/guides/roster.mjs';
const book = importHouses();
const rows = people(book);
assert.equal(rows.length, 40);
assert.equal(rows.filter(a => a.paid).length, 5);
assert(!rows.find(a => a.id === 'jeritza').paid);
assert.equal(rows.find(a => a.id === 'byleth').name, '贝雷特／贝雷丝');
assert(rows.every(a => a.direction && a.recruit && a.learn));
for (const route of ['reference/recruitment/', 'reference/learnsets/', 'characters/']) {
  const table = book.pages[route].sections.flatMap(s => s.tables)[0];
  const [a] = table.rows;
  for (const op of ['缺失','重复','错链']) {
    const saved = structuredClone(table.rows);
    if (op === '缺失') table.rows.shift();
    if (op === '重复') table.rows.push(a);
    if (op === '错链') {
      const row = table.rows[0];
      row.cells = row.cells.map(c => c.replace('#edelgard', '#dedue'));
    }
    assert.throws(() => people(book), /md:\d+ /, route + op);
    table.rows = saved;
  }
}
console.log('40 人身份、免费和付费分组、三表各三种异常定位通过');
