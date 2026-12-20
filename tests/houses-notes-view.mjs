import assert from 'node:assert/strict';
import { activate, browserTest, fits, houses } from './guide-browser.mjs';
import { capture, views } from './houses-planner-utils.mjs';

await browserTest(async open => {
  for (const size of views) {
    const page = await open(size);
    const L = s => page.locator(s);
    const guide = houses.guide;
    const lookup = guide + 'reference/learnsets/';
    for (const [person, move, check] of [
      ['ingrid','一击即离',/枪 C\+.*战技菜单/],
      ['balthus','天使',/信仰 C。.*C\+.*白魔法栏/],
      ['balthus','休息',/信仰 B。.*列 A.*白魔法栏/],
    ]) {
      const card = '[data-learn=' + person + ']';
      await page.goto(lookup + '?dlc=1&skill=' + encodeURIComponent(move) + '#skill-match');
      const result = L(card + ' [data-caution="' + move + '"]');
      await result.waitFor();
      await page.waitForFunction(() => document.querySelector('[data-hits]').textContent.length > 0);
      assert.equal(await L('[data-caution]:visible').count(), 1);
      assert.match(await result.innerText(), check);
      await capture(page,'等级核对-' + move,card);
      await activate(L(card + ' h3 a'));
      assert.match(await L('#personal-skills [data-caution="' + move + '"]').innerText(), check);
      await fits(page);
    }
    await activate(L('#personal-skills a[href$="#loadout"]'));
    await L('#loadout').waitFor({ state:'attached' });
    const table = L('main table').filter({hasText:'习得等级与特技'});
    assert.equal(await table.locator('tbody tr').count(),11);
    await fits(page);
    await page.goto(lookup + '?skill=圣疗&dlc=1#skill-match');
    await L('[data-learn=balthus] [data-move="圣疗"]').waitFor();
    assert.equal(await L('[data-caution]:visible').count(),0);
    await page.goto(guide + 'characters/?left=ingrid&right=balthus&dlc=1#compare');
    await L('#compare [data-study]').first().waitFor();
    const text = await L('#compare [data-pair-results]').innerText();
    for (const move of ['一击即离','天使','休息']) assert(text.includes(move + ' · 等级待核'));
    await fits(page);
    await page.close();
    console.log(size[0], '三条分歧只随对应招式出现，人物、对比和通用特技表通过');
  }
});
