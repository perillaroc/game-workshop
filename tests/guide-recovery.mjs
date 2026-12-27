import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
    const source = read(file);
    const fault = path.join(base, 'fault.md');
    const other = path.join(base, 'src/data', (key === 'sky' ? 'houses' : 'sky') + '-guide.json');
    const otherHash = digest(readFileSync(other));
    const reject = (text, message) => {
      assert.notEqual(text,source);
      writeFileSync(fault,text);
      assert.throws(() => sync(fault), message);
      assert.deepEqual(before(), initial);
      assert.equal(digest(readFileSync(other)),otherHash);
    };
    reject(source.replace(/^\|/m,'|错列|'), /错列/);
    reject(source.replace(/^<a id="[^"]+"><\/a>/m,'$&\n$&'), /锚点重复/);
    if (key === 'houses') reject(source.replace(/^\| \[杜笃\]\(#dedue\) \| 枪 C\+ .+\n/m,''), /漏列 杜笃/);
    if (key === 'houses') {
      // A complete, valid block can still silently break published links.
      reject(source.replaceAll('build-leonie-sniper','build-leonie-renamed'),/缺少已发布路线 leonie sniper/);
      reject(source.replace(/<!-- builds:petra -->[\s\S]*?<!-- \/builds -->/,''),/缺少已发布路线 petra/);
      reject(source.replace('| 19 | 拉斐尔、芙莲、西提司 |','| 19 | 拉斐尔、芙莲、库罗德 |'),/首发不足、超员或重名/);
      reject(source.replace('| 知识宝珠 | 0–7 |','| 知识宝珠 | 0–8 |'),/配件日期有重叠或空缺/);
    }
    const rawSnapshot = readFileSync(snapshot);
    const broken = JSON.parse(read(snapshot));
    broken.managedPages[0].to = '../stray.mdx';
    writeFileSync(snapshot, JSON.stringify(broken));
    assert.throws(() => sync(), /未登记/);
    writeFileSync(snapshot, rawSnapshot);
    // Abrupt exit bypasses both finally and the in-process rollback path.
    const edit = key === 'sky'
      ? source.replace(/^(\*\*本章逐孔配装\*\*.*\[雪拉扎德\]\()#c5-2-2\)/m, '$1#c5-1-2)')
      : source.replace(/^(\| \[杜笃\]\(#dedue\) \| 枪 C\+ )复仇/m, '$1复仇【断点】');
    assert.notEqual(edit,source);
    writeFileSync(fault,edit);
    const child = spawnSync(process.execPath, ['--input-type=module','-e',
      "import {syncGuide} from './scripts/guides/sync.mjs'; syncGuide(process.env.KEY,{afterWrite(){process.exit(87)}});"],
      { cwd:base, env:{ ...process.env, KEY:key, [variable]:fault, [key.toUpperCase() + '_GUIDE_MODE']:'source' } });
    assert.equal(child.status,87,child.stderr.toString());
    assert(existsSync(path.join(base,'.workshop-demo','pending-' + key,'journal.json')));
    sync();
    assert.deepEqual(before().map(r => r[0]), initial.map(r => r[0]));
    assert.equal(digest(readFileSync(other)),otherHash);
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
    console.log(key, declared.length, 'pages, repeat, bad source, snapshot, exception, crashed writer, manual edit OK');
  }
} finally { rmSync(base, { recursive: true, force: true, maxRetries: 3 }); }
