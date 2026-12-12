import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { locations, read, digest, games } from '../scripts/guides/files.mjs';
import { syncGuide } from '../scripts/guides/sync.mjs';
import { isolatedProject } from './guide-copy.mjs';

const base = isolatedProject();
try {
  for (const key of Object.keys(games)) {
    const site = locations(key, base);
    const file = locations(key).source;
    const variable = key.toUpperCase() + '_GUIDE_SOURCE';
    const snapshot = path.join(base, 'src/data', key + '-guide.json');
    const declared = JSON.parse(read(snapshot)).managedPages;
    const targets = declared.map(p => path.join(site.pages, p.to)).concat(snapshot);
    const before = () => targets.map(p => [digest(readFileSync(p)), statSync(p).mtimeMs]);
    const initial = before();
    const sync = (source, extra) => syncGuide(key, { base, env: source ? { [variable]: source } : {}, ...extra });
    assert.equal(sync(file), file);
    assert.deepEqual(before(), initial, '重复导入不应改写文件');
    assert.equal(sync(), undefined);
    assert.throws(() => sync(path.join(base, 'missing.md')), /原稿不存在/);
    assert.deepEqual(before(), initial);
    for (const target of targets.slice(0, 2)) unlinkSync(target);
    assert.throws(() => sync(null, { afterWrite() { throw new Error('中断'); } }), /中断/);
    assert(targets.slice(0, 2).every(p => !existsSync(p)), '已撤回部分写入');
    assert.equal(sync(), undefined);
    assert.deepEqual(before().map(r => r[0]), initial.map(r => r[0]));
    const backup = readFileSync(targets[0]);
    writeFileSync(targets[0], '保留本地修改');
    assert.throws(() => sync(file), /手改/);
    assert.equal(read(targets[0]), '保留本地修改');
    writeFileSync(targets[0], backup);
    console.log(key, declared.length, 'pages, repeat, fallback, interruption, manual edit OK');
  }
} finally { rmSync(base, { recursive: true, force: true, maxRetries: 3 }); }
