import assert from 'node:assert/strict';
import { browserTest, fits } from './guide-browser.mjs';
import { guide, hub, id, locationOf, pages } from '../scripts/azuma/catalog.mjs';

await browserTest(async open => {
  const p = await open([1366, 840]);
  await p.goto(hub);
  const scope = await p.evaluate(async game => {
    const index = await import('/pagefind/pagefind.js');
    const { results } = await index.search(null, { filters: { game } });
    const paths = [];
    for (let n=0;n<results.length;n+=25) {
      const part = await Promise.all(results.slice(n,n+25).map(x => x.data()));
      paths.push(...part.map(r => r.url));
    }
    const full = await index.search(null);
    const all = [];
    for (let n=0;n<full.results.length;n+=25) {
      const part = await Promise.all(full.results.slice(n,n+25).map(x=>x.data()));
      all.push(...part.map(r => r.url));
    }
    return { paths, all };
  }, id);
  const expected = [hub, ...pages.map(page=>page.href)].sort();
  assert.deepEqual(scope.paths.sort(), expected);
  assert.deepEqual(scope.all.filter(u => u.startsWith(hub)).sort(), expected);
  const dialog = p.locator('workshop-search dialog');
  const input = dialog.getByRole('searchbox');
  await p.keyboard.press('Control+k');
  const find = async (term, expected) => {
    await input.fill(term);
    await dialog.locator('.status').filter({hasText:/找到 \d+ 条结果/}).waitFor();
    const paths = await dialog.locator('.az-exact a').evaluateAll(els=>els.map(el=>el.pathname + el.hash));
    for (const path of expected) assert(paths.includes(guide + path), term + ' ' + JSON.stringify(paths));
    const visible = await dialog.locator('.results').innerText();
    assert(!visible.includes('同伴的生死'));
    return paths;
  };
  for (const term of ['Iroha','いろは','伊呂波','이로하']) {
    await find(term, ['characters/iroha/', 'relationships/events/iroha/', 'teams/by-member/']);
  }
  await find('T01',['teams/t01/']);
  await find('Onigiri',['reference/cooking/bento/#dish-163','reference/cooking/bento/#dish-178']);
  const oni = await find('Oni-Giri',['reference/cooking/bento/#dish-178']);
  assert(!oni.includes(guide+'reference/cooking/bento/#dish-163'));
  await find('Mélange fatal d’Orochi',['reference/cooking/drinks/#dish-309']);
  await find('冬村复兴',['story/winter-rebuild/','teams/stages/winter/']);
  await find('扫神社院子里有标记',[]);
  assert(await dialog.locator('.results a[href*="start/first-day"]').count());
  await input.fill('Iroha');
  await input.fill('T20');
  await find('岳蛙05',['maps/snowy-peak/#pt-mt-f5']);
  await dialog.locator('input[value="all"]').check();
  await dialog.locator('.az-exact a').first().waitFor();
  await dialog.locator('.az-exact a').first().click();
  await p.waitForURL(locationOf.get('8.5.2').href + '#pt-mt-f5');
  await p.goto('/');
  await p.locator('workshop-search .trigger').click();
  await find('Iroha',['characters/iroha/']);
  await input.fill('同伴的生死');
  await dialog.locator('.status').filter({hasText:/没有找到|找到 \d+/}).waitFor();
  assert.equal(await dialog.locator('a[href*="/spoilers/"]').count(), 0);
  await p.close();

  const mobile = await open([320,700]);
  await mobile.goto(hub);
  await mobile.locator('workshop-search .trigger').tap();
  await mobile.getByRole('searchbox').fill('斩蛇酒');
  await mobile.locator('.az-exact a[href$="#dish-309"]').first().waitFor();
  await fits(mobile);
  await mobile.locator('.az-exact a[href$="#dish-309"]').first().tap();
  await mobile.waitForURL(locationOf.get('附录D.13').href+'#dish-309');
  await mobile.waitForSelector('#dish-309', { state: 'attached' });
  await mobile.close();
  console.log('龙之天地 · Pagefind 381 个公开入口、本作与全站搜索、多语专名、重名和独立剧透页隔离通过。');
});
