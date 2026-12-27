import assert from 'node:assert/strict';
import path from 'node:path';
import { activate, browserTest, fits, houses, sizes } from './guide-browser.mjs';

await browserTest(async open => {
  for (const size of sizes) {
    const page = await open(size);
    async function snap(name) {
      await fits(page);
      if (process.env.GUIDE_SCREENSHOTS) await page.screenshot({ path:path.join(process.env.GUIDE_SCREENSHOTS, 'houses-' + size[0] + '-' + name + '.png') });
    }
    await page.goto(houses.hub);
    await snap('hub');
    await activate(page.locator('[data-war=am]'));
    await snap('orders');
    await activate(page.getByText('查杜笃归队条件'));
    await snap('actor');
    await activate(page.locator('[data-back]'));
    await page.waitForURL(url => url.hash === '#am' && url.search === '?chapter=13');
    console.log('苍月', size.join('×'), '出击与杜笃通过');
    await page.close();
  }
  const page = await open([768,1024]);
  const go = route => page.goto(houses.guide + route);
  const route = id => page.locator('[data-deployment="' + id + '"]:visible');
  for (const [id, count] of [['cf',11], ['ss',8], ['am',9], ['vw',9]]) {
    await go('summary/teams/?chapter=13#' + id);
    assert.equal(await page.locator('[data-deployment]:visible').count(),1);
    if (id === 'cf') {
      assert.match(await route(id).locator('[data-limit]:visible').innerText(), /11 人/);
      assert.match(await route(id).innerText(), /伊艾里扎/);
    } else {
      const batch = route(id).locator('[data-arrival]');
      assert.equal(await batch.evaluateAll(els => els.reduce((s,e) => s + +e.dataset.arrival,0)), count);
      assert.match(await batch.last().innerText(), /第 9 列/);
    }
    await activate(route(id).locator('a[href="#case-' + id + '"]'));
    await page.locator('.guide-original[open] #case-' + id).waitFor({state:'attached'});
    await fits(page);
  }
  await go('summary/teams/?chapter=22#vw');
  await activate(page.locator('[data-war-link=cf]'));
  assert.equal(new URL(page.url()).searchParams.get('chapter'),'13');
  assert.equal(await page.locator('[data-limit]:visible').getAttribute('data-limit'),'13');
  for (const query of ['chapter=22','chapter=invalid','chapter=13&chapter=17']) {
    await go('summary/teams/?' + query + '#cf');
    await page.locator('[data-range-alert]:visible').waitFor();
    assert.equal(await page.locator('[data-limit]:visible').count(),0);
    assert.equal(await page.locator('[data-chapter]:visible').count(),6);
  }
  await go('summary/teams/?chapter=20#vw');
  const blocked = route('vw').locator('[data-battle-list]');
  assert.match(await blocked.locator('[data-free-day]').innerText(),/没有自由出击日/);
  assert.equal(await blocked.locator('[data-battle-id][data-status=blocked]:not([hidden])').count(),4);
  await activate(blocked.locator('header a'));
  assert.match(await page.locator('[data-dates-help]').innerText(),/没有自由出击日/);
  assert.equal(await page.locator('[data-event][data-status=blocked]:visible').count(),4);
  await activate(page.locator('[data-recruitment] [data-back]'));
  assert(page.url().endsWith('?chapter=20#vw'));
  await go('summary/teams/?house=be&chapter=11#academy');
  const academy = page.locator('[data-academy]');
  assert.match(await academy.innerText(), /存档[\s\S]*阿罗伊斯/);
  assert(!(await academy.locator('[data-branch-story]').getAttribute('open') !== null));
  await activate(academy.locator('[data-branch-story] summary'));
  assert.match(await academy.innerText(), /帝都/);
  await go('reference/recruitment/?route=ss&chapter=12&person=希尔妲#recruit');
  assert.match(await page.locator('[data-person]:visible').innerText(), /仅 12 章挖/);
  await go('reference/recruitment/?route=vw&chapter=9&person=洛廉兹#events');
  assert.match(await page.locator('[data-event]:visible').first().innerText(), /莉丝缇亚无需在场/);
  await go('reference/learnsets/?skill=近距离连射');
  assert.equal(await page.locator('[data-learn]:visible').count(),2);
  for (const [id, rank] of [['cyril','C+'], ['leonie','A']]) {
    assert.equal(await page.locator('[data-learn=' + id + '] [data-skill]:visible').innerText(),'弓 ' + rank + ' 近距离连射');
  }
  const checks = [['阿罗伊斯','alois'],['西提司','ss'],['吉尔伯特','dedue'],['洛廉兹','events'],['免费更新','academy'],['尤里斯','house-extra']];
  for (const [i, [term, anchor]] of checks.entries()) {
    await go('reference/scenarios/');
    const fold = page.locator('details').filter({hasText:'六种典型打法'}).last();
    assert.equal(await fold.getAttribute('open'), null);
    await activate(fold.locator('summary').first());
    const row = fold.locator('tbody tr').nth(i);
    assert((await row.innerText()).includes(term), term);
    await activate(row.locator('a[href$="#' + anchor + '"]'));
    assert.equal(new URL(page.url()).hash, '#' + anchor);
    await fits(page);
  }
  console.log('四线、越界、学院、招募、同名战技和第 14 章六种情境走读通过');
});
