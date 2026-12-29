import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { day, compareDate, agenda, includeDate, overlap } from '../src/lib/fortunes/schedule.mjs';

const { facts } = JSON.parse(readFileSync(new URL('../src/data/fortunes/library.json',import.meta.url),'utf8'));
const { quests, paralogues } = facts;
// Only use a non-leap reference year in the test oracle. Production uses game dates.
const shift = (day,offset) => {
  const [m,d] = day.split('/').map(Number);
  const t = new Date(Date.UTC(2001,m-1,d+offset));
  return (t.getUTCMonth()+1) + '/' + t.getUTCDate();
};
let deadlines=0, starts=0;
function boundary(end,key) {
  if (!end) return;
  assert.deepEqual([-1,0,1].map(i=>compareDate(shift(end,i),end)),['before','today','after'],key);
  deadlines++;
}
for (const q of quests) for (const p of q.periods) {
  const k = q.id + '-' + p.stage;
  boundary(p.acceptBy,k);
  boundary(p.finish,k);
  if (p.acceptBy) {
    assert.deepEqual([-1,0,1].map(i=>agenda(shift(p.acceptBy,i),[[null,p.acceptBy]],p.finish).status),
      ['check','check','past'],k);
    assert(!agenda(shift(p.acceptBy,-3),[[null,p.acceptBy]]).urgent,k);
  } else assert.equal(agenda('11/12',[[null,null]]).status,'unknown',k);
}
for (const x of paralogues) for (const t of x.periods) {
  const k = x.id+'-'+t.route;
  for (const [a,b] of t.pickup) {
    starts++;
    boundary(b,k);
    assert.equal(agenda(shift(a,-1),t.pickup).status,'later',k);
    assert.equal(agenda(a,t.pickup).status,'check',k);
    assert.equal(agenda(b,t.pickup).status,'check',k);
    assert(overlap(a+'～'+a,t.pickup),k);
    assert(!overlap(shift(a,-1),t.pickup),k);
    assert.equal(agenda(shift(b,1),t.pickup).status,b===t.pickup.at(-1)[1]?'past':'later',k);
  }
  boundary(t.finish,k+'办完');
  if (t.check!==t.pickup.at(-1)[1]) {
    boundary(t.check,k+'异记');
    assert.equal(agenda(shift(t.check,1),t.pickup,t.finish,t.check).status,'verify',k);
  }
}
assert.equal(starts,26);
assert.equal(day('09/17'),day('9月17日'));
assert.equal(day('12/31'),365);
for(const invalid of ['','-1/1','1/0','13/1','2/29','2/31','12/32','3.15x',null,undefined]) {
  assert.equal(day(invalid),null);
  assert.equal(compareDate(invalid,'2/3'),'unknown');
}
assert.equal(agenda('9/23',[['9/17','9/22'],['10/1','10/10']]).hint,'下段 10/1 起查接取');
assert(includeDate(agenda('10/23',[['10/16','10/21']],'10/24'),'urgent'));
assert.equal(agenda('10/25',[['10/16','10/21']],'10/24').urgent,false);
const quest = (name,route) => quests.filter(q=>q.name===name).flatMap(q=>q.periods).find(t=>t.stage.includes('-'+route+'-'));
assert.equal(quest('西洛可的要求','cai').target,'秘奥祭坛');
assert.equal(quest('西洛可的要求','theodora').target,'亚特拉山顶');
assert.equal(quest('舞者的继承人','leda').stage,'p1-leda-09');
assert.equal(quest('舞者的继承人','cai'),undefined);
assert.equal(quest('重要的发夹','cai').finish,'2/28');
console.log('万紫千红 · 日期核对通过 ·',deadlines,'个期限 × 前一日 / 当天 / 次日 ·',starts,'段外传 · 跨月、多段和未知值');
