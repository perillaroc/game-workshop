import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparePeople, dossier, pairSelection } from '../src/lib/houses-compare.mjs';
import { progress } from '../src/lib/houses.mjs';
import { deployment } from '../src/lib/houses-enlist.mjs';

const {panels} = JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
const profiles = panels.recruitment.profiles;
const members = profiles.map(p=>dossier(panels,p));
const ids = members.map(p=>p.id);
const at = q => progress(new URLSearchParams(q));
const state = at('house=gd&chapter=7');
const compare = (a,b) => comparePeople([a,b],state,'近距离连射');
let count = 0;
assert.equal(new Set(ids).size,40);
for (const [i,p] of members.entries()) {
  assert.equal(p.stats.length,9);
  assert.deepEqual(p.stats,panels[p.id].stats);
  assert.deepEqual(p.train,panels[p.id].train);
  assert.deepEqual(p.skills.map(g=>g.skills.map(s=>s.label)),panels[p.id].learned.groups.map(g=>g.skills.map(s=>s.label)));
  assert.equal(p.train.rows.every(r=>r.length===p.train.header.length),true);
  for (const other of members.slice(i+1)) {
    const pair = compare(p,other);
    assert.deepEqual(pair,compare(other,p).reverse());
    for (const [index,person] of [p,other].entries()) {
      assert.equal(pair[index].id,person.id);
      assert.deepEqual(pair[index].field,deployment(profiles.find(x=>x.id===person.id),state));
    }
    count++;
  }
}
assert.equal(count,780);
const select = q=>pairSelection(new URLSearchParams(q),ids);
assert.deepEqual(select('left=leonie&right=leonie'),{left:'leonie',right:'',invalid:true});
assert.deepEqual(select('left=unknown&right=cyril'),{left:'',right:'cyril',invalid:true});
assert.deepEqual(select('left=leonie&left=cyril&right=constructor'),{left:'',right:'',invalid:true});
const pair = (...ids)=>ids.map(id=>members.find(p=>p.id===id));
const [leonie,cyril] = compare(...pair('leonie','cyril'));
assert.deepEqual([leonie.requirement,cyril.requirement,cyril.field.code,cyril.next.code],['弓 A','弓 C+','out','check']);
const casters = comparePeople(pair('lysithea','linhardt'),at('chapter=13&route=am'),'传送');
assert.deepEqual(casters.map(p=>[p.field.code,p.requirement]),[['out','信仰 B'],['out','信仰 A']]);
for (const [route,n] of Object.entries({cf:18,ss:21,am:22,vw:22})) {
  const last = comparePeople(members,at('chapter='+n+'&route='+route),'');
  assert(last.every(r=>r.next===null));
}
console.log('40 人、780 组双向对比、习得、训练表、终章和失效人选通过');
