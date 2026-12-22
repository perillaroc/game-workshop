import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {browserTest,activate,houses,fits} from './guide-browser.mjs';
const {panels}=JSON.parse(readFileSync('src/data/houses-guide.json'));
const rows=panels.characters.rows;
const requests=[
  ['雷欧妮 猎箭齐发','leonie','sniper'],
  ['主教 传送','linhardt','bishop'],
  ['佩托拉 引敌','petra','dragon-lure'],
];
await browserTest(async open=>{
  for (const size of [[375,812],[1440,900]]) {
    const page=await open(size);
    await page.goto(houses.hub);
    await activate(page.locator('.build-door'));
    const visible=page.locator('[data-member]:visible');
    const form=page.locator('[data-roster]>form');
    const q=form.locator('[name=name]');
    assert.equal(await visible.count(),40);
    for (const [term,person,id] of requests) {
      const target=rows.find(r=>r.id===person).builds.find(b=>b.id===id);
      await q.fill(term);
      const link=page.locator('[data-member='+person+'] [data-route-card][href="'+target.url+'"]:visible');
      await link.waitFor();
      if (person==='petra') {
        assert.equal(await page.locator('[data-hits] a').getAttribute('href'),target.url);
      }
      await fits(page);
      await activate(link);
      assert.equal(new URL(page.url()).pathname,target.url);
      const dialog=page.getByRole('dialog');
      await activate(page.locator('workshop-search .trigger'));
      await dialog.getByRole('searchbox').fill(term);
      await dialog.locator('.status').filter({hasText:/找到 \d+ 条结果/}).waitFor();
      const hits=await dialog.locator('.page-result').evaluateAll(links=>links.map(a=>a.pathname));
      assert(hits.includes(target.url),term+' '+JSON.stringify(hits));
      assert.equal(hits.length,new Set(hits).size);
      await page.keyboard.press('Escape');
      await activate(page.locator('.build-path a').nth(1));
      console.log(size[0],term,target.url,'目录与搜索均可直达');
    }
    await q.fill('弓手');
    assert(await visible.count()>=5);
    await q.fill('');
    await form.locator('[name=edition]').selectOption('base');
    assert.equal(await visible.count(),35);
    assert.equal(await page.locator('[data-member=flayn] [data-route-card]:visible').count(),2);
    await form.locator('[name=edition]').selectOption('paid');
    assert.equal(await visible.count(),5);
    await page.close();
  }
});
