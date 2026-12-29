import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compile, loadManuscript, original, root, synchronize } from '../scripts/fortunes/import.mjs';
import { evaluateSteps, total } from '../src/lib/fortunes/math.mjs';

const snapshot = JSON.parse(readFileSync(join(root, 'src/data/fortunes/library.json'), 'utf8'));
const model = existsSync(original) ? loadManuscript() : snapshot;
assert.deepEqual(snapshot, model);
const { facts, pages } = model;
assert.equal(synchronize(snapshot), 0);
assert(pages.length >= 250, '首批与后续正文缺失');
assert.equal(pages.filter(p => p.group === 'people' && p.id !== 'pair').length, 67);
assert.equal(pages.filter(p => p.group === 'builds').length, 69);
assert.equal(pages.filter(p => p.group === 'story').length, 80);
assert.equal(facts.battles.length, 62);
assert.equal(facts.sorties.flatMap(r => r.maps).length, 88);
assert.deepEqual([0, 1, 2, 3].map(n => facts.progress.filter(s => s.part === n).length), [2,48,24,6]);
assert.equal(facts.paralogues.length, 9);
assert.equal(facts.dungeons.length, 33);
assert.equal(facts.quests.length, 189);
const scouts = facts.people.flatMap(p => Object.values(p.scout));
assert.equal(scouts.length, 151);
assert.equal(scouts.filter(x => x.extra).length, 128);
const person = key => facts.people.find(p => p.id === key);
assert.deepEqual(person('sofia').scout.theodora, {renown:2, support:1, chapter:5, source:'scout-theodora', extra:null});
assert.equal(person('ninae').scout.leda.renown, 8);
assert.equal(person('ninae').scout.cai.chapter, null);
assert.equal(person('io').scout.dietrich.extra, '800 金');
assert.equal(person('io').scout.leda.extra, '1,500 金');
assert.deepEqual(facts.progress.find(n => n.id === 'p3-shared-05').encounters[1].allies, ['klapka']);
const byId = id => facts.sorties.find(s => s.id === id);
const stage = id => facts.progress.find(s => s.id === id);
assert.deepEqual(stage('p1-cai-07').encounters[0].guests, ['leda','buccar','talimun','ursula']);
assert.deepEqual(stage('p1-leda-08').encounters[0].guests, ['talimun','ursula','cai','tialla']);
assert.deepEqual(stage('p3-shared-05').encounters.map(e=>e.freeSlots),[16,8,16]);
assert.deepEqual(stage('p3-shared-06').encounters.map(e=>e.freeSlots),[16,24]);
assert.equal(stage('p1-dietrich-05').encounters[0].freeSlots,null);
for (const [key, count] of [['cai',8],['dietrich',8],['theodora',9],['leda',8]]) {
  const entry = byId('p2-'+key+'-01');
  assert.equal(entry.battle,'war-1');
  assert.equal(stage(entry.id).encounters[0].freeSlots,count);
  const recruit = byId('p2-'+key+'-03').maps[0].conditional;
  assert.equal(recruit.includes('creek'),['dietrich','leda'].includes(key));
}
const keys = facts.people.map(p => p.id);
assert.deepEqual([...new Set(keys)], keys);
for (const key of ['name', 'jp', 'en']) assert.equal(new Set(facts.people.map(p => p[key])).size, 67);
const scene = id => facts.progress.find(x => x.id === id).encounters[0];
assert.equal(scene('p1-cai-04').freeSlots, 3);
assert.equal(scene('p1-theodora-04').freeSlots, 4);
assert.equal(scene('p2-cai-01').freeSlots, 8);
assert.equal(scene('p2-theodora-01').freeSlots, 9);
assert.deepEqual(scene('p1-cai-04').guests, ['theodora','bonaventure','orchel','diego']);
assert.deepEqual(scene('p1-cai-05').guests, ['dietrich','fabio','anatolia','sha-lan']);
assert.equal(facts.paralogues.find(q => q.person === 'anna').windows.leda, undefined);
console.log('名册、视角、外传与快照校验通过');

for (const w of facts.weapons) {
  const steps = w.tiers;
  assert.deepEqual([0, 1, 2, 3].map(i => total(steps, 0, i).gold), [0, 1500, 3500, 6500]);
  assert.deepEqual([1,2,3].map(i => total(steps, i-1, i).gold), [1500, 2000, 3000]);
  assert.throws(() => total(steps, 2, 1), /强化范围/);
  assert.equal(total(steps, 3, 3).costs.length, 0);
  if (w.number === 7) {
    assert.deepEqual(total(steps, 1, 2), {gold: 2000, costs: ['雷石 ×5']});
    assert.deepEqual(steps.map(t => t.durability), [5,5,10,15]);
  }
  if (w.number === 11) assert.equal(steps[3].range, '2～3');
}
for (const goal of facts.recruitment) {
  const steps = goal.conditions;
  const all = new Set(steps.map(s => s.id));
  assert.equal(evaluateSteps(steps, all).done.size, all.size);
  for (const step of steps) {
    const subset = new Set(all);
    subset.delete(step.id);
    assert(!evaluateSteps(steps, subset).done.has('roster'), goal.id + '/' + step.id);
  }
  if (goal.id === 'aurora') {
    const state = evaluateSteps(steps, new Set(['main','request','roster']));
    assert.deepEqual([...state.done], ['main']);
    assert(!state.allowed.has('request'));
    const done = evaluateSteps(steps, new Set(['main','rescue','clear']));
    assert(done.allowed.has('request') && !done.allowed.has('final'));
  } else assert(!all.has('clear') && !all.has('rescue'));
}
console.log('四件武器的边际与累计成本、四人前置的每个撤销场景通过');

const scratch = mkdtempSync(join(tmpdir(), 'fortunes-import-'));
try {
  const output = compile(model);
  assert.equal(synchronize(model, scratch, false), output.size);
  const snapshotPath = join(scratch, 'src/data/fortunes/library.json');
  const baseline = readFileSync(snapshotPath);
  let failures = 0;
  function rejects(change, error) {
    failures++;
    const edited = structuredClone(model);
    change(edited);
    assert.throws(() => synchronize(edited, scratch, false), error);
    assert.deepEqual(readFileSync(snapshotPath), baseline);
  }
  rejects(m => m.facts.people.push(m.facts.people[0]), /重复 ID/);
  rejects(m => m.pages[0].body = '## 只剩标题', /空白/);
  rejects(m => m.pages[0].title = '这一步怎么做？', /陈述式/);
  rejects(m => m.pages[0].body += '\n## 能否转职', /陈述式/);
  rejects(m => m.pages[0].body += '\n## 谁先试这把斧', /陈述式/);
  rejects(m => m.pages[0].title = '试作品适合哪位同伴', /陈述式/);
  rejects(m => m.facts.weapons[0].tiers[2].gold = 3500, /累计费用/);
  rejects(m => m.facts.weapons[0].repair.upgraded = 500, /维修依据/);
  rejects(m => m.facts.people[0].scout.cai.source = 'scout-leda', /挖角视角/);
  rejects(m => delete m.facts.progress.find(n => n.id === 'p3-shared-04').operation, /破门和整备/);
  rejects(m => m.pages[0].sources.push('gone'), /未知引用/);
  rejects(m => m.pages[0].terms.push('unknown'), /术语.*未知引用/);
  rejects(m => m.pages[0].body += '\n[失效](@none)', /未知正文目标/);
  rejects(m => m.facts.progress[0].encounters[0].fixed.push('invalid'), /出击成员/);
  rejects(m => m.facts.recruitment[0].conditions[0].needs = ['final'], /条件环路/);
  rejects(m => m.facts.recruitment[0].permissions.training = true, /不允许经验/);
  rejects(m => m.facts.weapons[0].owner = 'leda', /主角不匹配/);
  rejects(m => m.facts.weapons[0].tiers[2].gold = -500, /强化段错误/);
  rejects(m => m.facts.battles[0].after='先另存一份。', /prologue-1.*只有一份存档/);
  const picks = (m,id) => m.facts.sorties.find(s=>s.id===id).maps[0];
  rejects(m => picks(m,'p1-cai-07').crew[0]='buccar',/p1-cai-07.*重复引用/);
  rejects(m => picks(m,'p1-cai-05').crew[0]='ultand', /p1-cai-05.*尚未到场/);
  rejects(m => picks(m,'p1-leda-09').crew.push('buccar'), /p1-leda-09.*重复引用/);
  rejects(m => picks(m,'p1-dietrich-05').crew.push('olympia'), /p1-dietrich-05.*席位/);
  rejects(m => picks(m,'p2-cai-03').conditional.push('creek') && picks(m,'p2-cai-03').fills.pop(), /p2-cai-03.*战争篇加入顺序/);
  rejects(m => m.facts.battles.find(b=>b.id==='salvation-5').goals.pop(), /p3-shared-05.*连战/);
  rejects(m => m.facts.battles.find(b=>b.id==='dietrich-8').search=160, /出海搜索/);
  rejects(m => m.facts.sorties.find(s=>s.id==='p3-shared-02').plans.pop(), /单线、多线/);
  rejects(m => m.facts.loadouts[0].gear[0]='arm-3',/loadouts\/build-cai 装备科目/);
  rejects(m => m.facts.loadouts[0].mate='cai',/loadouts\/build-cai 搭档/);
  rejects(m => m.facts.loadouts[1].alternatives[0]='未学会的战技',/loadouts\/build-cai-white 未确认可用/);
  rejects(m => m.facts.reviews[0].affected.push('unknown-battle'),/R01.*未知引用/);
  rejects(m => m.facts.transfer[2].fields.pop(), /replay R06 继承项目/);
  rejects(m => m.facts.transfer[7].fields[1][1]='', /fusion R06 缺具体对照/);
  rejects(m => m.facts.secretShop.boon='boon-15', /salvation-shop 错用/);
  rejects(m => m.facts.secretShop.price=21000, /salvation-shop 单件原价/);
  rejects(m => m.facts.secretShop.items[3]=m.facts.secretShop.items[2], /salvation-shop 重复库存/);
  rejects(m => m.facts.temples.reverse()[0].grace='grace-2', /temples 重复/);
  rejects(m => [m.facts.temples[1].job,m.facts.temples[0].job]=[m.facts.temples[0].job,m.facts.temples[1].job], /auroras-temple 兵种/);
  rejects(m => m.facts.recruitment.find(r=>r.id==='anna').permissions.changeClass=false, /info2 安娜/);
  rejects(m => m.facts.lateSeats[0].seats[1]=m.facts.lateSeats[1].seats[1], /salvation-6 第 2 战重复/);
  rejects(m => m.facts.boons.find(v=>v.id==='boon-16').steps[1].benefit='25%', /boon-16 折扣/);
  assert.equal(synchronize(model, scratch), 0);
  // Simulate a failed file replacement *after* a modified MDX page has been written.
  const failing = structuredClone(model);
  failing.pages[0].summary += ' 临时变化。';
  const temp = join(scratch, 'src/data/fortunes/catalog.json.fw-tmp-' + process.pid);
  mkdirSync(temp);
  assert.throws(() => synchronize(failing, scratch, false));
  assert.equal(synchronize(model, scratch), 0);
  console.log(failures+' 组错误原稿已拒绝，模拟写入失败后逐文件复核通过');
} finally {
  rmSync(scratch, { force: true, recursive: true });
}
