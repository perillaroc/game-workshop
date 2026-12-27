import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import data from '../src/data/octopath-handbook.json' with { type: 'json' };
import { buildBook, capabilities, kitId, masteryName } from '../src/lib/octopath-builds.ts';

const book = buildBook(data);
const teams = [...book.teams.values()];
const original = teams.filter(t => t.table);
assert.equal(original.length, 7);
assert.equal(original.reduce((n, t) => n + t.original.size, 0), 56);
assert.equal(book.teams.get('1.5.9').table, undefined);
assert.match(book.teams.get('1.2.3').original.get('c03').gear, /狼弓/);
assert.deepEqual(book.teams.get('1.7.1').original.get('thief').passive, ['战斗后恢复（赶路）']);
assert.equal(teams.flatMap(t => t.alternatives).length, 5);
assert.equal(teams.find(t => t.formation.number === '1.5.4').alternatives[0].people[1].name, '亚芬');
const pairs = new Map(Object.values(data.sections).filter(s => s.type === 'pair-guide').map(s => [s.href, s]));
assert.equal(pairs.size, 19);
const usedPairs = new Set();
for (const { formation: f, members, alternatives, plan } of teams) {
  assert.equal(f.columns.length, 4);
  assert.equal(f.pairGuides.length, 4);
  for (const [i, column] of f.columns.entries()) {
    const assigned = members.filter(m => m.column === i + 1);
    assert.deepEqual(assigned.map(m => m.identity), column.filter(Boolean).map(m => m.identity));
    for (const m of assigned) {
      assert.equal(m.partner?.identity, assigned.find(other => other !== m)?.identity);
      assert.ok(m.swap.trim());
    }
    const url = f.pairGuides[i];
    if (!url) continue;
    const pair = pairs.get(url);
    assert.ok(pair, url);
    assert.equal(assigned.length, 2);
    for (const m of assigned) assert.ok(pair.title.includes(m.name), f.number + ' ' + pair.title);
    usedPairs.add(url);
  }
  for (const v of alternatives) {
    assert.ok(v.note.trim() && v.condition.trim());
    assert.equal(v.people.length, 2);
    assert.ok(v.targets.some(t => t.formation === f.id));
  }
  if (plan.action.some(a => a.label.includes('玩家记录'))) assert.ok(plan.record, f.number);
}
assert.equal(usedPairs.size, pairs.size);
assert.equal(teams.filter(t => t.plan.record).length, 10);
assert.match(data.sections['1.5.4.1'].markdown, /SP 恢复道具.*缺 BP 时才用石榴/);
assert.match(book.teams.get('1.8.4').plan.action[1].text, /第二轮起第三列才能换赛卢克/);
assert.deepEqual(buildBook(data), book);

const sample = number => ({
  number, entry: '门槛', action: [{ label: '准备', text: '行动' }], resources: ['首件'], reserve: '交接',
  members: book.teams.get(number).formation.columns.flat().filter(Boolean).reverse().map(m => ({
    actor: m.identity, role: '职责', jp: '学习', slots: '沿用', change: '装备取舍', swap: '换前',
    ...(!book.teams.get(number).table && { skills: '自有', support: '已学', gear: '旧武器', active: [], passive: [] }),
  })),
});
const notes = { teams: [sample('1.2.3'), sample('1.1.1')], routes: [], variants: [] };
const check = buildBook(data, notes);
const stia = check.teams.get('1.2.3').members.find(m => m.identity === 'c02');
assert.equal(stia.column, 4);
assert.equal(stia.partner.name, '弗恩');
assert.match(stia.support, /黄金绿叶/);
assert.ok(stia.href.endsWith('#' + kitId('1.2.3', 'c02')));
assert.equal(check.teams.get('1.1.1').members.length, 4);
assert.ok(check.teams.get('1.1.1').members.every(m => !m.partner));
assert.ok(!check.teams.get('1.4.1').members.length);
const invalid = (mutate, pattern) => {
  const edit = structuredClone(notes);
  mutate(edit, edit.teams[1].members.find(m => m.actor === 'c02'));
  assert.throws(() => buildBook(data, edit), pattern);
};
invalid(n => n.teams.push(sample('1.1.1')), /重复/);
invalid(n => n.teams[1].record = '未经引用的玩家记录', /缺少出处/);
invalid(n => n.teams[0].members.pop(), /人数/);
invalid((_, m) => m.actor = 'c24', /缺少开战配置/);
invalid((_, m) => m.active = ['BP传递'], /重复自有战技/);
invalid((_, m) => m.active = ['战斗后恢复'], /类别或出处/);
invalid((_, m) => m.passive = ['顺便恢复'], /重复自有支援/);
invalid((_, m) => m.active = ['箭雨'], /无法使用弓技/);
invalid((_, m) => m.gear = '历战之书', /无法装备/);
invalid((n, m) => {
  m.gear = '历战之斧';
  n.teams[1].members.find(s => s.actor === 'c03').gear = m.gear;
}, /稀有装备重复分配/);
invalid((n, m) => {
  m.active = ['格挡'];
  n.teams[1].members.find(s => s.actor === 'c03').active = ['格挡（可选）'];
}, /同队精粹需标出/);
invalid((_, m) => m.active = ['格挡（第二枚）'], /缺少首枚优先人选/);
invalid((_, m) => m.passive = ['战斗后恢复', '战斗后恢复（赶路）'], /重复/);
invalid((_, m) => m.active = ['紧急回避', '格挡', '稍作休息', '治疗'], /超限/);
invalid(n => n.variants.push({ number: '1.5.4', members: ['c24'], note: '错误的替补关系' }), /未登记/);
const isla = book.profiles.get('c33');
assert.deepEqual(isla.give, []);
assert.match(isla.noMastery, /不能制成精粹/);
invalid(n => n.routes.push({ ...isla, noMastery: '' }), /制作说明/);
invalid(n => n.routes.push({ ...isla, give: [{ name: '彗星魔法', why: '错误来源' }] }), /无法制作/);
const wrongGift = (id, name, message) => invalid(n =>
  n.routes.push({ ...book.profiles.get(id), give: [{ name, why: '错误的制作人' }] }), message);
wrongGift('c20', 'BP传递', /无法制作/);
wrongGift('c09', '接二连三', /不在可制来源/);
wrongGift('c23', '强化回合数增加（予）', /不在可制来源/);
wrongGift('c11', '伴舞', /缺少可制作依据/);
wrongGift('c10', '不存在的支援', /不能制作其他人/);
wrongGift('merchant', '三刃', /不能制作其他人/);
assert.deepEqual(book.profiles.get('c16').learn[0].name, '复活处理');
assert.deepEqual(book.profiles.get('c10').learn[0].name, '恢复魔法');
const seats = teams.flatMap(t => t.members);
assert.equal(Object.keys(capabilities).length, 43);
assert.equal(Object.values(capabilities).flatMap(c => c.support).length, 172);
assert.deepEqual(capabilities.c02.weapons, ['斧', '短剑']);
assert.deepEqual(capabilities.c27.weapons, ['短剑']);
assert.deepEqual(capabilities.c33.weapons, ['书']);
for (const [number, count, holdings] of [['6.3.1', 213, 301], ['6.3.2', 93, 172]]) {
  const lines = data.sections[number].markdown.split('\n').filter(line => line.startsWith('| ') && line.includes(']('));
  assert.equal(lines.length, count);
  assert.equal(lines.reduce((n, line) => n + line.split('|')[2].split('、').length, 0), holdings);
}
const duplicateSupport = structuredClone(data);
const supports = duplicateSupport.sections['6.3.2'];
const buff = supports.markdown.split('\n').find(line => line.includes('| 强化回合数增加（予） |'));
assert.match(buff, /主角舞娘可制，普里姆萝洁自有、不可制/);
supports.markdown += '\n' + buff.replace('（予）', '(予)');
assert.throws(() => buildBook(duplicateSupport), /技能名重复/);
const wrongEntry = structuredClone(data);
wrongEntry.sections['6.3.1'].markdown = wrongEntry.sections['6.3.1'].markdown.replace(
  '主角商人、斯蒂娅可制，特蕾莎自有、不可制', '列出的持有人均可制');
assert.throws(() => buildBook(wrongEntry), /反查表与战技制作资格不符 BP传递/);
assert.match(data.sections['突然必杀充能'].markdown, /享欲沙楼.*斗技场.*捕获.*大会/);
const multiple = teams.flatMap(t => {
  const groups = Map.groupBy(t.members.flatMap(m => [...m.active, ...m.passive].map(s => ({
    name: masteryName(s), primary: !/（第二枚|（有余量/.test(s), actor: m.identity,
  }))), s => s.name);
  return [...groups].filter(([, group]) => group.length > 1).map(([name, group]) =>
    [t.formation.number, name, group.length, group.filter(s => s.primary).map(s => s.actor)]);
});
assert.deepEqual(multiple, [
  ['1.5.6', '后方射击', 2, ['c06']],
  ['1.5.9', '格挡', 3, ['c10']],
  ['1.8.4', '突然必杀充能', 2, ['c11']],
]);
assert.equal(teams.length, 36);
assert.equal(seats.length, 276);
assert.equal(new Set(seats.map(s => s.id)).size, seats.length);
assert.equal(seats.filter(s => s.identity === 'c02').length, 32);
assert.equal(data.companions.length, 35);
assert.equal(data.companions.flatMap(c => c.skills).length, 245);
const reserves = data.companions.filter(c => !c.openingPositions.length);
assert.deepEqual(reserves.map(c => c.identity), ['c04', 'c23', 'c24', 'c35', 'c36']);
for (const actor of data.companions) {
  const route = book.profiles.get(actor.identity);
  assert.deepEqual(route.start, actor.skills.slice(0, 2).map(s => s.name), actor.name);
  if (actor.openingPositions.length) continue;
  assert.ok(!seats.some(s => s.identity === actor.identity));
  for (const w of route.windows) {
    const t = book.teams.get(w.number);
    if (actor.identity === 'c35') assert.match(w.label, /同行推演/);
    else assert.ok(t.formation.adjustments.includes(actor.name) || t.alternatives.some(v => v.members.includes(actor.identity)));
  }
}
const el = book.profiles.get('c35');
assert.ok(el.storySkills && el.emptyKit && el.noMastery);
assert.deepEqual([...el.active, ...el.passive, ...el.give], []);
assert.match(book.profiles.get('c24').give[0].why, /健全化.*药师主角/);
assert.equal(data.jobs.length, 8);
assert.equal(book.profiles.size, 43);
const jobGuide = readFileSync(new URL('../src/content/docs/games/octopath-traveler-0/guide/protagonist/training-route.md', import.meta.url), 'utf8');
assert.deepEqual(data.jobs.filter(j => !j.openingPositions.length).map(j => j.identity), ['apothecary', 'cleric']);
for (const { identity: id, openingPositions, name } of data.jobs) {
  const job = book.profiles.get(id);
  assert.ok(jobGuide.includes('#route-' + id + ')　' + job.learn.slice(0, 3).map(s => s.name).join(' → ')), name + ' 起步顺序');
  assert.match(job.transfer, /转|换/);
  assert.match(job.stop, /430 JP/);
  if (!openingPositions.length) {
    assert.equal(job.windows[0].number, '1.2.2');
    assert.match(job.windows[0].label, /转职/);
    assert.ok(book.teams.get('1.2.2').formation.adjustments.includes(name.slice(2) + '主角'));
    continue;
  }
  assert.ok(job.windows.some(w => book.teams.get(w.number).members.some(m => m.identity === id)));
}
assert.equal(book.profiles.get('hunter').windows.find(w => w.number === '1.5.6').label, '战前制作');
assert.equal(book.teams.get('1.5.6').members[0].identity, 'dancer');
assert.ok(!book.teams.has('1.4.5') && !book.teams.has('1.7.5'));
for (const t of teams) {
  assert.equal(t.members.length, t.formation.columns.flat().filter(Boolean).length, t.formation.number);
  assert.ok(t.plan.entry && t.plan.resources.length >= 2 && t.plan.action.length >= 2 && t.plan.reserve);
  for (const v of t.alternatives) assert.ok(v.note, v.condition);
}
const seatAt = (number, actor) => book.teams.get(number).members.find(s => s.identity === actor);
assert.equal(seatAt('1.5.6', 'c14'), undefined);
assert.ok(seatAt('1.5.7', 'c14'));
assert.equal(seatAt('1.5.8', 'c17').partner.identity, 'c10');
assert.equal(seatAt('1.6.2', 'c29').partner.identity, 'c14');
assert.notEqual(seatAt('1.7.6', 'c33').column, seatAt('1.7.6', 'c19').column);
assert.equal(seatAt('1.8.1', 'c34'), undefined);
assert.notEqual(seatAt('1.8.4', 'c11').column, seatAt('1.8.4', 'hunter').column);
assert.deepEqual(seatAt('1.8.4', 'hunter').active, ['箭雨']);
assert.deepEqual(seatAt('1.8.4', 'c11').passive, ['突然必杀充能']);
assert.deepEqual(seatAt('1.8.4', 'c29').passive, ['突然必杀充能（第二枚）']);
const explorers = book.teams.get('1.2.3');
assert.equal(explorers.members.length, 8);
assert.ok(explorers.members.every(m => !m.active.length && !m.passive.length && m.slots));
assert.match(explorers.members.find(m => m.name === '弗恩').gear, /首把狼弓/);
assert.match(explorers.members.find(m => m.name === '特蕾莎').gear, /旧弓/);
assert.match(explorers.members.find(m => m.name === '维阿特鲁').gear, /物防/);
assert.match(explorers.members.find(m => m.name === '斯蒂娅').swap, /弗恩.*不能再送 BP/);
assert.match(explorers.plan.action.map(s => s.text).join(''), /连射.*命中.*天地斩.*漏一箭/);
const guard = book.teams.get('1.7.1'), dual = book.teams.get('1.7.2');
assert.deepEqual(new Set(guard.members.map(m => m.identity)), new Set(dual.members.map(m => m.identity)));
assert.deepEqual(guard.members.filter(m => m.column === 3).map(m => m.identity), ['c14', 'c27']);
assert.deepEqual(dual.members.filter(m => ['c14','c27'].includes(m.identity)).map(m => m.column), [1, 2]);
assert.match(guard.alternatives[0].note, /先驱/);
for (const t of [guard, dual]) {
  assert.deepEqual(t.members.filter(m => m.passive.includes('接二连三')).map(m => m.identity), ['c27']);
  assert.equal(t.members.filter(m => m.passive.some(p => p.startsWith('突破伤害界限'))).length, 1);
  assert.equal(t.compare.number, t === guard ? '1.7.2' : '1.7.1');
}
for (const seat of seats) {
  const actor = [...data.jobs, ...data.companions].find(m => m.identity === seat.identity);
  assert.ok(actor.openingPositions.some(p => p.column === seat.column && p.rank === seat.rank &&
    kitId(p.formation.slice(8).replaceAll('-', '.'), seat.identity) === seat.id &&
    p.partner === (seat.partner?.identity ?? null)), seat.id);
}
console.log('原稿双表 7 套 56 人次，战前变阵 5 条。已补充 ' + teams.filter(t => t.plan).length +
  ' 套配置、' + seats.length + ' 个开战位置、' + book.profiles.size + ' 条培养路线。');
