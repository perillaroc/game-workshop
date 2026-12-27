import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
import { attachVerdant } from '../scripts/guides/verdant.mjs';

const book=importHouses();
const {panels}=housesSnapshot(book);
const route=panels.routes.routes.find(r=>r.id==='vw');
assert.deepEqual(route,JSON.parse(readFileSync('src/data/houses-guide.json','utf8')).panels.routes.routes.find(r=>r.id==='vw'));
const rows=route.rows.filter(r=>r.plan);
assert.equal(panels.routes.routes.flatMap(r=>r.rows.filter(x=>x.plan)).length,4);
assert.deepEqual(rows.map(r=>r.limits),[11,11,12,12].map((limit,i)=>[{chapter:i+19,limit}]));
assert.deepEqual(route.core,['主角','库罗德','希尔妲','雷欧妮','莉丝缇亚','玛莉安奴','伊古纳兹','洛廉兹']);
assert.deepEqual(rows.map(r=>r.plan.gear.ring),['雷欧妮','希尔妲','萨米亚','雷欧妮']);
assert.equal(rows[3].plan.gear.gem,'收起');
assert.deepEqual(rows.map(r=>r.plan.swaps.length),[3,3,2,2]);
for (const {plan,text,limits:[{chapter,limit}]} of rows) {
  const team=[...route.core,...plan.extra];
  assert.deepEqual(plan.extra,['拉斐尔','芙莲','西提司','萨米亚'].slice(0,limit-8));
  for (const {out,into} of plan.swaps) {
    const changed=team.map(p=>p===out?into:p);
    assert.equal(new Set(changed).size,limit);
    assert(!changed.includes(out) && changed.includes(into));
    assert(changed.includes('主角') && changed.includes('库罗德'));
  }
  const body=JSON.stringify({plan,text});
  if (chapter<22) assert.doesNotMatch(body,/十杰|沼泽|拉弥奴/);
  if (chapter<21) assert.doesNotMatch(body,/侧室|地震/);
  assert(plan.sources.some(a=>new URL(a.href).pathname.endsWith('chapter_'+chapter)));
  assert(plan.sources.some(a=>a.href.includes('EP.'+chapter+'%2B')));
}
assert.deepEqual(rows[0].plan.swaps.slice(0,2).map(s=>s.gap),['缺治疗','缺远射']);
assert.match(rows[1].plan.before,/没有自由出击日/);
assert.equal(rows[2].plan.swaps[0].into,'锥里尔');
assert.match(rows[3].plan.action,/十杰.+沼泽.+救援/);

function rejects(header,i,column,value,pattern) {
  const row=book.index.vw.tables.find(t=>t.header[0]===header).rows[i];
  const old=row.cells[column];
  row.cells[column]=value;
  try { assert.throws(()=>attachVerdant(book,structuredClone(route),panels.recruitment),pattern); }
  finally { row.cells[column]=old; }
}
rejects('翠风章节',0,1,'拉斐尔、芙莲',/首发不足/);
rejects('翠风章节',1,1,'拉斐尔、芙莲、库罗德',/重名/);
rejects('翠风章节',2,1,'拉斐尔、芙莲、西提司、帝弥托利',/不能部署/);
rejects('翠风章节',0,2,'本章没有外传截止。',/本章日历/);
rejects('翠风章节',2,4,'缺少出处',/资料来源/);
rejects('翠风缺员章节',0,2,'主角',/替换缺席者/);
rejects('翠风缺员章节',1,3,'芙莲',/候补人选/);
rejects('翠风装备章节',0,1,'萨米亚',/在场成员/);
rejects('翠风装备章节',2,2,'萨米亚',/在场成员/);
rejects('翠风装备章节',1,0,'19',/部署上限/);
console.log('翠风四章 46 席、10 种单人替补、两件配件、截止日和 10 种错误原稿通过');
