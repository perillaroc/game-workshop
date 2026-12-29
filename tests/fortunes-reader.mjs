import assert from 'node:assert/strict';
import path from 'node:path';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { load } from 'cheerio';
import { browserTest, fits, activate } from './guide-browser.mjs';
import { root, gameId } from '../scripts/fortunes/import.mjs';

import { questionTitle } from '../scripts/fortunes/validate.mjs';

const home = '/games/' + gameId + '/';
const pages = JSON.parse(readFileSync(path.join(root, 'src/data/fortunes/catalog.json'), 'utf8'));
const url = id => pages.find(p => p.id === id).url;
const all = [home, ...pages.map(p => p.url)];
const file = uri => readFileSync(path.join(root, 'dist', uri, 'index.html'), 'utf8');
const hasText = async (locator, expr) => assert.match((await locator.textContent()).trim(), expr);
const destination = (page, id) => assert.equal(new URL(page.url()).pathname, url(id));
const save = async (page, id, fullPage = false) => {
  if (!process.env.FW_SHOTS) return;
  mkdirSync(process.env.FW_SHOTS, {recursive:true});
  await page.screenshot({path: path.join(process.env.FW_SHOTS, id + '-' + page.viewportSize().width + '.png'), fullPage});
};
// A production build publishes a sitemap, while a local build can omit it.
const metaByUri = new Map(pages.map(p => [p.url, p]));
const sitemap = path.join(root, 'dist', 'sitemap-0.xml');
const canonicalPages = new Set();
if (existsSync(sitemap)) {
  const $ = load(readFileSync(sitemap, 'utf8'), { xmlMode: true });
  const entries = $('url > loc').toArray().map(el => $(el).text()).filter(s => new URL(s).pathname.startsWith(home));
  for (const entry of entries) canonicalPages.add(entry);
  assert.deepEqual(entries.map(s => new URL(s).pathname).sort(), [...all].sort(), '站点地图有缺漏或重复');
}
for (const uri of all) {
  const $ = load(file(uri));
  const headings = $('h1,h2,h3,h4,h5,h6,summary,title,nav[aria-label="接着查阅"] a').toArray();
  assert.equal($('h1').length, 1, uri);
  assert(headings.every(el => !questionTitle.test($(el).text())), '问句标题 ' + uri);
  assert.equal($('link[rel="canonical"]').length, 1);
  const canonical = $('link[rel="canonical"]').attr('href');
  assert.equal(new URL(canonical, 'https://test.invalid').pathname, uri);
  if (canonicalPages.size) assert(canonicalPages.has(canonical), '规范网址与站点地图不符 ' + uri);
  const meta = metaByUri.get(uri);
  if (meta) {
    assert.equal($('h1').text().trim(), meta.title, '页标题与目录不符 ' + uri);
    assert($('title').text().startsWith(meta.title), '浏览器标题与目录不符 ' + uri);
    assert.equal($('meta[name="description"]').attr('content'), meta.summary, '摘要与目录不符 ' + uri);
  }
  assert(!/是否购买|未购买|不含扩充票|纯本体|无\s*DLC/i.test($('main').text()), uri);
  if (uri !== home) {
    assert($('.fw-notes details a[href^="https://"]').length > 1, uri + ' 缺核对依据');
    assert($('.fw-top .fw-lead').text().length >= 10);
    assert.equal(new Set($('[id]').toArray().map(el => el.attribs.id)).size, $('[id]').length, '页面锚点重复 ' + uri);
  }
}
console.log(pages.length + ' 篇与专区的标题、摘要、来源、规范链接和锚点通过，站点地图核对 ' + canonicalPages.size + ' 项');

await browserTest(async open => {
  const p = await open([1440, 930]);
  const go = async id => { await p.goto(id === 'hub' ? home : url(id)); };
  const visit = id => activate(p.locator('.sl-markdown-content a[href*="' + url(id) + '"]').first());
  const step = id => p.locator('.fw-steps input[value="' + id + '"]');
  const chapter = id => p.locator('.fw-story[href="' + url(id) + '"]');
  for (const entry of ['/','/games/']) {
    await p.goto(entry);
    const start = p.locator('main .card-start[href="' + url('prologue-1') + '"]');
    await hasText(start, /从序幕开始/);
    await activate(start);
    destination(p, 'prologue-1');
    await activate(p.locator('.fw-proceed a[href*="/prologue-2/"]'));
    destination(p, 'prologue-2');
    const starts = p.locator('.fw-depart nav a');
    assert.deepEqual(await starts.evaluateAll(nodes=>nodes.map(a=>new URL(a.href).pathname)),
      ['cai-1','dietrich-1','theodora-1','leda-1','salvation-1'].map(url));
    const target = entry === '/' ? 'leda-1' : 'salvation-1';
    await activate(p.locator('.fw-depart nav a[href*="/' + target + '/"]'));
    destination(p, target);
  }
  console.log('首页、游戏目录、序幕两章、四位主角与直接进入救世篇的路径通过');
  await p.goto('/games/');
  await activate(p.locator('main a[href="' + home + '"]').first());
  await p.locator('.fw-switch:visible').waitFor();
  assert.equal(await p.locator('.fw-shelves a').count(), pages.length);
  const indexed = await p.evaluate(async game => {
    const api = await import('/pagefind/pagefind.js');
    const hits = await api.search(null, {filters:{game}});
    return Promise.all(hits.results.map(async h => (await h.data()).url));
  }, gameId);
  assert.deepEqual(indexed.sort(), [...all].sort());
  await save(p, '专区');
  await save(p, '全部目录', true);
  await hasText(chapter('cai-7'), /客将/);
  await activate(p.locator('.fw-chapters a[href="' + url('cai-3') + '"]'));
  await hasText(p.locator('.fw-entry'), /下一章开放/);
  await visit('cai-4');
  destination(p,'cai-4');
  await hasText(p.locator('.fw-entry'), /本章起可接.*7 号/);
  await save(p,'cai-4');
  await visit('cai-5');
  await hasText(p.locator('.fw-entry'), /继续核对/);
  for (const [leader,n,highlight] of [['dietrich',1,8],['theodora',11,10],['leda',5,9]]) {
    await go('hub');
    await p.locator('[data-route="' + leader + '"]').click();
    await p.reload();
    assert.equal(await p.locator('.fw-story:visible').count(), 3);
    assert(await chapter(leader + '-1').isVisible());
    assert(await chapter(leader + '-' + highlight).isVisible());
    await activate(chapter(leader + '-4'));
    await visit('prototype-' + n);
    destination(p,'prototype-' + n);
    assert.equal(await p.locator('.fw-self input:checked').count(),0);
    await hasText(p.locator('.fw-key a'), /第 4 章/);
  }
  console.log('01、02　目录、' + all.length + ' 个 Pagefind 入口、章节进度与四线武器对应通过');

  await go('cai-4');
  await visit('prototype-7');
  await p.locator('#fw-want').selectOption('1');
  const budget = p.locator('.fw-total');
  await hasText(budget, /1,500 金.*耐久 5/);
  await p.locator('#fw-want').selectOption('2');
  await hasText(budget, /3,500 金.*玉钢 ×10.*雷石 ×5.*耐久 10/);
  await p.locator('#fw-have').selectOption('1');
  await hasText(budget, /2,000 金.*雷石 ×5.*耐久 10/);
  assert.doesNotMatch(await budget.textContent(), /玉钢/);
  await save(p, '强化差价');
  await p.locator('#fw-have').selectOption('3');
  await hasText(budget, /无需追加/);
  assert.equal(await p.locator('#fw-want').inputValue(), '3');
  await p.locator('.fw-smith details:has(.fw-self) > summary').click();
  const flags = p.locator('.fw-self input');
  await flags.nth(0).check();
  await hasText(p.locator('.fw-self output'), /已接取/);
  await flags.nth(1).check();
  await hasText(p.locator('.fw-self output'), /任务已结算/);
  await flags.nth(2).check();
  await hasText(p.locator('.fw-self output'), /兵种/);
  await flags.nth(3).check();
  await hasText(p.locator('.fw-self output'), /已确认持有和装备条件/);
  await visit('cai');
  await p.reload();
  await hasText(p.locator('#fw-origin'), /凯伊篇第 4 章/);
  await activate(p.locator('#fw-origin'));
  destination(p,'cai-4');
  await visit('cai');
  await visit('prototype-7');
  await p.reload();
  await activate(p.locator('#fw-origin'));
  destination(p,'cai-4');
  await go('prototype-7');
  assert(await p.locator('#fw-origin').isHidden());
  await p.goto(url('prototype-7') + '?from=https://example.invalid/');
  assert(await p.locator('#fw-origin').isHidden());
  console.log('03、09　单段差价、四项库存条件、两种阅读顺序与刷新返回通过');


  await go('aurora');
  await step('main').check();
  assert(await step('request').isDisabled());
  assert(await step('roster').isDisabled());
  const next = p.locator('#fw-next');
  await hasText(next, /凯伊/);
  await step('clear').check();
  await hasText(next, /救援请求/);
  await step('rescue').check();
  await hasText(next, /白芷/);
  await step('request').check();
  await hasText(next, /母亲大人的发饰/);
  assert(await step('roster').isDisabled());
  await p.reload();
  await hasText(next, /母亲大人的发饰/);
  await save(p,'欧若拉前置');
  await visit('temples');
  await activate(p.locator('#fw-origin'));
  destination(p,'aurora');
  assert.equal(await p.locator('.fw-steps input:checked').count(),4);
  await step('final').check();
  await hasText(next, /名单中确认/);
  await step('roster').check();
  await hasText(next, /已确认我军名单/);
  await step('main').uncheck();
  for (const id of ['request','final','roster']) {
    assert(await step(id).isDisabled());
    assert(!await step(id).isChecked());
  }
  await visit('centurio');
  await activate(p.locator('#fw-origin'));
  assert(await step('rescue').isChecked() && !await step('main').isChecked());
  await p.locator('.fw-clear button').click();
  assert.equal(await p.locator('.fw-steps input:checked').count(),0);
  await p.goto(url('aurora') + '?done=aurora.main.request.final.roster');
  assert(!await step('roster').isChecked());
  for (const [id, material, target] of [['smyrnos','亚尔玛梅托','魔道实验的善后'],['jurah','约帕','无法向他人倾诉的心声']]) {
    await p.goto(url(id) + '?done=aurora.main.request.final.roster');
    assert.equal(await p.locator('.fw-steps input:checked').count(), 0);
    assert.equal(await step('clear').count(), 0);
    await hasText(next, new RegExp(material));
    await step('main').check();
    await step('request').check();
    await hasText(next, new RegExp(target));
    await hasText(p.locator('.fw-goal'), /不升级，不转职/);
    assert.equal(await p.getByText('起步技能与关键习得表').count(), 0);
  }
  await go('anna');
  await hasText(p.locator('.fw-goal'), /部分设施受限/);
  assert.equal(await step('main').count(), 0);
  await step('shop').check();
  assert(await step('final').isDisabled());
  await step('para').check();
  await hasText(next,/鞑古扎神殿前，再与安娜交谈/);
  console.log('04—07　独立招募条件、回到原目标、撤销与跨人隔离通过');

  await go('hub');
  const entry = p.locator('#fw-kw');
  const results = p.locator('#fw-found a:has(strong)');
  for (const [term,expected] of [
    ['凯伊 枪骑','cai'],['媞雅拉 远程圣疗','tialla'],['凯伊 远程圣疗',null],
    ['赛奥朵拉 远程圣疗','theodora'],['ケイ 远程圣疗',null],
    ['安娜','anna'],['欧若拉','aurora'],['史米尔诺斯','smyrnos'],['茱拉','jurah'],
    ['試作品７號','prototype-7'],['1号','prototype-1'],['1 号','prototype-1'],['11号','prototype-11'],
    ['Cai 枪骑','cai'],['Leda','leda'],['ティアラ','tialla'],['烈风','tialla'],
    ['妮涅','ninae'],['迷途之森','dungeons'],['亡妹的饰品','quests'],
    ...['万紫千红','萬紫千紅','万缕千丝','萬縷千絲','Fortune’s Weave',"Fire Emblem Fortune's Weave",'FEFW'].map(x=>[x,'hub']),
  ]) {
    await entry.fill(term);
    if (!expected) {
      assert.equal(await results.count(),0,term);
      continue;
    }
    const href = await results.first().getAttribute('href');
    assert.equal(new URL(href).pathname,expected==='hub' ? home : url(expected),term);
    if (term === '1 号') assert(!(await results.allTextContents()).some(t=>t.includes('11 号')));
    if (term === '赛奥朵拉 远程圣疗') await hasText(results.first(),/白魔术 B/);
    if (term === '媞雅拉 远程圣疗') await hasText(results.first(),/白魔术 C/);
  }
  await entry.fill('迷途之森');
  await activate(results.first());
  assert.equal(await p.locator('#fw-find').inputValue(), '迷途之森');
  assert.equal(await p.locator('[data-entry]:visible').count(),1);
  await activate(p.locator('#fw-origin'));
  await entry.fill('媞雅拉 远程圣疗');
  await save(p, '快查');
  await activate(results.first());
  await p.reload();
  await activate(p.locator('#fw-origin'));
  assert.equal(await entry.inputValue(), '媞雅拉 远程圣疗');
  const runSearch = async (term, expected) => {
    const dialog = p.getByRole('dialog');
    await p.locator('workshop-search .trigger').click();
    await dialog.getByRole('searchbox').fill(term);
    await dialog.locator('.status').filter({hasText:/找到 \d+ 条结果|没有找到匹配/}).waitFor();
    const direct = dialog.locator('a.page-result');
    if (expected) assert.equal(new URL(await direct.first().getAttribute('href'), p.url()).pathname,expected,term);
    else assert.equal(await direct.count(),0,term);
    await p.keyboard.press('Escape');
  };
  await runSearch('凯伊 枪骑',url('cai'));
  await runSearch('凯伊 远程圣疗',null);
  await runSearch('媞雅拉 远程圣疗',url('tialla'));
  await p.goto('/games/');
  await runSearch('萬縷千絲',home);
  console.log('08　快查、全文检索、本作范围、人物习得、异名与编号区分通过');


  for (const [key,num] of [['calendar',80],['roster',67],['paralogues',9],['quests',189],['dungeons',33]]) {
    await go(key);
    assert.equal(await p.locator('[data-entry]').count(),num,key);
    assert(await p.locator('#fw-find').isVisible());
  }
  await go('calendar');
  await p.locator('#fw-line').selectOption('1-cai');
  assert.equal(await p.locator('[data-entry]:visible').count(),12);
  await p.locator('#p1-cai-04 summary').click();
  await p.locator('#p1-cai-04 .fw-other').click();
  await p.locator('#p1-theodora-04[open]').waitFor();
  assert.equal(await p.locator('#fw-line').inputValue(),'1-theodora');
  await hasText(p.locator('#p1-theodora-04'), /自选 4/);
  await go('roster');
  const view = p.locator('#fw-line');
  const find = p.locator('#fw-find');
  for (const [route, rows] of [['cai',36],['dietrich',39],['theodora',39],['leda',37]]) {
    await view.selectOption(route);
    assert.equal(await p.locator('[data-entry]:visible').count(), rows, route);
  }
  await find.fill('伊欧');
  assert(await p.locator('#io[open]').isVisible());
  await activate(p.locator('#io summary'));
  assert.equal(await p.locator('#io[open]').count(),0);
  await activate(p.locator('#io summary'));
  await hasText(p.locator('#io [data-scout]:visible'), /蕾达篇.*1,500 金/s);
  await view.selectOption('dietrich');
  await hasText(p.locator('#io [data-scout]:visible'), /迪托利希篇.*800 金/s);
  await save(p, '分线交涉');
  await find.fill('青铜斧');
  assert.equal(await p.locator('[data-entry]:visible').count(), 1);
  await view.selectOption('leda');
  assert.equal(await p.locator('[data-entry]:visible').count(), 0);
  await view.selectOption('');
  await p.locator('#fw-find').fill('オルヘル');
  assert.equal(await p.locator('[data-entry]:visible').count(),1);
  await p.reload();
  await hasText(p.locator('[data-entry]:visible summary'), /欧露赫露/);
  await p.locator('#fw-find').fill('乌尔坦德');
  assert(await p.locator('#ultand[open]').isVisible());
  await hasText(p.locator('#ultand'), /凯伊篇第 6 章/);
  await activate(p.locator('#ultand .fw-appearances a[href$="#p1-cai-03"]'));
  destination(p,'calendar');
  await hasText(p.locator('#p1-cai-03[open]'),/本队 4 人.*客将 乌尔坦德/);
  await activate(p.locator('#p1-cai-03 a[href*="/story/cai-3/"]'));
  await p.reload();
  await activate(p.locator('#fw-origin'));
  destination(p,'roster');
  assert.equal(await p.locator('#fw-find').inputValue(), '乌尔坦德');
  assert(await p.locator('#ultand[open]').isVisible());
  await save(p, '客将记录');
  await go('calendar');
  await p.locator('#fw-find').fill('库拉普卡');
  assert(await p.locator('#p3-shared-05[open]').isVisible());
  await hasText(p.locator('#p3-shared-05[open]'), /自由整备 4\/6～4\/25.*破门作战 4\/26～5\/15.*友军（不可操作）库拉普卡/s);
  console.log('分线挖角条件、物资反查、正式入队与非操作友军、破门期限通过');
  await p.close();

  for (const width of [320,375,768,1440]) {
    const page = await open([width, width < 600 ? 840 : 930], {colorScheme: width === 768 ? 'dark' : 'light'});
    for (const uri of all) {
      await page.goto(uri);
      await fits(page);
      if (width >= 375) {
        assert.equal(await page.locator('.fw-scroll').evaluateAll(nodes => nodes.filter(n => n.scrollWidth > n.clientWidth + 1).length), 0,
          '短数据表不应依赖横滚 ' + uri);
      }
      assert.equal(await page.locator('h1:visible').count(), 1);
      const smallInputs = await page.evaluate(() => Array.from(document.querySelectorAll('.fw-hub input[type="search"],.fw-read select,.fw-read input[type="search"]'))
        .filter(el => parseFloat(getComputedStyle(el).fontSize)<16).map(el => el.id));
      assert.deepEqual(smallInputs, [], uri);
      if (width !== 320) {
        const id = pages.find(x => x.url === uri)?.id ?? '专区';
        if (['专区','cai-4','prototype-7','aurora','roster','tialla'].includes(id)) await save(page,id);
      }
    }
    if (width === 375) {
      await page.goto(url('prototype-7'));
      await page.locator('#fw-have').selectOption('1');
      await page.locator('.fw-total').scrollIntoViewIfNeeded();
      await save(page,'强化表',true);
      await page.goto(url('cai-4'));
      await activate(page.locator('.fw-entry'));
      await activate(page.locator('.fw-related a[href*="/people/cai/"]'));
      await activate(page.locator('#fw-origin'));
      destination(page,'cai-4');
    }
    console.log(width + 'px，' + all.length + ' 个页面无整页横滚');
    await page.close();
  }
  const staticPage = await open([360,800],{javaScriptEnabled:false});
  await staticPage.goto(home);
  const closed = staticPage.locator('#guide-index .fw-shelves details:not([open]) > summary');
  for (let left=await closed.count();left>0;left--) await closed.first().click();
  assert.equal(await staticPage.locator('#guide-index .fw-shelves a:visible').count(), pages.length);
  assert.equal(await staticPage.locator('.fw-story:visible').count(),12);
  await staticPage.goto(url('prototype-7'));
  await hasText(staticPage.locator('.fw-costs'), /3,500 金/);
  await staticPage.goto(url('aurora'));
  await hasText(staticPage.locator('.fw-steps'), /母亲大人的发饰/);
  await staticPage.close();
  console.log('10　五份查表、同场切换、移动端触控、深色模式与无脚本内容通过');
});
