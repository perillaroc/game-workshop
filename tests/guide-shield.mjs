import assert from 'node:assert/strict';
import { browserTest, sky } from './guide-browser.mjs';

await browserTest(async open => {
  const page = await open();
  await page.goto(sky.guide + 'progress/bose/#party-now-2');
  await page.locator('[data-time="2"]').click();
  for (const plan of ['early', 'shield-olivier', 'shield-scherazard']) {
    await page.locator('[data-plan="' + plan + '"]').click();
    await page.locator('[data-plan="' + plan + '"][aria-current]').waitFor();
    const url = page.url();
    const result = page.locator('[data-plan-result]:visible');
    assert.equal(await result.count(), 1);
    await result.getByText('看奥利维尔的同线回路').click();
    await page.waitForURL(url => url.hash === '#c6-1-1');
    const txt = await result.innerText();
    if (plan === 'shield-scherazard') {
      for (const term of ['HP2', '大地之墙', '仅少泰坦之咆哮', '回复术·复']) assert(txt.includes(term), term);
      assert.equal(await result.locator('.slots span').count(), 6);
    } else assert(txt.includes(plan === 'early' ? '命中2' : '泰坦之咆哮'));
    await result.locator('.back').click();
    await page.waitForURL(url);
    assert.equal(await result.getAttribute('data-plan-result'), plan);
  }
  console.log('柏斯三种分法与奥利维尔往返通过');
});
