import assert from 'node:assert/strict';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
const { routes } = housesSnapshot(importHouses()).panels.routes;
assert.deepEqual(routes.map(r => r.fixed.flatMap(f => f.members).length), [0,8,9,9]);
assert.deepEqual(routes.map(r => r.rows.flatMap(row => row.limits.map(c => c.limit))), [
  [11,11,11,11,10,12], [10,9,9,10,10,10,11,12], [11,10,10,10,12,11,10,12,12], [11,10,10,10,11,11,11,12,12],
]);
for (const route of routes.slice(1)) assert.match(route.fixed.at(-1).trigger, /第 9 列触发/);
assert.equal(new Set(routes.map(r => r.resource)).size, 4);
assert.deepEqual(routes.map(r => r.deployment.required), ['主角、艾黛尔贾特','主角','主角、帝弥托利','主角、库罗德']);
assert(routes.every(r => r.deployment.substitutes && r.deployment.rest));
assert(routes.every(r => r.core.length === 8 && r.core[0] === '主角'));
assert(routes.every(r => r.deployment.required.split('、').every(name => r.core.includes(name))));
assert(routes.every(r => r.prep.endsWith('。') && !/剧情|归队|换职/.test(r.prep)));
assert.match(routes[0].prep, /临时营地.+不能再招/);
assert.match(routes[2].prep, /亚修弓与药/);
console.log('四线 32 个常规上限、3 组固定到场、触发条件和独立资源分配通过');
