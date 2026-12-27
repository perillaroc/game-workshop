import assert from 'node:assert/strict';
import path from 'node:path';
import { load } from 'cheerio';
import { read } from '../scripts/guides/files.mjs';
import { published } from '../scripts/guides/urls.mjs';
import { activate, browserTest, houses, sky } from './guide-browser.mjs';

await browserTest(async open => {
  const page = await open();
  for (const game of [sky,houses]) {
    const urls = Object.keys(published(game).pages);
    for (const url of urls) {
      const $ = load(read(path.join(game.dist,url.slice(game.hub.length),'index.html')));
      const canonical = $('link[rel=canonical]');
      assert.equal(canonical.length,1,url);
      const target = new URL(canonical.attr('href'),'https://site.invalid');
      assert.equal(target.pathname + target.search + target.hash,url);
    }
    await page.goto(game.hub);
    const paths = await page.evaluate(async id => {
      const index = await import('/pagefind/pagefind.js');
      const { results } = await index.search(null,{ filters:{ game:id } });
      return Promise.all(results.map(async r => (await r.data()).url));
    },game.id);
    assert.deepEqual(paths.sort(),urls.sort(),game.key+' 每个公开页面须且仅须收录一次');
    console.log(game.key,urls.length,'页规范地址和全文索引逐一一致');
  }
  for (const [site, term, target] of [
    [sky, '黄玉之盾','characters/olivier/'], [sky,'回复术·复','characters/estelle/'],
    [houses,'弱者之战','blue-lions/dedue/'], [houses,'近距离连射','golden-deer/leonie/'],
  ]) {
    const here = site.guide + target;
    await page.goto(here + (site === sky ? '?from=bose' : '?from=teams&route=am&chapter=13'));
    const dialog = page.getByRole('dialog');
    await activate(page.locator('workshop-search .trigger'));
    const search = async () => {
      await dialog.getByRole('searchbox').fill(term);
      await dialog.locator('.status').filter({hasText:/找到 \d+ 条结果/}).waitFor();
    };
    await search();
    const links = dialog.locator('.page-result');
    assert((await links.evaluateAll(els => els.map(a=>a.pathname))).every(p => p.startsWith(site.hub)));
    const section = dialog.locator('.results li').filter({has:page.locator('.page-result[href="' + here + '"]')})
      .locator('.result-sections > a').first();
    const href = await section.getAttribute('href');
    assert(href.startsWith('#') && href.length > 1,term);
    const context = new URL(page.url()).search;
    await activate(section);
    assert.equal(new URL(page.url()).search,context);
    await page.locator('.guide-original[open]').waitFor();
    const foreign = site === sky ? houses : sky;
    await page.goto(foreign.guide + (foreign === sky ? 'progress/bose/?plan=shield-scherazard' : 'summary/teams/?chapter=13#am'));
    await activate(page.locator('workshop-search .trigger'));
    await dialog.getByRole('radio',{name:'全站'}).check();
    await search();
    const link = dialog.locator('.page-result[href="' + here + '"]');
    await activate(link);
    assert.equal(new URL(page.url()).search,'');
    assert.equal(await page.locator('.back:visible').count(),0);
    console.log(term, '本作、小节、全站跨游戏状态隔离通过');
  }

  const stage = '/games/octopath-traveler-0/guide/teams/six-to-eight/#section-1-2-2';
  await page.goto(stage);
  await activate(page.locator('[data-stage-panel="1.2.2"]:visible .formation').getByRole('link',{name:'皮乌斯'}));
  if (await page.locator('#kit-1-2-2-c10').count()) await activate(page.locator('#kit-1-2-2-c10 .full-training'));
  const skill = page.locator('.training-skill').filter({has:page.getByText('恢复魔法',{exact:true})});
  if (!await skill.evaluate(el => el.open)) await activate(skill.locator('summary'));
  assert.match(await skill.innerText(), /12 SP[\s\S]+整排前卫或整排后卫/);
  await activate(page.locator('training-navigation[data-has-source] [data-return]'));
  await page.waitForURL('**' + stage);
  await page.locator('[data-stage-panel="1.2.2"]:visible').waitFor();
  console.log('七人阵容 → 皮乌斯 → 恢复魔法 → 七人阵容通过');
});
