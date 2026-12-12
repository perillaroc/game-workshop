import assert from 'node:assert/strict';
import { activate, browserTest, fits, houses, sizes, sky } from './guide-browser.mjs';

await browserTest(async open => {
  for (const size of sizes) {
    const page = await open(size);
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
    for (const game of [sky, houses]) {
      const isSky = game === sky;
      const back = isSky ? '[data-plan-result]:visible .back' : '[data-dedue] .back';
      const state = isSky ? '[data-plan-result="shield-scherazard"]:visible' : '[data-arrival="4"]:visible';
      const entry = isSky ? 'progress/bose/' : 'summary/teams/?chapter=13#am';
      const actor = isSky ? '[data-plan-result]:visible a[href*="olivier/"]' : '[data-deployment] a[href*="/dedue/"]';
      await page.goto(game.hub);
      await fits(page);
      await activate(page.locator('.field a[href*="' + entry + '"]').first());
      if (isSky) await activate(page.locator('[data-time="2"]'));
      await page.locator(actor).first().waitFor();
      if (isSky) await activate(page.locator('[data-plan="shield-scherazard"]'));
      await page.locator(state).first().waitFor();
      await fits(page);
      const chapter = page.url();
      await activate(page.locator(actor).first());
      await page.locator(back).first().waitFor();
      const detail = page.url();
      await fits(page);
      await activate(page.locator('[data-copy]'));
      await page.getByText('链接已复制').waitFor();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      assert.equal(copied, detail);
      const tab = await open(size);
      await tab.goto(copied);
      await activate(tab.locator(back).first());
      await tab.waitForURL(chapter);
      await tab.reload();
      await tab.locator(state).first().waitFor();
      await tab.close();
      await page.goBack();
      await page.waitForURL(chapter);
      await page.locator(state).first().waitFor();
      await page.goForward();
      await page.waitForURL(detail);
      await page.reload();
      await activate(page.locator(back).first());
      await page.waitForURL(chapter);
      await page.goto(detail.replace(/from=[^&]+/, 'from=https%3A%2F%2Fexample.org'));
      assert.equal(await page.locator(back + ':visible').count(), 0);
      await page.goto(game.guide + (isSky ? 'characters/olivier/#c6-craft' : 'summary/teams/#case-ss'));
      await page.locator('.guide-original[open]').waitFor();
      await fits(page);
      console.log(game.key, size.join('×'), '分享、刷新、往返、历史、无效来源与旧书签通过');
    }
    await page.close();
  }
  const plain = await open(sizes[0], { javaScriptEnabled: false });
  for (const url of [sky.guide + 'progress/bose/', sky.guide + 'characters/olivier/',
    houses.guide + 'summary/teams/', houses.guide + 'blue-lions/dedue/']) {
    await plain.goto(url);
    await plain.locator('.guide-original > summary').tap();
    await plain.locator('.guide-original table').first().waitFor();
    assert(await plain.locator('.guide-original a[href^=https]').count());
    await fits(plain);
  }
  console.log('关闭脚本时四篇原文、表格与出处通过');
});
