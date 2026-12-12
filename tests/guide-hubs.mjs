import assert from 'node:assert/strict';
import { browserTest, sky, houses, fits } from './guide-browser.mjs';

await browserTest(async open => {
  const page = await open();
  for (const [site, target, selector] of [
    [sky, 'progress/bose/', '[data-progress]'], [houses, 'summary/teams/?chapter=13#am', '[data-deployment=am]'],
  ]) {
    await page.goto(site.hub);
    await page.locator('.field a[href*="' + target + '"]').first().click();
    await page.locator(selector).first().waitFor();
    assert(await page.locator('.handbook-heading a').last().getAttribute('href') === site.guide + target.split('/')[0] + '/');
    assert(await page.locator('.sidebar-content a[href$="#guide-index"]').count());
    assert(await page.locator('.pagination-links a').count());
    await fits(page);
  }
  await page.goto('/games/fire-emblem-engage/');
  assert.equal(await page.locator('.field').count(), 0);
  await page.locator('.game-banner a').first().click();
  await page.locator('.pagination-links a').first().click();
  assert(page.url().includes('/games/fire-emblem-engage/guide/'));
  console.log('两个专区、页头、侧栏及结合目录和翻页通过');
});
