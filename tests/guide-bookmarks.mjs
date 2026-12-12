import assert from 'node:assert/strict';
import { browserTest, sky, houses, activate } from './guide-browser.mjs';

await browserTest(async open => {
  const page = await open();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable:true, value:{ writeText:async () => { throw new Error('denied'); } } });
  });
  const original = page.locator('.guide-original');
  const shown = async id => page.waitForFunction(key => {
    const rect = document.getElementById(key)?.getBoundingClientRect();
    const top = document.querySelector('header.header')?.getBoundingClientRect().bottom ?? 0;
    return rect && rect.top >= top - 1 && rect.top < innerHeight;
  }, id);
  await page.goto(sky.guide + 'characters/joshua/#装备与配件-1');
  await shown('装备与配件-1');
  assert.equal(await page.locator('[data-step]:visible').getAttribute('data-step'), 'c4-1-2');
  assert.match(await page.locator('.guide-original #装备与配件-1').evaluate(h => h.parentElement.nextElementSibling.textContent), /拳剑/);
  await page.goto(houses.guide + 'summary/teams/?route=am&chapter=13#case-ss');
  await shown('case-ss');
  assert.equal(await page.locator('[data-deployment]:visible').getAttribute('data-deployment'), 'ss');
  await activate(original.locator(':scope > summary'));
  await activate(page.locator('[data-deployment=ss] a[href="#case-ss"]'));
  await page.locator('.guide-original[open]').waitFor();
  await shown('case-ss');
  await page.goto(houses.guide + 'summary/roster/');
  await page.waitForURL(url => url.pathname === houses.guide + 'characters/');
  await page.locator('[data-roster]').waitFor();
  for (const url of [
    sky.guide + 'characters/olivier/#c6-1-1',
    sky.guide + 'characters/olivier/?from=sealed-area#c6-1-1',
    houses.guide + 'blue-lions/dedue/?from=teams&route=cf&chapter=13#dedue',
    houses.guide + 'blue-lions/dedue/?from=teams&route=am&chapter=23#dedue',
    houses.guide + 'blue-lions/dedue/#dedue',
  ]) {
    await page.goto(url);
    assert.equal(await page.locator('.guide-reader .back:visible').count(), 0, url);
    await activate(page.locator('[data-copy]'));
    const fallback = page.getByLabel('当前链接');
    assert.equal(await fallback.inputValue(), page.url());
    assert(await fallback.evaluate(input => input.selectionStart === 0 && input.selectionEnd === input.value.length));
  }
  await page.goto(sky.guide + 'progress/bose/?plan=shield-scherazard#party-now-2');
  assert(!await original.evaluate(el => el.open));
  await shown('party-now-2');
  console.log('重复标题、冲突片段、重复打开、旧名册、无来源与错误来源、复制失败回退通过');
});
