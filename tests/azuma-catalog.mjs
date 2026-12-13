import assert from 'node:assert/strict';
import { routes, pages, locationOf, sections, v2, id, game, legacy, docFile } from '../scripts/azuma/catalog.mjs';
import { validateRelations, guideDirectory, isOverview } from '../scripts/validate-content.mjs';

assert.equal(sections.length, 11);
assert.equal(game.guideGroups.length, 35);
assert.equal(routes.length, 381);
assert.equal(pages.length, 380);
assert.equal(locationOf.size, 381);
assert.equal(new Set(routes.map(r => r.href.toLowerCase())).size, 381);
assert.equal(new Set(routes.map(r => r.title)).size, 381);
const ids = new Set();
for (const r of routes) {
  assert.match(r.file, /^[a-z0-9]+(?:[-/][a-z0-9]+)*$/);
  const data = v2.chapters[r.key];
  assert(data, r.key);
  for (const tag of data.anchors) {
    assert(!ids.has(tag), tag);
    ids.add(tag);
  }
}
assert.equal(ids.size, 9666);
const checks = Object.values(v2.chapters).flatMap(p => p.checks);
assert.equal(new Set(checks).size, 910);
const mapping = new Map(legacy.map(([key, old, stable, text]) => {
  assert(v2.chapters[key].checks.includes(old) && text);
  return [old, stable];
}));
assert.equal(mapping.size, 122);
assert.equal(new Set(checks.map(k => mapping.get(k) ?? k)).size, 910);
assert(checks.every(k => !k.startsWith('line-') || mapping.has(k)));

const docs = pages.map(r => ({
  id: r.href.slice(1, -1), filePath: docFile(r),
  data: { title: r.title, gameId: id, draft: false, description: r.title, sidebar: { order: r.order } },
}));
// The public cover is verified against the actual output tree in azuma-import.
validateRelations({ games: [{ id, data: { ...game, cover: undefined } }], docs, tools: [], links: [] });
assert.equal(docs.filter(d => isOverview(d.filePath)).length, 15);
function flatten(key) {
  const items = docs.filter(d => guideDirectory(d) === key);
  const groups = game.guideGroups.filter(g => g.id.split('/').slice(0, -1).join('/') === key);
  return [...items.map(d => ({ order: isOverview(d.filePath) ? 0 : d.data.sidebar.order, items: [d] })),
    ...groups.map(g => ({ order: g.order, items: flatten(g.id) }))].sort((a, b) => a.order - b.order).flatMap(x => x.items);
}
assert.deepEqual(flatten(''), docs);
console.log('龙之天地 · 380 篇、35 组及独立 C1，V2 章首与正文编号、910 项勾选均通过。');
