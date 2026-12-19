import assert from 'node:assert/strict';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
const { people } = housesSnapshot(importHouses()).panels.learnsets;
assert.deepEqual([0,1,2].map(i => people.flatMap(p => p.groups[i].skills).length), [130,139,154]);
const person = id => people.find(p => p.id === id);
for (const [id, level] of [['cyril','C+'], ['leonie','A']]) {
  const skill = person(id).groups[0].skills.find(s => s.name === '近距离连射');
  assert.equal(skill.subject, '弓');
  assert.equal(skill.level, level);
  assert(skill.english);
}
assert.equal(person('linhardt').groups[0].empty, '无个人额外战技');
assert.match(person('balthus').caveat, /C、B.+C\+、B.+B、A/);
assert.doesNotMatch(person('balthus').caveat, /多洛缇雅|杜笃|萨米亚|佩托拉/);
assert(person('lysithea').groups[2].skills.some(s => s.label === 'B 传送'));
console.log('130 个人战技、139 理学、154 信仰，弓等级、空值与分歧通过');
