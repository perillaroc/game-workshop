import assert from 'node:assert/strict';
import { activate, browserTest, sky, fits } from './guide-browser.mjs';

await browserTest(async open => {
  const page = await open([768, 1024]);
  const go = suffix => page.goto(sky.guide + suffix);
  const active = page.locator('[data-moment]:visible');
  for (const [place, time] of [['grancel', 3], ['sealed-area', 0]]) {
    await go('progress/' + place + '/');
    await activate(page.locator('[data-time="' + time + '"]'));
    const start = page.url();
    if (place === 'grancel') {
      assert.match(await active.innerText(), /不能互换装备/);
      assert.equal(await active.locator('article').count(), 2);
    } else {
      assert.equal(await active.locator('article').count(), 4);
      assert(!/第四层/.test(await active.innerText()));
    }
    await activate(page.locator('[data-quick="c3-1-5"]'));
    await page.locator('[data-step="c3-1-5"]:visible').waitFor();
    await activate(page.locator('[data-path="c3-2"]'));
    await page.locator('[data-step="c3-2-5"]:visible').waitFor();
    await activate(page.locator('[data-return-stop]:visible'));
    await page.waitForURL(start);
    await fits(page);
    if (place === 'grancel') {
      await activate(page.locator('.guide-reader a[href$="#boss-finale"]'));
      await page.locator('.guide-original[open] #boss-finale').waitFor({ state: 'attached' });
    } else {
      await activate(page.locator('[data-time="1"]'));
      assert.match(await active.innerText(), /阿加特或阵替奥利维尔/);
      await activate(page.locator('[data-time="2"]'));
      assert.match(await active.innerText(), /第四层/);
    }
  }
  await go('progress/ruan/');
  assert(!(await active.locator('[data-members]').innerText()).includes('奥利维尔'));
  await activate(page.getByText('暂离成员与资源交接'));
  await activate(page.locator('[data-origin][href$="#c6-1-2"]'));
  assert.match(await page.locator('[data-step]:visible').innerText(), /转交当前法师/);
  assert.equal(await page.locator('[data-step]:visible article').count(), 0);
  await go('characters/joshua/#装备与配件-1');
  await page.locator('.guide-original[open]').waitFor();
  assert.match(await page.locator('[data-step="c4-1-2"]:visible').innerText(), /群疗也随之消失/);
  await activate(page.locator('.guide-reader a[href$="#arts-by-goal"]'));
  await activate(page.getByRole('link', { name: '回复术·复', exact: true }).first());
  assert.match(await page.locator('[data-art]:visible').innerText(), /水2、空2[\s\S]*40 EP[\s\S]*柏斯/);
  await go('appendix/collectibles-and-clear-save/?region=bose#collect-by-region');
  const boxes = await page.locator('[data-region]:visible').innerText();
  for (const term of ['累计 77', '废坑', '空贼堡垒']) assert(boxes.includes(term));
  console.log('王城战例、共享配装双向返回、封印换人分层、卢安暂离、约书亚旧书签、魔法和收集通过');
});
