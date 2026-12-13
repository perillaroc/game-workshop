// Serve the last accepted B edition over the same origin in a disposable
// browser context. No switch, reset or restore in the working checkout.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync,symlinkSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {root,read} from '../scripts/guides/files.mjs';
import {locationOf,routes,hub} from '../scripts/azuma/catalog.mjs';
import {bookId,shelfKey} from '../src/lib/azuma/journal-model.mjs';
import {browserTest} from './guide-browser.mjs';

const previous='37d98bfcc6a9f40f540c4ac79125fbe3986dc5e1';
const tmp=path.join(root,'.workshop-demo');
mkdirSync(tmp,{recursive:true});
const base=mkdtempSync(path.join(tmp,'azuma-rollback-'));
const archive=path.join(base,'previous.tar');
const url=k=>locationOf.get(k).href;
try {
  execFileSync('git',['archive','--format=tar','--output',archive,previous],{cwd:root});
  execFileSync('tar',['-xf',archive,'-C',base],{cwd:root});
  symlinkSync(path.join(root,'node_modules'),path.join(base,'node_modules'),process.platform==='win32'?'junction':'dir');
  const env={...process.env,AZUMA_GUIDE_MODE:'snapshot',SKY_GUIDE_MODE:'snapshot',HOUSES_GUIDE_MODE:'snapshot',
    SENTINELS_GUIDE_MODE:'snapshot',OCTOPATH_GUIDE_MODE:'snapshot',ASTRO_TELEMETRY_DISABLED:'1'};
  const run=spawnSync(process.execPath,[process.env.npm_execpath,'run','build'],{env,cwd:base,stdio:'inherit'});
  assert.equal(run.status,0,'上一版快照构建失败');
  const dist=path.join(base,'dist');
  for(const target of [hub,...routes.map(r=>r.href)])assert(existsSync(path.join(dist,target,'index.html')),target);
  assert.deepEqual(JSON.parse(read(path.join(base,'public/guides/azuma/data/checks.json'))),
    JSON.parse(read(path.join(root,'public/guides/azuma/data/checks.json'))));
  await browserTest(async open=>{
    const p=await open([390,844]);
    const data=async()=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[shelfKey(bookId(false)),shelfKey(bookId(true))]);
    await p.goto(url('8.5.2')+'#pt-mt-f5');
    await p.waitForSelector('[data-log-open]');
    await p.locator('.az-article [data-check=pt-mt-f5]').check();
    await p.goto(url('5.01'));
    await p.locator('[data-log-pin]').click();
    await p.goto(url('C1')+'#price-choice');
    await p.locator('[data-log-pin]').click();
    const before=await data();
    assert(before.every(Boolean));
    const old=async route=>{
      const pathname=decodeURIComponent(new URL(route.request().url()).pathname);
      const file=path.resolve(dist,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
      assert(file.startsWith(dist+path.sep));
      if(existsSync(file))await route.fulfill({path:file});
      else await route.fulfill({status:404,body:''});
    };
    await p.route('**/*',old);
    await p.goto(hub);
    assert.equal(await p.locator('[data-journal]').count(),0);
    assert.equal(await p.locator('#story-order .az-stops a').count(),6);
    await p.goto(url('8.5.2')+'#pt-mt-f5');
    await p.waitForSelector('.az-panel [data-check=pt-mt-f5]',{state:'attached'});
    await p.goto(url('C1')+'#price-choice');
    assert(!await p.locator('#az-choice-gate').evaluate(g=>g.open));
    assert.deepEqual(await data(),before);
    await p.unroute('**/*',old);
    await p.goto(hub);
    await p.waitForSelector('[data-log-resume]');
    assert.deepEqual(await data(),before);
    await p.goto(url('5.01'));
    await p.waitForSelector('[data-log-pin][aria-pressed=true]');
    await p.goto(url('8.5.2')+'#pt-mt-f5');
    await p.waitForSelector('[data-log-open]');
    assert(await p.locator('.az-article [data-check=pt-mt-f5]').isChecked());
    await p.goto(url('C1')+'#price-choice');
    await p.waitForSelector('[data-log-pin][aria-pressed=true]');
    assert(!await p.locator('#az-choice-gate').evaluate(g=>g.open));
    await p.close();
  });
  console.log('龙之天地 · 同源回退到 '+previous.slice(0,7)+' 再恢复，382 个页面、主册的收藏和勾选与附录记录通过。');
} finally {
  assert(path.dirname(base)===tmp && path.basename(base).startsWith('azuma-rollback-'));
  rmSync(base,{recursive:true,force:true,maxRetries:3});
}
