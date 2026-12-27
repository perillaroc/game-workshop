import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { digest, read } from '../scripts/guides/files.mjs';
import { edition, game, local, pages, parseRoutes, samples, sourceRoot } from '../scripts/fli/catalog.mjs';
import { differences, inventory, landmarks, loadBaseline, readImage } from '../scripts/fli/inventory.mjs';

const base = loadBaseline();
const chapters = Object.values(base.chapters);
assert.equal(base.edition, digest(JSON.stringify(edition)));
assert.deepEqual(pages.map(p => p.sid), Object.keys(base.chapters));
assert.deepEqual(game.guideGroups.map(group => group.id), [...new Set(pages.map(p => p.file.split('/')[0]))]);
assert.deepEqual(Object.values(edition.samples).map(keys => keys.length), [9, 9]);
assert.deepEqual([...new Set(chapters.map(c => c.volume))].map(v => chapters.filter(c => c.volume === v).length),
  [35, 115, 52, 22, 11]);
const totals = rows => rows.reduce((tot, c) =>
  [c.assets.length, c.tables, c.entries, c.references, c.spoilers].map((value, i) => tot[i] + value), [0, 0, 0, 0, 0]);
assert.deepEqual(totals(chapters), [385, 713, 1505, 2001, 42]);
assert.deepEqual(totals(samples.map(p => base.chapters[p.sid])), [51, 116, 176, 174, 11]);
assert.equal(chapters.filter(c => c.spoilers).length, 16);
assert.equal(chapters.flatMap(c => c.guarded).length, 46);
assert.equal(new Set(chapters.flatMap(c => c.assets.map(img => img.code))).size, 385);
assert.equal(chapters.flatMap(c => c.assets).filter(p => p.path.endsWith('.png')).length, 3);
assert.equal(Object.keys(base.data).length, 222);
assert.equal(Object.values(base.data).reduce((acc, x) => acc + x.rows, 0), 61396);
for (const [sid, ch] of Object.entries(base.chapters)) {
  assert.match(ch.sha256, /^[0-9a-f]{64}$/);
  assert(ch.anchors.includes(sid.toLowerCase()));
  for (const anchor of ch.guarded) assert(ch.anchors.includes(anchor), anchor);
  for (const asset of ch.assets) assert(ch.anchors.includes('fig-' + asset.code), asset.path);
}
assert(base.chapters.S0406.guarded.includes('B50'));
assert(base.chapters.S0128.guarded.includes('E149'));
assert.equal(base.chapters.S1505.anchors.filter(id => /^P\d+-\d+$/.test(id)).length, 9);

const routes = read(local('routes.tsv'));
assert.throws(() => parseRoutes(routes.replace('00.02\t', '00.01\t')), /00.01.*重复/);
assert.throws(() => parseRoutes(routes.replace('start/character-and-saves', 'start/version-and-solo')), /路径无效或重复/);
assert.throws(() => parseRoutes(routes.replace('start/controls', 'story/controls')), /00.03.*目录归属/);
assert.throws(() => readImage(process.cwd(), '正文/缺少的图.svg'), /缺少图稿 正文\/缺少的图.svg/);
assert.throws(() => readImage(process.cwd(), '../other/file.svg'), /路径越界/);
const edited = structuredClone(base);
edited.chapters.S0103.sha256 = digest('更新');
assert.deepEqual(differences(base, edited), ['S0103 ' + base.chapters.S0103.file]);

if (process.env.FLI_GUIDE_MODE !== 'snapshot' &&
    (process.env.FLI_GUIDE_SOURCE !== undefined || existsSync(path.join(sourceRoot(), 'index.html')))) {
  const { baseline, book, plan } = inventory();
  assert.deepEqual(differences(base, baseline), []);
  const bad = structuredClone(plan);
  bad.find(r => r[1] === '#B01')[3] = 'S0406';
  assert.throws(() => landmarks(book, bad), /#B01 应属于 S0403/);
  const spoilers = structuredClone(plan);
  spoilers.find(r => r[1] === '#E149')[5] = '普通';
  assert.throws(() => landmarks(book, spoilers), /#E149 剧透/);
  assert.equal(book.ids.get('B01').closest('article').attr('id'), 's0403');
  console.log('原稿、插图、分卷、六条进程、附表及锚点归属核对通过。');
}
console.log('幻想生活ｉ · 235 节输入基线、18 节样章和异常输入已核对。');
