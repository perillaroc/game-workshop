import assert from 'node:assert/strict';
import { assets } from './catalog.mjs';

const series = (prefix, first, count) =>
  Array.from({ length: count }, (_, i) => prefix + String(first + i).padStart(2, '0'));
const areas = [...series('M', 1, 43), ...series('H', 0, 4), ...series('R', 1, 15)];
const file = (key) => 'public' + assets + 'data/maps/' + key + '.json';
export const atlasFiles = [...areas, 'areas', 'figures'].map(file);

export function addAtlas(db, figures, result) {
  const save = (key, data) => result.set(file(key), JSON.stringify(data, null, 1) + '\n');
  const byZone = new Map(areas.map((id) => [id, []]));
  const keys = new Set();
  let placed = 0;
  for (const n of [101, 109])
    for (const [index, r] of db[n].rows.entries()) {
      assert(!keys.has(r[0]), '重复图标 ' + r[0]);
      keys.add(r[0]);
      const located = r[6] && r[7] && Number.isFinite(+r[6]) && Number.isFinite(+r[7]);
      if (located) placed++;
      const detail = [r[5], r[8], n === 109 ? r[10] : ''].filter((v) => v && v !== '—').join(' · ');
      byZone
        .get(r[1])
        .push({
          key: r[0],
          layer: r[3],
          name: r[4],
          detail,
          x: located ? +r[6] : null,
          y: located ? +r[7] : null,
          index,
        });
    }
  assert.equal(placed, 3719);
  assert.equal(keys.size, 3757);
  const regions = [];
  for (const [table, col] of [
    [104, 7],
    [111, 9],
  ])
    for (const row of db[table].rows) {
      const [id, name, chapter] = row,
        points = byZone.get(id);
      const info = row
        .slice(3, col)
        .map((v, j) => [db[table].hd[3 + j], v])
        .filter(([, v]) => v !== '—');
      const group =
        table === 111
          ? '无垠大陆 · 十五区'
          : chapter.startsWith('11')
            ? '无垠大陆 · 洞窟'
            : /^10\.1[1-4]$/.test(chapter)
              ? '现代与巨大深坑'
              : '诸岛与洞窟';
      const mapFigures = figures.filter((f) => f.chapter === chapter);
      const brief = { id, name: id === 'H02' ? '后期剧情地点' : name, chapter, group, count: points.length };
      regions.push(brief);
      save(id, { ...brief, info, points, figures: mapFigures });
    }
  assert.deepEqual(new Set(regions.map((z) => z.id)), new Set(areas));
  assert.equal(figures.length, 385);
  save('areas', regions);
  save('figures', figures);
}
