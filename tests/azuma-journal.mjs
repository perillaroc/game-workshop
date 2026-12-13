import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {browserTest,fits} from './guide-browser.mjs';
import {defaultSource} from '../scripts/azuma/import.mjs';
import {hub,locationOf} from '../scripts/azuma/catalog.mjs';
import {bookId,encodeSlot,fresh,shelfKey} from '../src/lib/azuma/journal-model.mjs';

const main=bookId(false),secret=bookId(true);
const checks=JSON.parse(readFileSync('public/guides/azuma/data/checks.json'));
const oldIds=new Map(Object.entries(checks.legacy).map(([k,v])=>[v,k]));
const web=checks.items.map(r=>r[0]);
const raw=web.map(k=>oldIds.get(k)||k);
const example={checks:raw,pins:['v2-0-3','pt-mt-f5'],recent:['v2-5-01'],last:{tag:'pt-mt-f5',width:1600,y:4321}};
const hidden={checks:[],pins:['price-choice'],recent:['v2-c1'],last:{tag:'price-choice',width:320,y:500}};
const url=k=>locationOf.get(k).href;
async function download(page,button){
  const [file]=await Promise.all([page.waitForEvent('download'),button.click()]);
  const stream=await file.createReadStream();
  const chunks=[];
  for await(const chunk of stream)chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function offline(open,book,sample){
  const name=book===secret?'关键选择与剧透附录.html':'符文工房 龙之天地 完整攻略.html';
  const file=path.join(process.env.AZUMA_GUIDE_SOURCE||defaultSource,'发布版',name);
  if(!existsSync(file))return {book,revision:1,data:sample};
  const page=await open([1366,860]);
  page.setDefaultTimeout(15000);
  // This context is ephemeral. Seed only the reader's own storage with a synthetic slot.
  await page.addInitScript(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),
    {key:book+'.saves',value:{index:0,slots:[sample,fresh(),fresh()]}});
  await page.goto(pathToFileURL(file).href,{timeout:45000});
  await page.locator('#r-log-btn').click();
  const result=await download(page,page.locator('button[data-export]'));
  assert.equal(result.book,book);
  assert.equal(result.revision,1);
  assert.deepEqual(result.data.checks,sample.checks);
  assert.deepEqual(result.data.pins,sample.pins);
  await page.close();
  console.log(name+' · 已使用真实导出按钮生成独立测试记录。');
  return result;
}

const ready=async p=>{await p.waitForSelector('[data-journal]:not([hidden])');await fits(p);};
const log=p=>p.locator('[data-journal] dialog');
const press=(p,text)=>log(p).getByRole('button',{name:text,exact:true}).click();
const manage=async p=>{
  await p.locator('[data-log-open]').click();
  await press(p,'导入与备份');
};
const attach=async(p,value)=>{
  const text=typeof value==='string'?value:JSON.stringify(value);
  await log(p).locator('input[type=file]').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(text)});
};
const shelf=(p,book=main)=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),shelfKey(book));
const preview=p=>log(p).locator('[data-preview=counts]');
const error=async(p,msg)=>log(p).getByText(msg).waitFor();

await browserTest(async open=>{
  const fromReader=await offline(open,main,example);
  const fromAppendix=await offline(open,secret,hidden);
  const p=await open([1366,850]);
  p.setDefaultTimeout(12000);
  const d=log(p);
  await p.goto(hub);
  await ready(p);
  assert(!await p.locator('[data-log-resume]').isVisible());
  await manage(p);
  await attach(p,fromAppendix);
  await error(p,/所属读物不符/);
  await attach(p,'{');
  await error(p,/有效的 JSON/);
  await attach(p,' '.repeat(2000001));
  await error(p,/文件超过/);
  await attach(p,{book:main,revision:1,data:{...fresh(),checks:[raw[0],'pt-mt-f5','pt-mt-f5','missing',12]}});
  await preview(p).waitFor();
  assert.match(await preview(p).textContent(),/可恢复 1.*待确认 1.*重复 1.*未匹配 1.*字段无效 1/);
  assert.match(await d.locator('.az-proposal').innerText(),/扫神社/);
  const [review]=await Promise.all([p.waitForEvent('popup'),d.locator('.az-proposal a').click()]);
  await ready(review);
  await review.waitForSelector('#goal-0-3-sweep-shrine');
  assert.equal(await shelf(p),null);
  await review.close();
  await press(p,'取消导入');
  await attach(p,fromReader);await preview(p).waitFor();
  assert.match(await preview(p).textContent(),/待确认 122/);
  assert.match(await d.locator('.az-proposal small').nth(1).innerText(),/换成…$/);
  await press(p,'确认合并');
  assert.equal((await shelf(p)).slots[0].checks.length,788);
  await attach(p,fromReader);await preview(p).waitFor();
  assert.equal(await d.locator('[name=log-target]').inputValue(),'1');
  await d.getByLabel(/选择全部 122 个候选/).check();
  await press(p,'确认合并');
  let saved=await shelf(p);
  assert.deepEqual(saved.slots[1].checks,web);
  assert.equal(saved.index,1);
  assert(!('y' in saved.slots[1].last));
  const exported=await download(p,d.getByText('导出第 2 份'));
  assert.equal(exported.revision,2);
  assert.equal(exported.book,main);
  assert.deepEqual(exported.data,saved.slots[1]);
  await attach(p,exported);await preview(p).waitFor();
  assert.match(await preview(p).textContent(),/待确认 0/);
  assert.equal(await d.locator('[name=log-target]').inputValue(),'2');
  await press(p,'确认合并');
  assert.deepEqual((await shelf(p)).slots[2],exported.data);
  await attach(p,encodeSlot(main,{...fresh(),pins:['v2-5-01']}));
  await preview(p).waitFor();
  await d.locator('[name=log-method]').selectOption('replace');
  assert(await d.getByText('确认覆盖',{exact:true}).isDisabled());
  await d.getByLabel(/确认用导入内容覆盖/).check();
  await press(p,'确认覆盖');
  assert.equal((await shelf(p)).slots[2].checks.length,0);
  const before=await download(p,d.getByText('导出操作前备份'));
  assert.deepEqual(before.data,exported.data);
  await p.reload();await ready(p);await manage(p);
  await press(p,'撤销上次操作');await press(p,'确认操作');
  assert.deepEqual((await shelf(p)).slots[2],before.data);
  await press(p,'清空本份');await press(p,'确认操作');
  assert.deepEqual((await shelf(p)).slots[2],fresh());
  assert.equal((await shelf(p)).slots[1].checks.length,910);
  await press(p,'第 2 份');
  await press(p,'完成进度');
  await d.locator('[name=log-filter]').selectOption('雪狼岳');
  assert.equal(await d.locator('.az-log-list a').count(),11);
  await d.locator('.az-log-list a').filter({hasText:'岳蛙05'}).click();
  await ready(p);
  const mark=p.locator('.az-article input[data-check=pt-mt-f5]');
  await p.waitForSelector('.az-panel [data-check=pt-mt-f5]');
  assert(await mark.isChecked());
  await mark.uncheck();await p.reload();await ready(p);
  assert(!await mark.isChecked());
  await p.locator('[data-log-open]').click();
  await d.locator('[data-check=pt-mt-f5]').check();
  await press(p,'关闭');
  assert(await mark.isChecked());
  await p.goto(url('5.10'));await ready(p);
  await p.locator('[data-log-pin]').click();
  const code=await p.locator('[data-journal]').getAttribute('data-code');
  await p.goto(hub);await ready(p);
  await p.locator('[data-log-resume]').click();
  assert(new URL(p.url()).pathname===url('5.10'));
  await ready(p);
  saved=await shelf(p);
  assert(saved.slots[1].pins.includes(code));
  assert(!saved.slots[0].pins.includes(code));
  await p.setViewportSize({width:320,height:750});
  await p.goto(url('C1')+'#sec-v2-c1-1');await ready(p);
  assert(!await p.locator('#az-choice-gate .az-article').isVisible());
  await manage(p);await attach(p,exported);await error(p,/所属读物不符/);
  await attach(p,fromAppendix);await preview(p).waitFor();
  await press(p,'确认合并');
  const appendix=await download(p,d.getByText('导出第 1 份'));
  assert.equal(appendix.book,secret);
  assert.deepEqual(appendix.data.pins,hidden.pins);
  await attach(p,appendix);await preview(p).waitFor();await press(p,'确认合并');
  assert.deepEqual((await shelf(p,secret)).slots[1],appendix.data);
  await press(p,'关闭');
  assert(!await p.locator('#az-choice-gate .az-article').isVisible());
  await p.locator('#az-choice-gate summary').click();
  await p.waitForSelector('#az-choice-gate[open]');
  await p.locator('[data-log-pin]').click();
  assert.deepEqual(await shelf(p),saved);
  assert.notDeepEqual((await shelf(p,secret)).slots[1].pins,hidden.pins);
  await p.close();

  for(const mode of ['disabled','full','damaged']) {
    const page=await open([390,820]);
    await page.addInitScript(({key,mode})=>{
      if(mode==='disabled')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError');}});
      if(mode==='full')Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError');};
      if(mode==='damaged')localStorage.setItem(key,'{"revision":999}');
    },{key:shelfKey(main),mode});
    await page.goto(url('0.3'));await ready(page);
    await page.locator('.az-ledger>.az-log-warn').waitFor();
    await page.locator('#goal-0-3-sweep-shrine').check();
    await manage(page);
    const copy=await download(page,log(page).getByText('导出第 1 份'));
    assert.deepEqual(copy.data.checks,['goal-0-3-sweep-shrine']);
    if(mode==='damaged')assert.deepEqual(await shelf(page),{revision:999});
    await page.close();
  }
  const noScript=await open([390,850],{javaScriptEnabled:false});
  for(const id of ['line-v2-c1-1','sec-v2-c1-1','fig-ch-two','price-choice']){
    await noScript.goto(url('C1')+'#'+id);
    assert(!await noScript.locator('#az-choice-gate .az-article').isVisible());
  }
  await noScript.close();
});
console.log('离线导出、预览与跳过、主册和附录各自恢复、勾选互通、收藏、撤销、受限存储及无脚本警告通过。');
