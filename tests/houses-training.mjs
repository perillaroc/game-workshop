import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';

const book = importHouses();
const { panels } = housesSnapshot(book);
const saved = JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
assert.deepEqual(JSON.parse(JSON.stringify(panels)),saved.panels,'请核对培养原稿并重新导入');

const actors = Object.values(panels).filter(p => p.train);
assert.equal(actors.length, 40);
assert.equal(actors.filter(p => p.mode === 'normal').length, 36);
assert.deepEqual(actors.filter(p => p.mode === 'paths').map(p => p.id), ['edelgard','constance']);
assert.deepEqual(actors.filter(p => p.mode === 'pair').map(p => p.id), ['bernadetta','dorothea']);
assert.equal(actors.flatMap(p => p.lessons).length, 116);
assert(actors.every(p => p.stats.length === 9 && p.stats.every(s => s.initial && s.growth.endsWith('%')) && p.id === p.learned.id));
const d = panels.dedue;
assert.match(d.status, /存活.+第 16 章.+第 2 回合.+错过/);
assert.match(d.dedue.status.cells[5], /13～15 章缺席/);
assert.match(d.trait, /主君之盾.+待命.+防守.+不能.+魔法/);
assert.equal(d.lessons[1].href, '#522复仇拳击和治疗的先后');
assert(panels.alois.links.some(l => l.label === '红花队伍' && l.url.endsWith('#cf')));
assert(actors.every(a => a.notes.every(note => note && !/·\s*·/.test(note))));
console.log('40 人、36+4 训练表、360 组属性、116 实战入口与杜笃去留通过');

// These four entries continue onto a second row in the learned abilities reference.
const expected = {
  hubert: ['修伯特','指挥 D 魔力支援','指挥 C 愤怒之阵','指挥 C+ 魔防支援','指挥 A 强攻之阵','指挥 S 速度支援'],
  annette: ['雅妮特','指挥 D 魔防支援','指挥 C 回复之阵','指挥 C+ 速度支援','指挥 A 愤怒之阵','指挥 S 移动支援'],
  ignatz: ['伊古纳兹','指挥 D 速度支援','指挥 C 强攻之阵','指挥 C+ 技巧支援','指挥 A 埋伏之阵','指挥 S 力量支援'],
  seteth: ['西提司','指挥 D 防守支援','指挥 C 愤怒之阵','指挥 C+ 领导者的榜样','指挥 A 强攻之阵','指挥 S 魔防支援'],
};
const cards = panels.characters.rows;
const extra = new Map();
let training = 0;
for (const { id, name, states } of cards) {
  const card = panels[id];
  assert.equal(card.name,name);
  assert.match(card.trait,/^个人特技 · .+。 .+/,name);
  assert.deepEqual(card.states.map(s => s.route),['cf','ss','am','vw'],name);
  assert.deepEqual(card.states.map(s => s.value),states,name);
  assert(states.every(Boolean),name);
  assert.deepEqual(card.learned, panels.learnsets.people.find(p => p.id === id),name);
  assert(card.train.rows.length && card.train.rows.every(row => row.every(c => c.trim())),name);
  training += card.train.rows.length;
  const note = card.notes.find(n => n.startsWith('科目与特技。'));
  const list = note?.match(/角色按科目另习得([^。]+)。/)?.[1].split('、');
  assert(list?.length && new Set(list).size === list.length,name);
  extra.set(id,list);
}
assert.equal(extra.size,40);
assert.equal(training,119);
for (const [id, row] of Object.entries(expected)) assert.deepEqual([panels[id].name,...extra.get(id)],row,id);
assert.equal([...extra.values()].flat().length,83);
assert.deepEqual(book.index.loadout.tables[0].rows.map(r => r.cells[0]),
  ['剑术','枪术','斧术','箭术','格斗术','理学','信仰','指挥','重装','马术','飞行']);
assert(book.index.classes.lines.some(l => l.raw.includes('主角的指导等级达到 C')));
console.log('40 张人物卡与个人特技、160 条路线状态、119 行训练、83 项额外习得、四人各五项与 11 门通用特技通过');
