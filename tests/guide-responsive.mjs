import assert from 'node:assert/strict';
import { activate, browserTest, fits, houses, sky } from './guide-browser.mjs';
import { read } from '../scripts/guides/files.mjs';
import path from 'node:path';

await browserTest(async open => {
  const list = [];
  for (const site of [sky,houses]) {
    const { files } = JSON.parse(read(path.join(site.archive, 'file-baseline.json')));
    for (const p of files.filter(p => p.managed)) list.push(site.guide + p.route);
  }
  for (const colorScheme of ['light','dark']) {
    const mobile = await open([320,740], { colorScheme });
    for (const route of [
      sky.guide + 'characters/joshua/#c4-1-2', sky.guide + 'progress/grancel/?time=3#party-now-5',
      houses.guide + 'reference/recruitment/?route=ss&chapter=12&person=希尔妲#recruit',
      houses.guide + 'characters/', houses.guide + 'blue-lions/mercedes/', houses.guide + 'church/byleth/',
      houses.guide + 'summary/teams/?chapter=13#am', houses.guide + 'black-eagles/edelgard/',
    ]) {
      await mobile.goto(route);
      assert.equal(await mobile.locator('html').getAttribute('data-theme'), colorScheme);
      await fits(mobile);
      const original = mobile.locator('.guide-original');
      assert(!await original.evaluate(el => el.open), route);
      await activate(original.locator(':scope > summary'));
      await fits(mobile);
      if (route.includes('/recruitment/') || route.includes('joshua/')) {
        const table = original.locator('table').first();
        const x = await table.evaluate(el => { el.scrollLeft = 80; return el.scrollLeft; });
        assert(x > 0, route);
        assert.equal(await mobile.evaluate(() => scrollX),0);
      }
      if (route.includes('/edelgard/')) {
        // Each training route now has a dedicated page. Check both the
        // selected tab and the actual project sections after switching.
        assert.equal(await mobile.locator('[data-build-card]').count(), 2);
        await activate(mobile.locator('[data-build-card][href$="/builds/emperor/"]'));
        for (const [selected, other] of [['emperor','dragon'], ['dragon','emperor']]) {
          if (selected === 'dragon') await activate(mobile.locator('.build-tabs a[href$="/dragon/"]'));
          const tab = mobile.locator('.build-tabs [aria-current="page"]');
          assert.equal(await tab.getAttribute('href'), route + 'builds/' + selected + '/');
          assert(await mobile.locator('#' + selected + '-projects').isVisible());
          assert.equal(await mobile.locator('#' + other + '-projects:visible').count(), 0);
          await fits(mobile);
        }
      }
    }
    await mobile.close();
    console.log('320×740', colorScheme, '长姓名、角色属性、滚表、分支和折叠通过');
  }
  const page = await open();
  for (const url of [sky.guide + 'progress/bose/?plan=shield-scherazard#party-now-2', houses.guide + 'summary/teams/?chapter=13#am']) {
    await page.goto(url);
    const choice = page.locator('.guide-reader .choices a[aria-current]:visible').first();
    await choice.focus();
    await page.keyboard.press('Tab');
    assert(await page.evaluate(() => {
      const el = document.activeElement;
      const rect = el.getBoundingClientRect();
      return el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none' &&
        rect.top >= document.querySelector('header.header').getBoundingClientRect().bottom && rect.bottom <= innerHeight;
    }), '焦点应可见 ' + url);
  }
  await page.close();
  const plain = await open([320,740], { javaScriptEnabled:false });
  for (const route of list) {
    await plain.goto(route);
    const body = plain.locator('details.guide-original');
    await body.locator(':scope > summary').tap();
    assert(await body.evaluate(el => el.open && el.innerText.length > 100 && !!el.querySelector('table, p')),route);
    await fits(plain);
  }
  console.log('桌面焦点和关闭脚本的 60 篇正文通过');
});
