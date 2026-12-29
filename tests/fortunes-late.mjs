import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { combatWear, parseActions, spendInOrder } from '../src/lib/fortunes/wear.mjs';
import { lateParty } from '../src/lib/fortunes/party.mjs';
import { shoppingList } from '../src/lib/fortunes/shop.mjs';
import { mergeStat, reserveForMerges } from '../src/lib/fortunes/transfer.mjs';
import { balance, purchase, templeBudget, templePayment } from '../src/lib/fortunes/world.mjs';

const {facts:f}=JSON.parse(readFileSync(new URL('../src/data/fortunes/library.json',import.meta.url),'utf8'));
const by=(rows,id)=>rows.find(x=>x.id===id);
const shop=f.secretShop;
const steps=by(f.boons,shop.boon).steps;
for (let tier=0;tier<=3;tier++) {
  const price=[20000,18000,16000,14000][tier];
  const plan = purchase(steps,0,tier,Math.max(0,tier-1));
  assert.equal(plan.cost, tier*300);
  assert(!plan.locked);
  if (tier>=2) assert(purchase(steps,0,tier,tier-2).locked);
  for (let count=0; count<=6; count++) {
    for(const margin of [-1,0,1]) {
      const wallet=price*count+500+margin;
      const bill=shoppingList(shop.price,count,tier*10,wallet,500);
      assert.deepEqual(bill,{unit:price,total:price*count,saved:(shop.price-price)*count,needed:wallet-margin,balance:margin});
    }
  }
}
for (const args of [[NaN,1,0],[0,6,0],[20000,-1,10],[20000,7,10],[20000,1.5,0],[20000,3,15],[20000,6,0,100,-1],[20000,6,0,-500]]) {
  assert.equal(shoppingList(...args),null);
}
assert.equal(shoppingList(shop.price,6,30).balance,null);
assert.equal(mergeStat(39,3,41,6).shown,39);
assert.deepEqual(mergeStat(39,3,41,-1,44),{currentBase:36,incomingBase:42,gross:45,shown:44,gain:5});
for (const numbers of [[1,2,4,1],[39,3,41,1,38],[-1,0,1,0],[31,0,2.5,4],[0,NaN,0,0],[3,0,2,0,0]]) {
  assert.equal(mergeStat(...numbers),null);
}
assert.equal(reserveForMerges(-1,0),null);
assert.equal(reserveForMerges(Number.MAX_SAFE_INTEGER,0),null);
const paid = reserveForMerges(2,100);
assert.deepEqual(paid,{cost:600,reserved:700});
assert.equal(balance([purchase(steps,1,3,2)],1250,paid.reserved).needed,50);

const pending = f.temples.map(t=>({
  restore:by(f.rebuild,t.restore),
  request:t.request?templePayment(by(f.quests,t.request)):null,plan:'both',
}));
const three = pending.filter((r,i)=>f.temples[i].person);
const example=templeBudget(three);
assert.deepEqual([example.gold,example.points,example.count,example.costs.length],[45000,900,6,3]);
assert.equal(shoppingList(shop.price,3,30,example.gold,3500).balance,-500);
assert.deepEqual(templeBudget([...pending,...pending]),templeBudget(pending));
assert.equal(templeBudget(pending).gold,95000);
let plans=0;
for (let variant=0;variant<2*4**6;variant++) {
  let code=variant,restores=0,requests=0;
  const draft=pending.map(r=>{
    const mode=code%4;
    code=Math.floor(code/4);
    if(mode&1) restores++;
    if(mode&2) requests++;
    return {...r,plan:['none','restore','request','both'][mode]};
  });
  const calc=templeBudget(draft);
  assert.equal(calc.gold,restores*5000+requests*10000);
  assert.equal(calc.points,restores*200+requests*100);
  assert.equal(calc.count,restores+requests);
  assert.equal(calc.costs.length,restores);
  plans++;
}
const stage=by(f.progress,'p3-shared-06');
for(const [i,m] of by(f.sorties,stage.id).maps.entries()) {
  const {fixed,freeSlots}=stage.encounters[i];
  const e={crew:[...fixed,...m.crew],roles:[...m.fills,...m.extraRoles],limit:fixed.length+freeSlots};
  for (let mask=0;mask<16;mask++) {
    const picks = f.lateSeats.filter((r,k)=>mask & (1<<k)).map(r=>r.id);
    const a=lateParty(e,f.lateSeats,picks,i);
    assert.equal(a.swaps.length,picks.length);
    assert.equal(a.open.length+a.occupied.length,[17,25][i]);
    assert.equal(a.occupied.length,new Set(a.occupied).size);
    assert.deepEqual(lateParty(e,f.lateSeats,[...picks,...picks],i),a);
  }
  assert.equal(lateParty(e,f.lateSeats,['unknown'],i),null);
}
console.log('通过 9 类继承的计算边界、84 组备款、'+plans+' 组主殿待办、32 组终盘席位与重复选择检查');

for(let d=0;d<=99;d++) for(let c=1;c<=12;c++){
  const {safe,uses,left}=combatWear(d,c);
  assert(uses === Math.ceil(d/c));
  assert(uses === (d ? safe+1:0));
  assert(left>=0 && left<=c);
  assert(uses*c>=d && (!d || (uses-1)*c<d));
  if(uses<=12 && uses) assert.equal(spendInOrder(d,Array(uses).fill(c)).remaining,0);
}
assert.deepEqual(combatWear(5,2),{uses:3,safe:2,left:1});
assert.deepEqual(spendInOrder(5,parseActions('２、2，４')),{done:3,missed:0,trail:[5,3,1,0],remaining:0});
assert.deepEqual(spendInOrder(5,parseActions('4 2 2')),{done:2,missed:1,trail:[5,1,0],remaining:0});
for(const s of ['','2 0 4','1 -1','2.5','2次','2 '.repeat(13),'1e2','1000'])assert.equal(spendInOrder(5,parseActions(s)),null);
for(const pair of [[1,0],[1,-1],[-1,1],[0.5,1],[1,2.5],[NaN,1],[1,Infinity],[1000,1]])assert.equal(combatWear(...pair),null);
console.log('1,200 组战技耐久、最后一次发动、出手顺序和错误输入通过');
