import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { roleRoster, roles, shortlist } from '../src/lib/houses-roles.mjs';
import { deployment } from '../src/lib/houses-enlist.mjs';
import { progress, finalChapters } from '../src/lib/houses.mjs';

const {panels} = JSON.parse(readFileSync('src/data/houses-guide.json'));
const roster = roleRoster(panels);
assert.equal(roster.length,40);
const jobs = Object.keys(roles);
assert.deepEqual(jobs.map(job=>roster.filter(p=>p.entries.some(e=>e.role===job)).length),[9,11,12,12,8,9]);
for (const p of roster) {
  assert(p.entries.length,p.id);
  assert.equal(new Set(p.entries.map(e=>e.role)).size,p.entries.length);
  for (const e of p.entries) {
    assert(roles[e.role] && e.reason && e.facet);
    if (!e.move) continue;
    const s=panels[p.id].learned.groups.flatMap(g=>g.skills).find(x=>x.name===e.move);
    assert.equal(e.rank,s.subject+' '+s.level);
  }
}
const query = str=>progress(new URLSearchParams(str));
const result = (job,q,facet)=>shortlist(roster,query(q),job,facet);
const ids = rows=>rows.map(r=>r.person.id);
assert.deepEqual(ids(result('bow','chapter=7&house=gd','贴身连射').out),['cyril']);
assert.deepEqual(ids(result('bow','chapter=8&house=gd','贴身连射').check),['cyril']);
assert(ids(result('guard','chapter=13&route=cf').ready).includes('jeritza'));
assert.deepEqual(ids(result('guard','chapter=16&route=am').reinforcement),['dedue']);
assert.equal(result('move','chapter=13&route=am','传送').out.length,3);
assert.equal(result('move','chapter=13&route=am&dlc=1','传送').out.length,4);
assert(result('move','','传送').unknown.every(p=>!p.field));
let cases=0;
for (const [route,last] of Object.entries(finalChapters)) for (let n=0;n<=last;n++) for (const dlc of [0,1]) {
  const state=query('route='+route+'&chapter='+n+'&dlc='+dlc);
  for (const job of jobs) {
    const groups=shortlist(roster,state,job);
    const pool=roster.filter(p=>p.entries.some(e=>e.role===job));
    assert.equal(Object.values(groups).flat().length,pool.length);
    for (const p of pool) {
      const expected=deployment(panels.recruitment.profiles.find(x=>x.id===p.id),state);
      const key=p.paid && !dlc ? 'excluded' : expected.code;
      assert(ids(groups[key]).includes(p.id),[p.id,job,route,n,key].join('/'));
      cases++;
    }
  }
}
console.log('6 岗、40 人、61 条依据、'+cases+' 次路线与版本出击判断通过');
