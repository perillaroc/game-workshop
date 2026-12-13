import assert from 'node:assert/strict';
import { existsSync,readFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { defaultSource } from '../scripts/azuma/import.mjs';
import { basicSkills,extraSkills,miningSkill,skillBill,costBatch,dimensions,quantity,feast,summer,materials,sum } from '../src/lib/azuma/budget-rules.mjs';

const data=k=>JSON.parse(readFileSync('public/guides/azuma/data/'+k+'.json'));
const f=data('food'),v=data('village'),s=data('skills');
assert.deepEqual([f.menu,f.potion,f.mats,f.cost,v.build,v.plans,v.figures,s.sp].map(o=>Object.keys(o).length),[313,19,494,236,181,16,16,381]);
const base=costBatch(f,'food',feast);
assert.equal(sum(base.missing),13);
assert.equal(Object.keys(base.missing).length,8);
assert.deepEqual(base.unknown.sort(),['大米','睡眠粉'].sort());
assert.deepEqual(base.sources.番茄酱,[['汉堡肉',1],['蛋包饭',1]]);
const half=costBatch(f,'food',feast,{番茄酱:1});
assert.equal(sum(half.missing),11);
assert.equal(half.missing.番茄,1);
assert.equal(half.missing.盐,2);
assert.equal(sum(costBatch(f,'food',feast,base.missing).missing),0);
assert.equal(costBatch(f,'food',feast,{斩蛇酒:1}).make.斩蛇酒,1);
assert.equal(costBatch(f,'food',feast,{},{buy:['番茄酱']}).missing.番茄酱,2);
assert(!costBatch(f,'food',feast,{},{powders:true}).missing.睡眠粉);
assert.deepEqual(costBatch(f,'food',{无敌秘药:1}).missing,{});
assert.throws(()=>costBatch({menu:{甲:{recipe:{乙:1}},乙:{recipe:{甲:1}}}},'food',{甲:1}),/配方循环/);
assert.deepEqual(costBatch(v,'building',{主屋:1}).manual,{主屋:1});
assert.equal(costBatch(v,'building',{主屋:1},{主屋:1}).manual.主屋,undefined);
assert.deepEqual(['',NaN,-1,1.9,'?','4',1e9,Infinity].map(x=>quantity(x)),[0,0,0,1,0,4,999999,0]);
const summerBill=costBatch(v,'building',summer,materials);
assert.deepEqual(summerBill.make,{茶屋:1});
assert.deepEqual(summerBill.missing,{木材:18});
assert.equal(summerBill.fee-1500,500);
assert.equal(summerBill.purchase,540);
assert.equal(dimensions(v,summer).shops,2);
assert.equal(dimensions(v,summer).beds,0);
const budget={单手剑:45,弓:10,生活:99};
const picks=[basicSkills,[...basicSkills,...extraSkills],[...basicSkills,...extraSkills,miningSkill]];
assert.deepEqual(picks.map(k=>skillBill(s,k,budget,80).remain),[35,5,-45]);
assert.equal(skillBill(s,[miningSkill,miningSkill],budget,0).remain,-50);
assert.equal(skillBill(s,extraSkills,{},0).remain,-30);
assert.deepEqual(skillBill({sp:[['x','试验','1','未定','',null]]},['x'],{},0).unknown,['未定']);
for(const plan of v.plans) {
  assert(v.figures[plan.fig]);
  if(plan.previous)assert(v.plans.find(p=>p.title===plan.previous));
}
console.log('备料、布局、药学、专用点与通用点、未知价格和循环保护通过。');

// Cross-check the pure portion of the trusted local V2 reader when it exists.
// The standalone site and CI only need the checked-in snapshot and assertions.
const reader=path.join(process.env.AZUMA_GUIDE_SOURCE||defaultSource,'工具','阅读','预算.js');
if(existsSync(reader)) {
  const source=readFileSync(reader,'utf8').split('function blankBatch(')[0];
  const ref=runInNewContext(source+'\n;({costBatch,dimensions,skillBill,examples})',
    {B:structuredClone({...f,...v,...s}),own:Object.hasOwn},{timeout:2000});
  let n=0;
  function check(actual,expected,label) {
    assert.deepEqual(actual,JSON.parse(JSON.stringify(expected)),label);
    n++;
  }
  for(const [kind,db,b] of [['food',f.menu,f],['drug',f.potion,f],['building',v.build,v]]) {
    const verify=(goal,stock={},flags={})=>check(costBatch(b,kind,goal,stock,flags),ref.costBatch(kind,goal,stock,flags),kind+' '+JSON.stringify(goal));
    verify({});
    for(const [,goal,stock] of ref.examples[kind])verify(goal,stock);
    for(const name of Object.keys(db)) {
      const goal={[name]:2};
      verify(goal);
      verify(goal,{[name]:1},{powders:true,flowers:true,soil:true});
    }
  }
  for(const p of v.plans) {
    const prior=v.plans.find(r=>r.title===p.previous)?.goal??{};
    check(costBatch(v,'building',p.goal,prior),ref.costBatch('building',p.goal,prior),p.title);
    for(const flag of [true,false])check(dimensions(v,p.goal,flag),ref.dimensions(p.goal,flag),p.title);
  }
  for(const chosen of [...picks,...s.sp.map(r=>[r[0]])])
    check(skillBill(s,chosen,budget,80),ref.skillBill(chosen,budget,80),chosen.join(','));
  console.log('与离线 V2 阅读版对算通过，共 '+n+' 组。');
} else console.log('独立站点使用内置算例，未运行外部阅读版对算。');
