import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activate, browserTest, houses } from './guide-browser.mjs';
import { capture } from './houses-planner-utils.mjs';
import { journalKey } from '../src/lib/houses-journal.mjs';
import { sampleBook } from './houses-journal-fixtures.mjs';

const guide=houses.guide;
const url=guide+'characters/?house=gd&chapter=7#journal';
const read=page=>page.evaluate(key=>localStorage.getItem(key),journalKey);
const seed=async(page,book)=>{
  await page.goto(guide+'characters/');
  await page.evaluate(([key,raw])=>localStorage.setItem(key,raw),[journalKey,typeof book==='string'?book:JSON.stringify(book)]);
  await page.goto(url);
};
const downloaded=async button=>{
  const [file]=await Promise.all([button.page().waitForEvent('download'),activate(button)]);
  return readFileSync(await file.path(),'utf8');
};
async function focused(locator) {
  await locator.waitFor();
  await locator.evaluate(el=>new Promise(r=>requestAnimationFrame(()=>r())));
  assert(await locator.evaluate(el=>el===document.activeElement),String(locator));
}
await browserTest(async open=>{
  for (const [w,h,theme,font] of [[320,740,'dark',125],[375,812,'light',100],[1440,900,'dark',125],[1440,900,'light',100]]) {
    const page=await open([w,h],{colorScheme:theme});
    await page.addInitScript(percent=>document.addEventListener('DOMContentLoaded',()=>{
      document.documentElement.style.setProperty('font-size',percent+'%','important');
    }),font);
    const J=s=>page.locator('#journal '+s);
    const click=s=>activate(J(s));
    const book=sampleBook();
    book.profiles[1].name='金鹿'+'ABC'.repeat(20);
    await seed(page,book);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
    const flag=J('[data-record-event=lorenz] [data-event-flag=reward]');
    await click('[data-log-section=events] > summary');
    for (const state of [true,false]) {
      if (w<1000) await flag.tap(); else {await flag.focus();await flag.press('Space');}
      await focused(flag);
      assert.equal(await flag.isChecked(),state);
      assert.equal(JSON.parse(await read(page)).profiles[1].records.events.lorenz.reward,state);
    }
    await click('[data-log-section=events] > summary');
    if (w<1000) {
      await J('[data-profile-switch]').selectOption('blue');
      await activate(J('button').filter({hasText:'切换周目'}));
    } else {
      await J('[data-profile-switch]').focus();
      await page.keyboard.press('Home');
      await page.keyboard.press('Tab');
      await focused(J('button').filter({hasText:'切换周目'}));
      await page.keyboard.press('Enter');
    }
    await focused(J('[data-journal-message]'));
    const before=await read(page);
    assert.equal(JSON.parse(before).active,'blue');
    assert.deepEqual(JSON.parse(before).profiles[1].records,book.profiles[1].records);
    await click('[data-backup] summary');
    const file=await downloaded(J('[data-export-book=all]'));
    await J('[data-import-book]').setInputFiles({name:'全部.json',mimeType:'application/json',buffer:Buffer.from(file)});
    if (w<1000) await J('[data-conflict-mode]').selectOption('replace');
    else {
      await J('[data-conflict-mode]').focus();
      await page.keyboard.press('End');
    }
    await focused(J('[data-conflict-mode]'));
    assert.equal(await J('[data-conflict-mode]').inputValue(),'replace');
    if (w>=1000) {
      await page.keyboard.press('Tab');
      await focused(J('[data-confirm-replace]'));
      await page.keyboard.press('Tab');
      await focused(J('[data-cancel=import]'));
    }
    if (font===125) await capture(page,'大字覆盖确认-'+theme,'[data-import-preview]');
    await click('[data-cancel=import]');
    await focused(J('[data-import-book]'));
    await click('[data-erase-book] summary');
    await click('[data-erase=all]');
    await focused(J('[data-erase-preview] .note'));
    if (w>=1000) {
      await page.keyboard.press('Tab');
      await focused(J('[data-erase-preview] > button'));
      await page.keyboard.press('Tab');
      await focused(J('[data-cancel=erase]'));
    }
    await capture(page,'删除前检查-'+theme,'[data-erase-book]');
    await click('[data-cancel=erase]');
    await focused(J('[data-erase=all]'));
    assert.equal(await read(page),before);
    await page.close();
  }

  const page=await open([375,812]);
  const J=s=>page.locator('#journal '+s);
  const old=sampleBook();
  old.version=1;
  old.profiles.forEach(p=>delete p.records);
  await seed(page,old);
  await J('[data-profile]').waitFor();
  assert.deepEqual(JSON.parse(await read(page)),old);
  await activate(J('[data-backup] summary'));
  const upgraded=JSON.parse(await downloaded(J('[data-export-book=all]')));
  assert.equal(upgraded.version,2);
  assert.deepEqual(upgraded.profiles[1].at,old.profiles[1].at);
  assert.deepEqual(upgraded.profiles[1].records.members,{});
  assert.deepEqual(JSON.parse(await read(page)),old);
  const unknown=sampleBook();
  const records=unknown.profiles[1].records;
  records.members.retired='left';
  records.events.obsolete={prepare:true};
  records.teams['gd-7'].lineup.order.push('former');
  await seed(page,unknown);
  await J('[data-log-section=team]').waitFor();
  const notice=await J('[data-journal-body] > .note').innerText();
  for (const id of ['retired','obsolete','former']) assert(notice.includes(id),notice);
  await capture(page,'旧标识保留','#journal');
  await activate(J('[data-backup] summary'));
  assert.deepEqual(JSON.parse(await downloaded(J('[data-export-book=all]'))).profiles,unknown.profiles);
  await activate(J('[data-profile-action=save]'));
  assert.deepEqual(JSON.parse(await read(page)).profiles[1].records,records);
  const [peer]=await Promise.all([page.waitForEvent('popup'),page.evaluate(path=>{window.open(path,'_blank');},url)]);
  await peer.locator('[data-profile]').waitFor();
  await peer.evaluate(([key,b])=>localStorage.setItem(key,JSON.stringify(b)),[journalKey,sampleBook()]);
  await activate(J('[data-profile-action=save]'));
  assert.match(await J('[data-journal-message]').innerText(),/其他页面/);
  assert.deepEqual(JSON.parse(await read(page)),sampleBook());
  await peer.close();
  await seed(page,'broken/');
  assert.match(await J('[data-journal-message]').innerText(),/损坏/);
  assert.equal(await downloaded(J('[data-journal-body] button')),'broken/');
  assert.equal(await read(page),'broken/');
  await page.close();

  const publicPages=[
    [guide+'summary/teams/?house=gd&chapter=7#academy','[data-academy]'],
    [guide+'church/cyril/?house=gd&chapter=7#cyril','[data-log-person=cyril]'],
    [guide+'reference/recruitment/?house=gd&chapter=7&unit=leonie#trial','#trial [data-verdict]'],
    [guide+'characters/?house=gd&chapter=7&left=leonie&right=cyril#compare','#compare [data-study]']
  ];
  const visitor=await open([1440,900]);
  const requests=[];
  visitor.on('request',req=>requests.push(decodeURIComponent(req.url())));
  await visitor.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async url=>{window.copied=url;}
  }}));
  for (const [path,selector] of publicPages) {
    await visitor.goto(path);
    await visitor.locator(selector).first().waitFor();
    assert.equal(await read(visitor),null);
  }
  const privateBook=sampleBook();
  privateBook.profiles[1].name='secret-playthrough';
  privateBook.profiles[1].records.goals.cyril.text='private-notes';
  await seed(visitor,privateBook);
  for (const [path,selector] of publicPages) {
    await visitor.goto(path);
    await visitor.locator(selector).first().waitFor();
    await activate(visitor.locator('.guide-reader [data-copy]'));
    const copied=await visitor.evaluate(()=>window.copied);
    assert.equal(copied,visitor.url());
    assert.doesNotMatch(decodeURIComponent(copied),/secret-playthrough|private-notes|lineup|profile|journal|reserve/);
    assert.deepEqual(JSON.parse(await read(visitor)),privateBook);
  }
  assert(!requests.some(u=>/secret-playthrough|private-notes/.test(u)));
  await visitor.close();
  const blocked=await open([375,812]);
  await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('','SecurityError');}}));
  await blocked.goto(url);
  assert.match(await blocked.locator('[data-journal-message]').innerText(),/禁止保存/);
  await blocked.goto(publicPages.at(-1)[0]);
  await blocked.locator('#compare [data-study]').first().waitFor();
  await blocked.close();
});
console.log('匿名查阅、分享隐私、旧版与未知标识导出、并发保护、禁用存储、深浅色、125% 字号与焦点回程通过');
