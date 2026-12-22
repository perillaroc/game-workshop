import assert from 'node:assert/strict';
import { browserTest, houses, activate, fits } from './guide-browser.mjs';
import { views } from './houses-planner-utils.mjs';

await browserTest(async open => {
  for (const size of views) {
    const page = await open(size);
    await page.goto(houses.hub);
    await activate(page.locator('[data-hub-tool]').filter({hasText:'招募条件表'}));
    assert(await page.locator('#trial').evaluate(el=>el.open));
    await activate(page.locator('#gate-alois summary'));
    const conditions = await page.locator('#gate-alois').innerText();
    assert.match(conditions,/支援 无.*主角等级/);
    await fits(page);
    await activate(page.locator('#gate-alois a'));
    const url = page.url().split('#')[0].split('?')[0];
    const main = page.locator('[data-officer]');
    const before = await main.innerText();
    await page.goto(url+'?amount=12&rank=B&bond=A&avatar=female&stage=2&side=6#alois');
    assert.equal(await main.innerText(),before);
    assert.equal(await main.locator('[data-value], [data-training-stage]').count(),0);
    await activate(page.locator('#gate-alois summary'));
    assert((await page.locator('#gate-alois').innerText()).includes('主角等级'));
    await fits(page);
    await page.close();
  }
  const plain = await open([375,812],{javaScriptEnabled:false});
  await plain.goto(houses.guide+'reference/recruitment/#trial');
  await activate(plain.locator('#trial > summary'));
  assert.equal(await plain.locator('[data-requirement]').count(),40);
  console.log('招募表、人物入口、旧参数与无脚本查阅通过');
});
