import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activate, browserTest, houses } from './guide-browser.mjs';
import { capture, views } from './houses-planner-utils.mjs';
import { journalKey } from '../src/lib/houses-journal.mjs';
import { sampleBook } from './houses-journal-fixtures.mjs';

const url=houses.guide+'characters/#journal';
await browserTest(async open=>{
  for (const size of views) {
    const book=sampleBook();
    let page=await open(size);
    const J=s=>page.locator('#journal '+s);
    const click=s=>activate(J(s));
    const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),journalKey);
    const openBackup=()=>click('[data-backup] summary');
    const download=async selector=>{
      const [file]=await Promise.all([page.waitForEvent('download'),click(selector)]);
      assert.match(file.suggestedFilename(),/\.json$/);
      return readFileSync(await file.path(),'utf8');
    };
    const upload=async text=>{
      await J('[data-import-book]').setInputFiles({name:'手账.json',mimeType:'application/json',buffer:Buffer.from(text)});
      await J('[data-import-preview] :is(h3,.note)').first().waitFor();
    };
    await page.goto(url);
    await page.evaluate(([key,b])=>localStorage.setItem(key,JSON.stringify(b)),[journalKey,book]);
    await page.reload();
    await openBackup();
    const all=await download('[data-export-book=all]');
    const one=await download('[data-export-book=one]');
    assert.deepEqual(JSON.parse(one).profiles,[book.profiles[1]]);
    assert.deepEqual(JSON.parse(all).profiles,book.profiles);
    await page.close();
    page=await open(size);
    await page.goto(url);
    assert.equal(await read(),null);
    await openBackup();
    await upload(all);
    assert.match(await J('[data-import-preview]').innerText(),/新增 2 个周目，替换 0 个周目/);
    assert.match(await J('[data-import-preview]').innerText(),/目标 1 · 日历 1 · 编队 1/);
    assert.equal(await read(),null);
    await capture(page,'备份预览','[data-backup]');
    await click('[data-accept=import]');
    assert.deepEqual(await read(),book);
    await openBackup();
    for (const [file,reason] of [['{',/损坏/],[all.replace('"version": 2','"version": 9'),/版本/],
      [all.replace('cyril','retired'),/未识别人物/],[all.replace('"lorenz": {','"retired": {'),/未识别事项/]]) {
      await upload(file);
      assert.match(await J('[data-import-preview]').innerText(),reason);
      assert.equal(await J('[data-accept=import]').count(),0);
      assert.deepEqual(await read(),book);
    }
    await upload(one);
    assert.equal(await J('[data-conflict-mode]').inputValue(),'copy');
    assert.match(await J('[data-import-preview]').innerText(),/副本 1/);
    await click('[data-cancel=import]');
    assert.deepEqual(await read(),book);
    await upload(one.replace('金鹿 · 弓队','金鹿 · 另一个进度'));
    await J('[data-conflict-mode]').selectOption('replace');
    assert(await J('[data-accept=import]').isDisabled());
    await capture(page,'覆盖确认','[data-import-preview]');
    const check=J('[data-confirm-replace]');
    if (size[0]<1000) await check.tap(); else await check.press('Space');
    await click('[data-accept=import]');
    assert.equal((await read()).profiles[1].name,'金鹿 · 另一个进度');
    assert.deepEqual((await read()).profiles[0],book.profiles[0]);
    await page.evaluate(()=>{
      localStorage.setItem('other-guide','safe');
      sessionStorage.setItem('houses.lineup.v1.gold','temp');
      sessionStorage.setItem('houses.lineup.v1.blue','temp');
    });
    await click('[data-erase-book] summary');
    await click('[data-erase=one]');
    const before=await read();
    await click('[data-cancel=erase]');
    assert.deepEqual(await read(),before);
    await click('[data-erase=one]');
    await click('[data-accept=erase]');
    assert.deepEqual((await read()).profiles,[book.profiles[0]]);
    assert.deepEqual(await page.evaluate(()=>['gold','blue'].map(k=>sessionStorage.getItem('houses.lineup.v1.'+k))),[null,'temp']);
    await openBackup();
    await upload(one);
    await click('[data-accept=import]');
    assert.deepEqual(await read(),{...book,active:'blue'});
    await openBackup();
    await upload(one);
    await click('[data-accept=import]');
    assert.equal((await read()).profiles.length,3);
    assert.deepEqual((await read()).profiles.slice(0,2),book.profiles);
    await click('[data-erase-book] summary');
    await click('[data-erase=all]');
    assert.equal(JSON.parse(await download('[data-erase-preview] > button')).profiles.length,3);
    await capture(page,'清空范围','[data-erase-book]');
    await click('[data-accept=erase]');
    assert.equal(await read(),null);
    assert.deepEqual(await page.evaluate(()=>[sessionStorage.getItem('houses.lineup.v1.blue'),localStorage.getItem('other-guide')]),[null,'safe']);
    await page.evaluate(([key,b])=>{
      localStorage.setItem(key,JSON.stringify(b));
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if (k===key) throw new DOMException('','QuotaExceededError');
        return original.call(this,k,v);
      };
    },[journalKey,book]);
    await click('[data-journal-refresh]');
    await openBackup();
    await upload(one);
    await click('[data-accept=import]');
    assert.match(await J('[data-journal-message]').innerText(),/空间不足.*未保存/);
    assert.deepEqual(await read(),book);
    assert.deepEqual(JSON.parse(await download('[data-export-book=all]')).profiles,book.profiles);
    await page.close();
  }
});
console.log('触屏与键盘下载、空白恢复、取消、重复导入、替换、删除、单独导回、写入失败和存储隔离通过');
