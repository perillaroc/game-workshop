import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { balance, purchase, railPath, supplies, travel } from '../src/lib/fortunes/world.mjs';

const { facts } = JSON.parse(readFileSync(new URL('../src/data/fortunes/library.json',import.meta.url),'utf8'));
const stops=facts.places.filter(p=>p.type==='驿站');
const find=id=>stops.find(p=>p.id===id);
let checks=0;
for(const route of Object.keys(facts.vocabulary.routes)) for(const a of stops) for(const b of stops) {
  const path=railPath(stops,route,a.id,b.id);
  const available = a.routes.includes(route) && b.routes.includes(route);
  const east = id=>id==='east-amalthea-posthouse' || find(id).next.includes('east-amalthea-posthouse');
  const hops = !available || east(a.id)!==east(b.id)?0:a===b?1:a.next.includes(b.id)?2:3;
  assert.equal(path.length,hops,[route,a.id,b.id].join(' '));
  for(let i=0;i<path.length;i++) {
    assert(find(path[i]).routes.includes(route));
    if(i) assert(find(path[i-1]).next.includes(path[i]));
  }
  checks++;
}
assert.equal(travel([2,4]),3);
assert.equal(travel([4,3,1]),4);
for(const x of [[0],[],[1.5],[-1],[Infinity],['4']]) assert.equal(travel(x),null);
const stations=facts.rebuild.filter(r=>r.town.includes('amalthea-posthouse'));
const materials=supplies([...stations,...stations]);
assert.deepEqual(materials,{count:2,costs:[['姬金鱼草',10]],points:100,gold:2000});
const all=supplies(facts.rebuild);
assert.equal(all.count,47);
assert.deepEqual([all.points,all.gold],[6450,163000]);
const steps=facts.boons[0].steps;
assert.deepEqual(purchase(steps,1,3,1),{cost:1500,required:1,locked:false});
assert.equal(purchase(steps,3,1,0),null);
assert.equal(purchase(steps,1,6,0),null);
assert.deepEqual(balance([purchase(steps,1,3,1)],2000,800),{total:1500,available:1200,needed:300,locked:0,payable:1500});
let tiers=0;
for(const b of facts.boons) for(const [j,t] of b.steps.entries()) {
  assert.equal(purchase(b.steps,j,j+1,4).cost,t.cost,b.name);
  assert.equal(purchase(b.steps,j,j+1,t.clears).locked,false);
  if(t.clears>0) assert.equal(purchase(b.steps,j,j+1,t.clears-1).locked,true);
  tiers++;
}
assert.equal(balance(facts.boons.map(b=>purchase(b.steps,0,b.steps.length,4)),29200,0).total,29200);
assert.equal(balance([],1.2,0),null);
assert.equal(balance([],0,-1),null);
console.log('万紫千红 ·',checks,'种驿站组合 ·',tiers,'档祝福 ·',all.costs.length,'类复兴材料 · 重复选择、锁定与预留通过');
