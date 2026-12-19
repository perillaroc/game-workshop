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
const chapter=JSON.parse(read('src/data/houses-battles/gd-01.json'));
const sections=chapter.sections;
assert.deepEqual(sections.map(s=>s.id),['prepare','opening','grove','reinforcements','finish','collect','after']);
assert.deepEqual(sections.slice(0,5).map(s=>s.area),info.areas.map(a=>a.id));
for (const s of sections) {
  assert(s.label && s.title && s.goal && s.stop && s.fallback && s.blocks.length>=2,s.id);
  assert(info.squad.includes(s.person));
  assert(s.blocks.every(b=>b.heading && b.body));
}
const refs=new Set([chapter.briefRefs,...sections.map(s=>s.refs)].flat());
assert([...refs].every(k=>Object.hasOwn(info.references,k)));
assert(Object.keys(info.references).every(k=>k==='nintendo'||refs.has(k)));
const body=JSON.stringify(chapter);
for (const id of enemies) assert(body.includes(roster.get(id).name),id);
assert.match(chapter.defeat,/主角或库罗德/);
assert.match(chapter.victory,/10 名敌人/);
assert.match(sections[3].goal,/没有新增援/);
assert.match(sections[3].blocks[1].body,/东北.*杜笃和梅尔赛德司.*黑鹫.*帝弥托利/);
assert.equal(chapter.watch.length,2);
for (const watch of chapter.watch) {
  assert(watch.title && watch.detail && watch.check);
  assert(watch.refs.length>=2 && watch.refs.every(key=>info.references[key]));
}
for (const d of info.drops) {
  const item=sections[5].blocks.find(b=>b.heading.includes(roster.get(d.id).name));
  assert(item.heading.startsWith(d.area) && item.body.includes(d.item),d.id);
}
assert(!/红花|苍月|翠风|银雪/.test(body));
console.log('金鹿第 1 章普通经典，5 区、10 名敌人、2 件掉落、8 处来源和 7 段行动与替代方案对应通过');
