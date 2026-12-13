import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultSource, exportBook, syncAzuma } from '../scripts/azuma/import.mjs';
import { compile, managed, snapshot } from '../scripts/azuma/compile.mjs';
import { docFile, locationOf } from '../scripts/azuma/catalog.mjs';
import { validateSources } from '../scripts/validate-content.mjs';

const self = fileURLToPath(import.meta.url);
const env = { AZUMA_GUIDE_SOURCE: process.env.AZUMA_GUIDE_SOURCE ?? defaultSource };
const source = env.AZUMA_GUIDE_SOURCE;
const notAvailable = !existsSync(source) && process.env.AZUMA_GUIDE_SOURCE === undefined;

if (process.argv[2] === '--interrupt') {
  // Deliberately terminate the writer in an isolated fixture, before it updates the manifest.
  const base = process.argv[3];
  assert(path.basename(base).startsWith('azuma-import-'));
  syncAzuma({ base, env, mode: 'source', exporter: () => JSON.parse(readFileSync(base + '/fixture.json')),
    afterWrite: () => process.exit(87) });
} else if (notAvailable || process.env.AZUMA_GUIDE_MODE === 'snapshot') {
  const { manifest } = syncAzuma({ mode: 'snapshot' });
  assert.equal(Object.keys(manifest.files).length, managed.size - 1);
  console.log('仓库独立运行 · 已检查全部快照文件，不读取外部原稿。');
} else {
  const book = exportBook(source);
  const base = mkdtempSync(path.join(tmpdir(), 'azuma-import-'));
  const run = (opts = {}) => syncAzuma({ base, env, mode: 'source', exporter: () => book, ...opts });
  const verify = () => run({ mode: 'snapshot', exporter() { throw new Error('快照不应读取原稿'); } });
  const file = rel => path.join(base, rel);
  const read = rel => readFileSync(file(rel), 'utf8');
  try {
    assert.throws(() => verify(), /缺少龙之天地快照/);
    assert.throws(() => exportBook(file('missing')), /未找到/);
    const first = run();
    assert.equal(first.changed.length, managed.size);
    assert.equal(first.manifest.main.links, 37816);
    assert.equal(first.manifest.main.cross, 10);
    assert.equal(first.manifest.choices.cross, 30);
    assert.deepEqual(run().changed, []);
    validateSources(file('src/content'), file('public'));
    verify();
    const original = read(snapshot);
    const checkOriginal = () => { assert.equal(read(snapshot), original); verify(); };
    const page = book.chapters.find(p => p.key === '0.3');
    const path03 = docFile(locationOf.get(page.key));
    const saved = page.html;
    assert.match(saved, /id="route"/);
    page.html = saved.replace('<a id="route"></a>', '');
    assert.throws(() => compile(book), /旧锚点缺失/);
    page.html = saved + '<a id="route"></a>';
    assert.throws(() => compile(book), /重复目标/);
    page.html = saved + '<p>改一处标点。{示例}</p>';
    assert.throws(() => run({ afterWrite() { throw new Error('模拟磁盘中断'); } }), /模拟磁盘中断/);
    checkOriginal();
    writeFileSync(file('fixture.json'), JSON.stringify(book));
    const interrupted = spawnSync(process.execPath, [self, '--interrupt', base], { windowsHide: true });
    assert.equal(interrupted.status, 87, String(interrupted.stderr));
    assert(read(path03).includes('{示例}'));
    verify();
    assert(!read(path03).includes('{示例}'));
    const changed = run().changed.map(x => x.split(path.sep).join('/'));
    assert.deepEqual(changed, [path03, snapshot]);
    page.html = saved;
    run();
    checkOriginal();
    for (const name of [path03, 'public/guides/azuma/figures/open-first.svg']) {
      const originalText = read(name);
      writeFileSync(file(name), '人工编辑');
      assert.throws(() => run(), /手改/);
      assert.equal(read(name), '人工编辑');
      writeFileSync(file(name), originalText);
    }
    for (const [mutate, error] of [[{ schema: -1 }, /版本/], [{ integrity: 'changed' }, /摘要/]]) {
      writeFileSync(file(snapshot), JSON.stringify({ ...first.manifest, ...mutate }));
      assert.throws(() => verify(), error);
    }
    writeFileSync(file(snapshot), original);
    checkOriginal();
    console.log('龙之天地 · 首次、复跑、改一章、坏锚点、手改、损坏资源、版本错误、异常与进程中断恢复通过。');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}
