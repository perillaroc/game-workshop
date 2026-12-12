import assert from 'node:assert/strict';
import { importSky } from '../scripts/guides/source.mjs';
import { artsPage } from '../scripts/guides/arts.mjs';
const book = importSky();
const { arts } = artsPage(book).data;
assert.equal(arts.length, 8);
for (const art of arts) {
  const cells = book.index['arts-by-goal'].tables[0].rows.find(r => r.line === art.line).cells;
  assert.deepEqual([art.goal + '，**' + art.name + '**', art.rule + '／' + art.cost, art.method, art.loss], cells);
}
const heal = arts.find(a => a.name === '回复术·复');
assert.deepEqual([heal.rule, heal.cost, heal.href], ['水2、空2', '40', book.anchors['party-now-2']]);
console.log('八行魔法条件、基础 EP、配法与替代逐格通过');
