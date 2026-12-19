import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { roleRoster } from '../src/lib/houses-roles.mjs';
import { arrange, missions, cleanLineup, editLineup } from '../src/lib/houses-team.mjs';
import { progress } from '../src/lib/houses.mjs';

const {panels}=JSON.parse(readFileSync('src/data/houses-guide.json'));
const book=missions(panels), people=roleRoster(panels);
const ids=people.map(p=>p.id);
const empty={order:[],reserve:[]};
const plan=(route,n,lineup=empty,paid=0)=>arrange(people,book,
  progress(new URLSearchParams({route,chapter:String(n),dlc:String(paid)})),lineup);
const limits={
  cf:[11,11,11,11,10,12],
  ss:[0,10,9,9,10,10,10,11,12],
  am:[0,11,10,10,10,12,11,10,12,12],
  vw:[0,11,10,10,10,11,11,11,12,12],
};
const roster={order:ids,reserve:[]};
assert.equal(Object.entries(book).filter(([key,m])=>/^(am|cf|ss|vw)/.test(key) && m.limit>0).length,32);
const opening=house=>arrange(people,book,progress(new URLSearchParams({house,chapter:'1'})),
  {order:['leonie','ignatz','marianne','hilda'],reserve:[]});
assert.deepEqual(opening('gd').active,['byleth','claude','leonie','ignatz','marianne']);
assert.deepEqual(opening('gd').overflow,['hilda']);
assert.equal(opening('gd').limit,5);
assert.equal(opening('be').limit,null);
assert.equal(opening('bl').limit,null);
for (const [route,counts] of Object.entries(limits)) {
  for (const [i,limit] of counts.entries()) for (const paid of [0,1]) {
    const t=plan(route,13+i,roster,paid);
    assert.equal(t.limit,limit);
    assert.equal(t.free,0);
    assert.equal(new Set([...t.active,...t.joining,...t.unavailable,...t.overflow]).size,40);
    assert(t.active.every(id=>!['out','reinforcement'].includes(t.fields[id].code)));
    if (!paid) assert(!t.active.some(id=>people.find(p=>p.id===id).paid));
    if (!limit) {
      assert.equal(t.waves.length,3);
      assert.equal(t.fixed.length,route==='ss'?8:9);
      assert(t.fixed.every(id=>t.fields[id].code==='fixed'));
      assert.equal(t.starters.length,0);
      assert.equal(t.overflow.length,0);
      continue;
    }
    assert.equal(t.active.length,limit);
    assert.deepEqual(t.required,['byleth',...({cf:['edelgard'],ss:[],am:['dimitri'],vw:['claude']})[route]]);
  }
}
assert.equal(plan('am',12).limit,null);
assert.deepEqual(plan('am',16).joining,['dedue']);
assert(!plan('am',15).joining.includes('dedue'));
const draft=cleanLineup({order:['ashe','ashe','missing','leonie'],reserve:['ashe','shamir','shamir']},ids);
assert.deepEqual(draft,{order:['ashe','leonie'],reserve:['shamir']});
assert.equal(editLineup(draft,'ashe','add'),draft);
assert.equal(plan('am',16,draft).free,6);
assert.deepEqual(plan('am',16,editLineup(draft,'ashe','bench')).reserve,['shamir','ashe']);
assert.deepEqual(plan('am',16,editLineup(draft,'shamir','promote')).starters,['shamir','ashe','leonie']);
assert.deepEqual(plan('am',16,editLineup(draft,'ashe','remove')).starters,['leonie']);
assert.deepEqual(plan('am',13,draft).unavailable,['leonie','shamir']);
assert.equal(plan('am',16,{order:['dedue'],reserve:[]}).free,8);
assert(!plan('am',16,draft).gaps.includes('bow'));
console.log('金鹿首战 5 人、战争篇 32 个部署上限、3 组固定到场、四线双版本、必上、候补、离队与战中归队通过');
