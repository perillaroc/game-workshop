import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
import { accessories } from '../scripts/guides/accessories.mjs';

const book=importHouses();
const {panels}=housesSnapshot(book);
const gear=panels.routes.gear;
const stored=JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
assert.deepEqual(stored.panels.routes.gear,gear);
assert.deepEqual(gear.map(g=>g.id),['knowledge-gem','accuracy-ring']);
const [gem,ring]=gear;
assert.deepEqual(gem.periods.map(p=>[p.first,p.last]),[[0,7],[8,10],[11,11],[12,22]]);
assert.deepEqual(ring.periods.map(p=>[p.first,p.last]),[[0,4],[5,5],[6,22]]);
assert.match(gem.obtain,/第 8～10 章.+宝箱钥匙.+开锁.+第 11 章.+全部纹章石.+撤离前/);
assert.match(ring.obtain,/第 5 章.+左上.+要塞.+掉落.+击倒.+无需开箱/);
assert.match(ring.effect,/命中 \+10/);
assert.match(ring.alternative,/铁制武器.+连携/);
for (const g of gear) {
  assert.equal(new Set(g.uses.map(u=>u.url)).size,77);
  assert(g.sources.every(s=>new URL(s.href).protocol==='https:'));
  for (const u of g.uses) {
    const b=panels[u.owner].builds.routes.find(b=>b.id===u.build);
    assert.equal(u.url,b.url);
    assert.equal(u.paid,b.condition.includes('扩展票'));
    const quick=b.body.quick[3].text;
    const kit=b.body.kit.find(r=>r.label==='配件').text;
    if (quick.includes(g.name)) assert.equal(u.usage,'recommended');
    else if (kit.includes(g.name)) {
      assert.equal(u.usage,'training');
      assert.match(kit,/精通|训练/);
    } else {
      assert.equal(u.usage,'mention');
      assert(b.body.sources.some(s=>s.label.includes(g.name)));
    }
  }
  for (const [type,expected] of Object.entries(g===gem ?
    {recommended:[19,26],training:[47,51],mention:[0,0]} : {recommended:[47,51],training:[0,0],mention:[19,26]})) {
    const counts=[false,true].map(paid=>g.uses.filter(u=>u.usage===type && (paid || !u.paid)).length);
    assert.deepEqual(counts,expected);
    console.log(g.name,type,counts.join(' / '));
  }
}
const calendar=panels.recruitment.calendar;
const row=book.index.routes.tables[1].rows[0];
row.cells[1]='0–8';
assert.throws(()=>accessories(book,calendar),/重叠或空缺/);
row.cells[1]='0–7';
assert.throws(()=>accessories(book,calendar.filter(e=>e.id!=='canyon')),/外传日期不一致/);
console.log('配件的日期连续、来源、版本、逐条配置与说明分类一致。');
