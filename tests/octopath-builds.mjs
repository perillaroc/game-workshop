import assert from 'node:assert/strict';
import data from '../src/data/octopath-handbook.json' with { type: 'json' };
import { buildBook, kitId } from '../src/lib/octopath-builds.ts';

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
invalid(n => n.teams[0].members.pop(), /人数/);
invalid((_, m) => m.actor = 'c24', /缺少开战配置/);
invalid((_, m) => m.active = ['BP传递'], /重复自有战技/);
invalid((_, m) => m.active = ['战斗后恢复'], /类别或出处/);
invalid((_, m) => m.passive = ['战斗后恢复', '战斗后恢复（赶路）'], /重复/);
invalid((_, m) => m.active = ['紧急回避', '格挡', '稍作休息', '治疗'], /超限/);
invalid(n => n.variants.push({ number: '1.5.4', members: ['c24'], note: '错误的替补关系' }), /未登记/);
const seats = teams.flatMap(t => t.members);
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
