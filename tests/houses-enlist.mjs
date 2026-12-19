import assert from 'node:assert/strict';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
import { progress, finalChapters } from '../src/lib/houses.mjs';
import { trial, deployment, enlistment, skillRanks } from '../src/lib/houses-enlist.mjs';

const source = importHouses();
const { recruitment, routes } = housesSnapshot(source).panels;
const people = recruitment.profiles;
const person = id => people.find(p => p.id === id);
const at = (route, chapter, paid=true) => progress(new URLSearchParams({ route, chapter, dlc:paid?'1':'0' }));
const be = chapter => progress(new URLSearchParams({ house:'be', chapter }));
const rule = (name,state,values={}) => trial(person(name),state,values);
const field = (name,state) => deployment(person(name),state);
assert.equal(people.length,40);
assert.equal(people.filter(p=>p.paid).length,5);
assert.equal(people.filter(p=>p.limits.length).length,25);

const ranks = { D:['D','D','D','E+','E+'], C:['C','C','D+','D','E+'], B:['B','C+','C','D+','D'], 'B+':['B+','B','C+','D+','D+'] };
let cases = 0;
for (const p of people.filter(p=>p.attribute)) {
  const state = p.id === 'alois' ? be(11) : at(p.school === 'bl' ? 'vw' : 'am',10);
  assert.equal(enlistment(p,state).code,'invite',p.id);
  assert.deepEqual(p.limits.map(l=>l.grade),['无','C','C+','B','B+','A']);
  for (const [i,l] of p.limits.entries()) {
    const input = { grade:l.grade, sex:'male', inherited:true, rank:l.rank, amount:l.need };
    if (i === 5) {
      assert.equal(trial(p,state,{...input,inherited:false}).code,'locked');
      assert.equal(trial(p,state,{...input,amount:'',rank:''}).code,'met');
    } else {
      assert.equal(l.need,p.limits[0].need * (5-i) / 5);
      assert.equal(trial(p,state,{...input,amount:''}).code,'missing');
      assert.equal(trial(p,state,{...input,amount:l.need-1}).code,'short');
      assert.equal(trial(p,state,{...input,amount:l.need+1}).code,'met');
      assert.equal(trial(p,state,input).code,'met');
      if (p.subject) {
        assert.equal(l.rank,ranks[p.limits[0].rank][i]);
        assert.equal(trial(p,state,{...input,rank:skillRanks[skillRanks.indexOf(l.rank)-1]}).code,'short');
      }
    }
    cases++;
  }
}
const alois = person('alois');
assert.deepEqual(alois.limits.map(l=>l.need),[15,12,9,6,3,0]);
assert.match(rule('alois',be(11),{amount:12}).title,/还差 3 级/);
assert.equal(rule('alois',be(11),{amount:12,grade:'C'}).code,'met');
assert.equal(rule('alois',be(11),{amount:9,grade:'C+'}).code,'met');
for (const amount of [0,-1,2.5,'1e2','+12',102,'abc']) assert.equal(rule('alois',be(11),{amount}).code,'invalid');
assert.equal(rule('alois',be(10),{amount:99}).code,'closed');
assert.equal(rule('alois',be(12),{amount:99}).code,'expired');
assert.equal(rule('alois',at('cf',18),{grade:'A',inherited:true}).code,'expired');
assert.equal(rule('hilda',be(11)).code,'closed');
assert.doesNotMatch(rule('hilda',be(11)).note,/银雪|红花/);
assert.equal(rule('hilda',be(12)).code,'choose');
const hilda = {grade:'C+',amount:18,rank:'D+'};
assert.equal(rule('hilda',at('ss',12),hilda).code,'met');
assert.equal(rule('hilda',at('cf',12),hilda).code,'closed');
assert.equal(rule('hilda',at('vw',12),hilda).code,'home');
assert.equal(rule('hilda',at('am',8),{...hilda,rank:'D'}).code,'short');
assert.equal(rule('sylvain',be(3),{sex:'female'}).code,'met');
assert.equal(rule('sylvain',be(3),{sex:'male',amount:24,rank:'C'}).code,'short');
assert.equal(rule('sylvain',be(3),{}).code,'missing');
assert.match(rule('lysithea',be(8),{grade:'B',amount:2,rank:'D'}).note,/机会主动转班/);
assert.doesNotMatch(rule('alois',be(11),{grade:'B',amount:2}).note,/转班/);
for (const id of ['ferdinand','caspar','leonie']) assert.equal(rule(id,at('am',9),{grade:'B',rank:'A',amount:30}).code,'locked');
assert.equal(rule('leonie',at('am',10),{grade:'B',rank:'D',amount:6}).code,'met');
for (const [id,chapter] of [['constance',2],['balthus',4],['hapi',5],['yuri',6]]) {
  assert.equal(rule(id,at('vw',2,false),{side:chapter}).code,'closed');
  assert.equal(rule(id,at('vw',2),{side:chapter-1}).code,'short');
  assert.equal(rule(id,at('vw',2),{side:chapter}).code,'met');
}
assert.equal(rule('anna',at('am',15)).code,'free');
assert.equal(rule('anna',at('ss',13)).code,'rest');
assert.equal(rule('jeritza',at('cf',13,false)).code,'auto');
assert.equal(rule('jeritza',at('ss',13,false)).code,'closed');
assert.equal(rule('catherine',at('ss',12)).code,'auto');
assert.equal(rule('seteth',at('am',12)).code,'conditional');
assert.equal(rule('seteth',at('ss',12)).code,'auto');
assert.equal(rule('lysithea',at('cf',14)).code,'conditional');
assert.equal(rule('shamir',at('ss',12)).code,'auto');
assert.equal(rule('shamir',at('cf',12)).code,'expired');
assert.equal(enlistment(person('shamir'),at('am',12)).code,'invite');
assert.equal(rule('shamir',at('am',12)).code,'missing');
assert.equal(rule('flayn',at('cf',12)).code,'closed');
assert.equal(rule('edelgard',at('ss',12)).code,'closed');
assert.equal(rule('dedue',at('am',15)).code,'away');
assert.equal(rule('dedue',at('am',16)).code,'reinforcement');
assert.equal(rule('dedue',at('am',17)).code,'conditional');

for (const [id,route,end] of [['ashe','ss',15],['ashe','vw',15],['lorenz','ss',16],['lorenz','am',16]]) {
  assert.equal(field(id,at(route,end)).code,'out');
  assert.equal(field(id,at(route,end+1)).code,'check');
}
for (const id of ['shamir','cyril','catherine']) assert.equal(field(id,at('am',7)).code,'out');
for (const id of ['flayn','anna','yuri']) assert.notEqual(field(id,at('am',7)).code,'out');
for (const id of ['hubert','edelgard']) assert.equal(field(id,be(11)).code,'out');
assert.equal(field('dimitri',at('am',6)).code,'out');
assert.equal(field('ashe',at('am',13)).code,'fixed');
assert.equal(field('shamir',at('am',13)).code,'out');
for (const r of routes.routes) {
  const ids = r.fixed.flatMap(w=>w.members);
  for (const p of people) {
    for (let n=0;n<=finalChapters[r.id];n++) {
      const state=at(r.id,n);
      const result=deployment(p,state);
      assert(result.title && result.note && !result.note.includes('undefined'));
      if (n === 13 && ids.length) assert.equal(result.code === 'fixed',ids.includes(p.id === 'byleth'?'主角':p.name));
    }
  }
}
const original = source.index.support.tables[0].rows[1].cells;
original[3] = '？';
assert.throws(()=>housesSnapshot(source),/支援折算/);
original[3] = 'C';
const table = source.pages['reference/recruitment/'].sections.find(s=>s.title.startsWith('11.1.4')).tables[0];
const officer = table.rows.find(r=>r.cells[0].includes('#alois'));
officer.cells[1]='仅 11～12 挖';
assert.throws(()=>housesSnapshot(source),/招募时段/);
console.log(cases + ' 组门槛、40 人四线路线与出击、免费更新、扩展票及错误原稿定位通过');
