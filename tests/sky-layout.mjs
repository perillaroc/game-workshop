import assert from 'node:assert/strict';
import path from 'node:path';
import { browserTest, sky, sizes, fits, activate } from './guide-browser.mjs';

await browserTest(async open => {
  for (const size of sizes) {
    const page = await open(size);
    const snap = async name => {
      await fits(page);
      if (process.env.GUIDE_SCREENSHOTS) await page.screenshot({ path: path.join(process.env.GUIDE_SCREENSHOTS, 'sky-' + size[0] + '-' + name + '.png') });
    };
    await page.goto(sky.hub);
    assert.equal(await page.locator('.rail a').count(), 6);
    assert.equal(await page.locator('.actors a').count(), 8);
    await snap('hub');
    await activate(page.locator('.rail a[href*="/bose/"]'));
    await activate(page.locator('[data-time="2"]'));
    await activate(page.locator('[data-plan="shield-scherazard"]'));
    const pair = page.locator('[data-plan-result]:visible .pair');
    await pair.waitFor();
    assert.equal(await pair.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), size[0] === 360 ? 1 : 2);
    await snap('progress');
    await activate(pair.locator('a[href*="olivier/"]'));
    await page.locator('[data-step="c6-1-1"]:visible').waitFor();
    assert.equal(await page.locator('[data-plan-result]:visible .slots span').count(), 6);
    await snap('actor');
    console.log('旅行手册', size.join('×'), '行程、对照、单线通过');
    await page.close();
  }
});
