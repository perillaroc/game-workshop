import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import { join } from 'node:path';
import {browserTest,activate,houses,fits} from './guide-browser.mjs';

const rows=JSON.parse(readFileSync('src/data/houses-guide.json')).panels.characters.rows;
const people=rows.filter(row=>row.builds && (!process.env.BUILD_PEOPLE || process.env.BUILD_PEOPLE.split(',').includes(row.id)));
const dir=process.env.GUIDE_SCREENSHOTS;
if (dir) mkdirSync(dir,{recursive:true});
const shot=async (page,id,w)=>{
  if (dir) await page.screenshot({path:join(dir,id+'-'+w+'.png')});
};
assert(people.length);
await browserTest(async open=>{
 for(const size of [[375,812],[1440,900]]) {
  const page=await open(size);
  for (const person of people) {
    const home=person.url.split('#')[0];
    await page.goto(home);
    const cards=page.locator('[data-build-card]');
    assert.equal(await cards.count(),person.builds.length);
    await fits(page);
    await shot(page,person.id,size[0]);
    for (const [i,b] of person.builds.entries()) {
      assert((await cards.nth(i).innerText()).includes(b.condition.split(' · 一周目')[0]));
      await activate(cards.nth(i));
      assert.deepEqual(await page.locator('.build-tabs a').evaluateAll(links=>links.slice(1).map(a=>a.pathname)),person.builds.map(x=>x.url));
      assert.equal(await page.locator('#'+b.id+'-kit nav a').count(),person.builds.length-1);
      assert.equal(new URL(page.url()).pathname,b.url);
      assert.equal(await page.locator('.build-tabs [aria-current=page]').count(),1);
      await fits(page);
      await shot(page,person.id+'-'+b.id,size[0]);
      if(await page.locator('.projects').count()) {
        const details=page.locator('[data-project]');
        assert.equal(await details.count(),6);
        for (const d of await details.all()) {
          await activate(d.locator('summary'));
          assert(await d.locator('dl').isVisible());
          await fits(page);
        }
        await page.locator('.projects').evaluate(el=>el.scrollIntoView());
        await shot(page,person.id+'-'+b.id+'-projects',size[0]);
      }
      await activate(page.locator('.build-quick a').last());
      const fragment='#'+b.id+'-example';
      assert.equal(new URL(page.url()).hash,fragment);
      await page.reload();
      assert(await page.locator(fragment+' figure').isVisible());
      await fits(page);
      await activate(page.locator('.build-tabs a').first());
      assert.equal(new URL(page.url()).hash,'#routes');
    }
    console.log(size[0],person.name,person.builds.length,'条总览、配置、战例与返回通过');
  }
  await page.close();
 }
});
