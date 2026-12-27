import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { parse } from 'yaml';
import { read, root } from '../scripts/guides/files.mjs';
import { id, pages, pageFile, sourceRoot } from '../scripts/fli/catalog.mjs';
import { loadBaseline } from '../scripts/fli/inventory.mjs';
import { compile, loadBook, managed, manifestPath, verifyManifest } from '../scripts/fli/compile.mjs';
import { selectMode, syncFli } from '../scripts/fli/import.mjs';

const source = { ...process.env, FLI_GUIDE_MODE: 'source' };
const isolated = { FLI_GUIDE_MODE: 'snapshot', FLI_GUIDE_SOURCE: 'unused' };
const first = pageFile(pages[0]);
const png = 'public/guides/fli/0111b.png';
function revise(book) {
  const other = new Map(book.texts);
  other.set('S0001', other.get('S0001').replace('在码头上', '在登船的码头上'));
  return { ...book, texts: other };
}

if (process.argv[2] === '--crash') {
  const input = revise(loadBook());
  syncFli({ base: process.argv[3], env: source, exporter: () => input, afterWrite() { process.exit(73); } });
  throw new Error('中断测试没有触发');
}

assert.equal(selectMode({}, true), 'snapshot');
assert.equal(selectMode({}, false), 'source');
assert.equal(selectMode({ FLI_GUIDE_SOURCE: 'book' }, true), 'source');
assert.equal(selectMode(isolated, true), 'snapshot');
assert.throws(() => selectMode({ FLI_GUIDE_MODE: 'invalid' }, false), /FLI_GUIDE_MODE/);
assert.throws(() => sourceRoot({ FLI_GUIDE_SOURCE: '' }), /不能为空/);
const never = () => { throw new Error('独立构建不应读取原稿'); };
const current = syncFli({ env: isolated, exporter: never });
assert.equal(current.manifest.pages.length, 235);
const baseLine = loadBaseline();
const urls = new Set(pages.map(p => p.url));
const counts = [0, 0, 0, 0, 0];
for (const item of pages) {
  const name = pageFile(item);
  const [, frontmatter, content] = read(path.join(root, name)).split(/^---\n/m);
  const meta = parse(frontmatter);
  assert.equal(meta.gameId, id);
  assert.equal(meta.sidebar.order, item.order);
  assert.equal(meta.draft, false);
  assert.equal(meta.verifiedAt, undefined);
  const $ = load(content, null, false);
  const ch = baseLine.chapters[item.sid];
  for (const anchor of ch.anchors) {
    if (anchor !== meta.handbook.anchor) assert.equal($('#' + anchor).length, 1, name + '#' + anchor);
  }
  ['figure', 'table', '.fli-sheet', '.fli-refs a', '.fli-spoiler'].forEach((selector, i) => {
    counts[i] += $(selector).length;
  });
  assert.equal($('table').length, $('table thead').length);
  assert.equal($('table tbody tr').length, $('table th[scope=row]').length);
  assert.equal($('.fli-spoiler [id], .fli-spoiler[open], h1, script, iframe').length, 0);
  for (const link of $('a[href^="/games/"]')) assert(link.attribs.href === '/games/' + id + '/' || urls.has(link.attribs.href.split('#')[0]) || link.attribs.href.startsWith('/games/' + id + '/library/?'));
  for (const sheet of $('.fli-sheet')) assert($(sheet).find('li').length > 0, name + ' 空预选');
  $('[data-pagefind-ignore]').remove();
  assert.doesNotMatch($.text(), /尤利娅|黑暗巨龙|破坏时间齿轮/);
}
assert.deepEqual(counts, [385, 719, 1505, 2001, 42]);
assert.equal(Object.keys(current.manifest.files).length, managed.size - 1);
const tampered = structuredClone(current.manifest);
tampered.pages[0].url = '/test/';
assert.throws(() => verifyManifest(tampered), /快照摘要/);
console.log('235 节攻略、图文数量、1505 个附表选项、公开摘要和独立快照校验通过。');

function integration(book) {
  const folder = realpathSync(tmpdir());
  const base = mkdtempSync(path.join(folder, 'fli-import-'));
  const file = name => path.join(base, name);
  const run = (options = {}) => syncFli({ base, env: source, exporter: () => book, ...options });
  const verify = () => syncFli({ base, env: isolated, exporter: never });
  try {
    assert.throws(verify, /缺少幻想生活/);
    const initial = run();
    assert.equal(initial.changed.length, managed.size);
    assert.deepEqual(initial.manifest, current.manifest, '仓库快照与同版原稿不一致');
    assert.deepEqual(run().changed, []);
    const original = read(file(first));
    const originalPng = readFileSync(file(png));
    const check = () => {
      assert.deepEqual(verify().manifest, initial.manifest);
      assert.equal(read(file(first)), original);
      assert.deepEqual(readFileSync(file(png)), originalPng);
    };
    check();
    const updated = () => revise(book);
    assert.deepEqual(run({ exporter: updated }).changed, [first, manifestPath]);
    assert.match(read(file(first)), /在登船的码头上/);
    assert.deepEqual(run().changed, [first, manifestPath]);
    check();

    const damaged = new Map(book.art);
    damaged.delete('0111b.png');
    assert.throws(() => compile({ ...book, art: damaged }), /0111b.png/);
    const missing = new Map(book.texts);
    missing.set('S0103', missing.get('S0103').replace('<!-- E007 -->', ''));
    assert.throws(() => compile({ ...book, texts: missing }), /锚点缺失 E007/);
    check();

    writeFileSync(file(first), original + '保留手改');
    assert.throws(() => run(), /手改/);
    assert.match(read(file(first)), /保留手改/);
    writeFileSync(file(first), original);
    assert.throws(() => run({ exporter() {
      writeFileSync(file(first), original + '导入期间编辑'); return book;
    } }), /导入期间文件有修改/);
    writeFileSync(file(first), original);
    writeFileSync(file(first + '.bak'), '旧页');
    assert.throws(() => run(), /未登记文件/);
    assert.equal(read(file(first + '.bak')), '旧页');
    unlinkSync(file(first + '.bak'));

    writeFileSync(file(png), Buffer.from([255, 254]));
    assert.throws(() => run(), /手改/);
    unlinkSync(file(png));
    assert.throws(verify, /缺少文件/);
    assert.throws(() => run({ afterWrite() { throw new Error('模拟 PNG 中断'); } }), /模拟 PNG 中断/);
    assert(!existsSync(file(png)));
    assert.deepEqual(run().changed, [png]);
    check();

    assert.throws(() => run({ exporter: updated, afterWrite() { throw new Error('模拟故障'); } }), /模拟故障/);
    check();
    const crash = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--crash', base],
      { env: source, windowsHide: true, encoding: 'utf8' });
    assert.equal(crash.status, 73, crash.stderr);
    assert.notEqual(read(file(first)), original);
    assert(existsSync(file('.workshop-demo/pending-fli/journal.json')));
    check();
    assert(!existsSync(file('.workshop-demo/pending-fli')));
    assert(!existsSync(file(manifestPath + '.lock')), '快照目录不应留下构建锁');
    assert(!existsSync(file('.workshop-demo/fli-import.lock')), '恢复后应释放写入锁');
    assert.deepEqual(run().changed, []);
    console.log('首次导入、幂等、单章更新、资源缺失、手改保护、写入异常和进程中断恢复通过。');
  } finally {
    const target = realpathSync(base);
    assert(path.dirname(target) === folder && /^fli-import-[\w-]{6}$/.test(path.basename(target)));
    rmSync(target, { recursive: true, force: true, maxRetries: 3 });
  }
}
if (process.env.FLI_GUIDE_MODE !== 'snapshot' &&
    (process.env.FLI_GUIDE_SOURCE !== undefined || existsSync(path.join(sourceRoot(), 'index.html')))) {
  integration(loadBook());
}
