import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { browserTest, houses, fits } from './guide-browser.mjs';

const {panels}=JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
const roster=panels.characters.rows;
const directory=process.env.GUIDE_SCREENSHOTS;
if(directory) mkdirSync(directory,{recursive:true});
await browserTest(async open=>{
  const page=await open([320,900],{javaScriptEnabled:false,colorScheme:'dark'});
  await page.route('**/*',route=>route.request().resourceType()==='image'?route.abort():route.continue());
  for(const r of roster) {
    for (const b of r.builds) {
      await page.goto(b.url);
      await page.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
      const groups=page.locator('details[data-project]');
      assert.equal(await groups.count(),6);
      await page.emulateMedia({media:'print'});
      const missing=await groups.evaluateAll(list=>list.filter(group=>{
        const row=group.querySelector('dd');
        return !row || row.offsetHeight===0 || row.getBoundingClientRect().height===0;
      }).map(d=>d.id));
      assert.deepEqual(missing,[],b.url+' 打印缺少项目');
      if(directory && ['felix/grappler','lysithea/gremory'].includes(r.id+'/'+b.id)) {
        await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
        await page.pdf({path:join(directory,r.id+'-'+b.id+'.pdf'),format:'A4',margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'}});
        await page.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
      }
      await page.emulateMedia({media:'screen'});
      await groups.evaluateAll(list=>list.forEach(group=>group.open=true));
      const clipped=await page.locator('.build-page :is(article,summary,nav,h1,h2,dt,dd,p,section)').evaluateAll(els=>
        els.filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+3).map(el=>el.tagName+' '+el.className));
      assert.deepEqual(clipped,[],b.url+' 大字号局部裁切');
      await fits(page);
    }
    console.log(r.name,r.builds.length,'条路线的无脚本、无图、深色、两倍字号和打印项目通过。');
  }
  await page.goto(houses.guide+'characters/#journal');
  assert.equal(await page.locator('[data-route-card]').count(),77);
  await fits(page);
});
