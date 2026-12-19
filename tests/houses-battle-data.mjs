import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read=path=>readFileSync(path,'utf8');
const {panels}=JSON.parse(read('src/data/houses-guide.json'));
const info=JSON.parse(read('src/data/houses-battles/gd-01-sources.json'));
const evidence=read('docs/houses-battles.md');
const roster=new Map(panels.recruitment.profiles.map(p=>[p.id,p]));
const group=panels.routes.academy.groups.find(g=>g.id===info.house);
assert.deepEqual([info.house,info.n,info.route,info.difficulty,info.mode,info.version,info.carryover,info.paid],
  ['gd',1,'','普通','经典','1.2.0',false,false]);
assert.deepEqual(info.required,['byleth','claude']);
assert.equal(info.limit,5);
assert.equal(info.squad.length,info.limit);
assert.deepEqual(info.squad.map(id=>id==='byleth'?'主角':roster.get(id).name),group.team);
assert(info.required.every(id=>info.squad.includes(id)));
assert.deepEqual(info.areas.map(a=>a.id),['A','B','C','D','E']);
const enemies=info.areas.flatMap(a=>a.enemies);
assert.equal(enemies.length,10);
assert.equal(new Set(enemies).size,10);
for (const id of enemies) {
  const unit=roster.get(id);
  assert(unit && evidence.includes(unit.name),id);
  assert(!group.members.some(m=>m.name===unit.name),id);
}
assert(enemies.includes('dedue') && !enemies.includes('hilda'));
for (const drop of info.drops) {
  assert(info.areas.find(a=>a.id===drop.area).enemies.includes(drop.id));
  assert(evidence.includes(drop.item));
}
assert.deepEqual(info.drops.map(d=>d.id),['manuela','hanneman']);
for (const ref of Object.values(info.references)) {
  assert.equal(new URL(ref.url).protocol,'https:');
  assert(evidence.includes(']('+ref.url+')'),ref.name);
  assert(ref.where);
}
console.log('金鹿第 1 章普通经典，5 人建议与手册一致，5 区、10 名敌人、2 件掉落和 6 处来源对应通过');
