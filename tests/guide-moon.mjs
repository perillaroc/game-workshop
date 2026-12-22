import assert from 'node:assert/strict';
import { browserTest, houses } from './guide-browser.mjs';

await browserTest(async open => {
  const page = await open();
  await page.goto(houses.guide + 'summary/teams/?chapter=13#am');
  const url = page.url();
  assert.deepEqual(await page.locator('[data-arrival]:visible').evaluateAll(els => els.map(el => el.dataset.arrival)), ['2', '4', '3']);
  await page.getByText('查杜笃归队条件').click();
  const actor = page.locator('[data-dedue]');
  await actor.locator('summary').filter({hasText:'查看归队与外传条件'}).click();
  const text = await actor.innerText();
  for (const term of ['缺席', '弱者之战', '存活', '枪 C+ 复仇', '第 16 章', '战后归队']) assert(text.includes(term), term);
  await actor.locator('.back').click();
  await page.waitForURL(url);
  console.log('苍月三批到场、杜笃缺席与条件归队、个人战技、返回通过');
});
