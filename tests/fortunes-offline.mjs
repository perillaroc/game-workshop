// Exercise the portable reader as an actual local file, with the network disabled.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { root } from '../scripts/fortunes/import.mjs';

const dir=mkdtempSync(join(tmpdir(),'fw-travel-'));
const file=join(dir,'万紫千红 攻略.html');
const front=pathToFileURL(file).href;
const catalog=JSON.parse(readFileSync(join(root,'src/data/fortunes/catalog.json'),'utf8'));
const errors=[],network=[];
const ready=(p,id)=>p.locator('iframe[data-ready="'+id+'"]').waitFor();
const screenshot=async (p,label)=>{
  if(process.env.FW_SHOTS) await p.screenshot({path:join(process.env.FW_SHOTS,label+'.png')});
};
let browser;
try {
  const pack=spawnSync(process.execPath,[join(root,'scripts/fortunes/offline.mjs'),file],{cwd:dir,stdio:'inherit'});
  assert.equal(pack.status,0);
  const executablePath=process.env.CHROMIUM_PATH;
  const channel=!executablePath && process.platform==='win32' && !existsSync(chromium.executablePath())?'msedge':undefined;
  browser=await chromium.launch({executablePath,channel});
  async function open(width,hash=''){
    const p=await browser.newPage({offline:true,viewport:{width,height:920},hasTouch:width<800,colorScheme:'light'});
    p.setDefaultTimeout(10000);
    p.on('pageerror',err=>errors.push(p.url()+' '+err.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(p.url()+' '+m.text().slice(0,160))});
    p.on('request',r=>{if (/^(?:https?|wss?):/.test(r.url()))network.push(r.url());});
    await p.goto(front+hash);
    return p;
  }
  const p=await open(1240);
  await ready(p,'home');
  const body=p.frameLocator('iframe'), control=sel=>body.locator(sel);
  assert.equal(await control('.fw-shelves a').count(),catalog.length);
  await screenshot(p,'首页-离线');
  await control('#fw-kw').fill('安娜');
  await control('#fw-found a').first().click();
  await ready(p,'anna');
  await control('#fw-stock-discount').selectOption('30');
  assert.match(await control('#fw-stock-sum').textContent(),/84,000/);
  await control('#fw-origin').click();
  await ready(p,'home');
  assert.equal(await control('#fw-kw').inputValue(),'安娜');
  await p.locator('#search').click();
  await p.locator('#q').fill('白芷 欧若拉');
  await p.locator('#result a[href="#quests#auroras-request"]').click();
  await ready(p,'quests');
  assert(await control('#auroras-request').evaluate(x=>x.open));
  await p.locator('#back').click();
  await ready(p,'home');
  assert.equal(await control('#fw-kw').inputValue(),'安娜');
  await p.locator('#home').click();
  await p.waitForFunction(()=>location.hash==='#home');
  // Visiting all chapters also runs inline modules, anchors, CSS and data blocks.
  for (const {id} of catalog) {
    await p.evaluate(key=>{location.hash='#'+key},id);
    await ready(p,id);
    assert.equal(await control('.fw-top').getAttribute('data-fw-id'),id);
    assert.equal(await control('.fw-notes a[href^="https:"]').count()>1,true,id);
    assert(await control('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1),id);
  }
  await p.close();
  console.log('单文件导出、首页快查、正文直达和全部 '+catalog.length+' 篇脚本执行通过');
  const phone=await open(375,'#temples');
  const item=k=>phone.frameLocator('iframe').locator(k);
  await ready(phone,'temples');
  await item('[data-three]').tap();
  await item('#auroras-temple select').selectOption('request');
  await item('#auroras-temple a[href*="#auroras-request"]').tap();
  await ready(phone,'quests');
  await phone.locator('#back').tap();
  await ready(phone,'temples');
  assert.match(await item('#fw-prep-sum').textContent(),/40,000/);
  await phone.reload();await ready(phone,'temples');
  assert.match(await item('#fw-prep-sum').textContent(),/40,000/);
  await phone.locator('#theme').tap();
  await screenshot(phone,'手机-离线待办');
  await item('#auroras-temple a[href*="/people/aurora/"]').tap();
  await ready(phone,'aurora');
  assert.equal(await item('html').getAttribute('data-theme'),'dark');
  await item('.fw-steps input[value=main]').check();
  assert(await item('.fw-steps input[value=request]').isDisabled());
  await item('[data-check] a[href*="#late-party"]').tap();
  await ready(phone,'salvation-6');
  assert(await item('#field-tactics').evaluate(el=>el.open));
  await item('[data-late-all]').tap();
  assert.match(await item('[data-late-result]').textContent(),/待补 18 人/);
  await phone.close();
  assert.deepEqual(network,[],'离线浏览不能发起网络请求');
  assert.deepEqual(errors.slice(0,4),[]);
  console.log('断网模式、中文路径、刷新、触控、深色、返回、主殿与终盘联动通过，零网络请求');
} finally {
  await browser?.close();
  rmSync(dir,{recursive:true,force:true});
}
