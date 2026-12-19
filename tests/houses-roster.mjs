import assert from 'node:assert/strict';
import { browserTest, activate, houses, fits } from './guide-browser.mjs';

await browserTest(async open => {
  const page = await open([360,800]);
  await page.goto(houses.hub);
  await activate(page.locator('.school a[href$="/characters/"]'));
  const name = page.locator('[data-roster] input[name=name]');
  const results = page.locator('[data-member]:visible');
  for (const text of ['贝雷特','贝雷丝']) {
    await name.fill(text);
    assert.equal(await results.count(), 1);
    assert.equal(await results.getAttribute('data-member'), 'byleth');
  }
  await name.fill('');
  const form = page.locator('[data-roster] > form');
  await form.locator('[name=edition]').selectOption('base');
  assert.equal(await results.count(), 35);
  await page.locator('[data-member=jeritza]').waitFor();
  await form.locator('[name=group]').selectOption({label:'免费更新'});
  assert.equal(await results.count(),1);
  await form.locator('[name=route]').selectOption('cf');
  assert.match(await results.innerText(), /红花/);
  await fits(page);
  await name.fill('无结果');
  assert.equal(await results.count(),0);
  await activate(form.locator('a'));
  assert.equal(await results.count(),40);
  assert.equal(await page.locator('.handbook-heading nav a').last().getAttribute('href'), houses.hub + '#guide-index');
  console.log('手机姓名、所属、版本、路线、无结果与无父目录回退通过');
});
