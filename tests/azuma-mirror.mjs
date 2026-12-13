import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {load} from 'cheerio';
import {hub,routes,id} from '../scripts/azuma/catalog.mjs';
import {root,read,digest} from '../scripts/guides/files.mjs';
import {browserTest} from './guide-browser.mjs';

export async function verifyAzumaMirror(copy) {
  assert(!existsSync(path.resolve(copy,'../../games/Rune Factory Guardians of Azuma')));
  const relative='src/data/azuma/manifest.json';
  const manifest=JSON.parse(read(path.join(root,relative)));
  assert.deepEqual(JSON.parse(read(path.join(copy,relative))),manifest);
  for(const [file,hash] of Object.entries(manifest.files)) {
    if(file.startsWith('public/'))assert.equal(digest(read(path.join(copy,'dist',file.slice(7)))),hash,file);
  }
  const signature=(base,url)=>{
    const $=load(read(path.join(base,'dist',url,'index.html')));
    return digest(JSON.stringify([
      $('title').text(),$('meta[name=robots]').attr('content'),$('html').attr('data-pagefind-ignore'),
      $('h1').text(),$('.az-article').text().replace(/\s+/g,''),
      $('[id]').toArray().map(el=>el.attribs.id),
      $('.az-article a[href],.az-hub a[href],.az-related a[href]').toArray().map(el=>el.attribs.href),
      $('.az-article img').toArray().map(el=>[el.attribs.src,el.attribs.alt]),
    ]));
  };
  for(const url of [hub,...routes.map(r=>r.href)])assert.equal(signature(copy,url),signature(root,url),url);
  await browserTest(async open=>{
    const page=await open([390,844]);
    await page.goto(hub);
    const list=await page.evaluate(async game=>{
      const index=await import('/pagefind/pagefind.js');
      const scope=await index.search(null,{filters:{game}});
      return scope.results.length;
    },id);
    assert.equal(list,381);
    await page.goto(hub+'#build-iroha');
    await page.waitForSelector('.az-article[data-az-chapter="5.01"]');
    await page.locator('[data-log-pin]').click();
    await page.goto(hub+'#pt-mt-f5');
    await page.locator('.az-article input[data-check=pt-mt-f5]').check();
    await page.reload();
    await page.waitForSelector('[data-journal]:not([hidden])');
    assert(await page.locator('.az-article input[data-check=pt-mt-f5]').isChecked());
    await page.locator('[data-log-open]').click();
    await page.getByRole('button',{name:'收藏与最近'}).click();
    await page.locator('.az-log-link').filter({hasText:'伊吕波'}).first().click();
    await page.waitForSelector('[data-log-pin][aria-pressed=true]');
    await page.close();
  },copy);
  console.log('龙之天地独立构建 · 382 个页面、资源、目录与深链、381 个检索入口、人物收藏和地图勾选一致。');
}
