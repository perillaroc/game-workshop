import assert from 'node:assert/strict';
import { browserTest, houses, activate, fits } from './guide-browser.mjs';
import { views } from './houses-planner-utils.mjs';

const guide = houses.guide;
const teams = guide+'summary/teams/';
const roster = guide+'characters/';
const leonie = guide+'golden-deer/leonie/';
const sniper = leonie+'builds/sniper/';
const bow = leonie+'builds/bow-knight/';
const seventh = teams+'?house=gd&chapter=7#academy';
const current = page => new URL(page.url());
const local = page => page.url().slice(current(page).origin.length);
const assertChapter = (page, route = 'gd', chapter = '7') => {
  const q = current(page).searchParams;
  assert.equal(q.get('from'),Number(chapter)>12?'teams':'academy');
  assert.equal(q.get('chapter'),chapter);
  assert.equal(q.get(Number(chapter)>12?'route':'house'),route);
};

await browserTest(async open => {
  for (const size of views) {
    const page = await open(size);
    const L = selector => page.locator(selector);
    const card = L('[data-build-card][href*="/sniper/"]');
    const switchToBow = L('.build-tabs a[href*="/bow-knight/"]');
    const back = L('[data-back]:visible');
    const results = L('[data-results-back]:visible');

    await page.goto(seventh);
    await activate(L('[data-class=gd] [data-student]').filter({hasText:'雷欧妮'}));
    assertChapter(page);
    await activate(card);
    assert.equal(current(page).pathname,sniper);
    assertChapter(page);
    await activate(switchToBow);
    assert.equal(current(page).pathname,bow);
    assertChapter(page);
    await page.reload();
    assert.match(await back.innerText(),/金鹿 · 第 7 章/);
    const copy = await open(size);
    await copy.goto(page.url());
    await activate(copy.locator('[data-back]'));
    assert.equal(local(copy),seventh);
    await copy.close();
    await page.goBack();
    await page.waitForURL(url=>url.pathname===sniper);
    assertChapter(page);
    await activate(switchToBow);
    await page.reload();
    await activate(back);
    assert.equal(local(page),seventh);

    const moon = teams+'?chapter=13#am';
    await page.goto(moon);
    await activate(page.getByText('查杜笃归队条件'));
    await activate(L('[data-build-card]').first());
    assertChapter(page,'am','13');
    await activate(L('.build-path a').last());
    assertChapter(page,'am','13');
    await activate(L('[data-build-card]').first());
    await activate(L('[data-build-text] section[id$="-reference"] nav a').first());
    assert.equal(current(page).hash,'#routes');
    await activate(back);
    assert.equal(local(page),moon);

    await page.goto(roster+'?from=teams&route=vw&chapter=19&dlc=1#journal');
    const form = L('[data-roster] > form');
    const query = form.locator('[name=name]');
    await query.fill('雷欧妮 猎箭齐发');
    await form.locator('[name=group]').selectOption('金鹿学级');
    await form.locator('[name=edition]').selectOption('base');
    await form.locator('[aria-label=故事分线]').selectOption('am');
    await activate(L('[data-hits] a'));
    assertChapter(page,'vw','19');
    assert.equal(current(page).searchParams.get('dlc'),'1');
    await activate(switchToBow);
    await page.reload();
    await activate(results);
    assertChapter(page,'vw','19');
    assert.equal(await query.inputValue(),'雷欧妮 猎箭齐发');
    assert.equal(await form.locator('[name=group]').inputValue(),'金鹿学级');
    assert.equal(await form.locator('[name=edition]').inputValue(),'base');
    assert.equal(await form.locator('[aria-label=故事分线]').inputValue(),'am');
    assert.equal(await L('[data-route-card]:visible').count(),1);
    await activate(L('[data-member=leonie] h3 a'));
    await activate(card);
    await activate(back);
    assert.equal(local(page),teams+'?chapter=19&dlc=1#vw');

    await page.goto(roster+'#journal');
    await query.fill('佩托拉 飞龙将领');
    await activate(L('[data-route-card]:visible').last());
    await page.goBack();
    await query.waitFor();
    assert.equal(await query.inputValue(),'佩托拉 飞龙将领');
    assert.equal(await L('[data-route-card]:visible').count(),2);
    await activate(L('[data-route-card]:visible').first());
    assert.equal(await back.count(),0);
    await activate(results);
    assert.equal(await L('[data-route-card]:visible').count(),2);

    await page.goto(houses.hub);
    const academy = L('[data-school-form]');
    await academy.locator('[name=house]').selectOption('gd');
    await academy.locator('[name=chapter]').selectOption('7');
    const search = L('[data-quick] [type=search]');
    await search.fill('雷欧妮 猎箭齐发');
    await L('[data-quick] [name=dlc]').check();
    await activate(L('[data-quick-build]:visible'));
    assertChapter(page);
    assert.equal(current(page).searchParams.get('dlc'),'1');
    await activate(L('[data-project=classes] summary'));
    await activate(L('[data-project=classes] nav a'));
    assert.equal(current(page).hash,'#bow-knight-projects-classes-list');
    assertChapter(page);
    await page.reload();
    assert(await L('[data-project=classes]').evaluate(el=>el.open));
    await activate(results);
    assert.equal(await search.inputValue(),'雷欧妮 猎箭齐发');
    assert.equal(await academy.locator('[name=house]').inputValue(),'gd');
    assert.equal(await academy.locator('[name=chapter]').inputValue(),'7');
    assert(await L('[data-quick] [name=dlc]').isChecked());
    await search.fill('雷欧妮');
    await activate(L('[data-quick-person]:visible'));
    await activate(card);
    await activate(L('#sniper-kit nav a'));
    assert.equal(current(page).hash,'#bow-knight-kit');
    await activate(back);
    assert.equal(local(page),teams+'?house=gd&chapter=7&dlc=1#academy');

    await page.goto(houses.hub);
    await L('[data-war-route]').selectOption('vw');
    await L('[data-battle]').selectOption('19');
    await search.fill('雷欧妮 猎箭齐发');
    await activate(L('[data-quick-build]:visible'));
    assertChapter(page,'vw','19');
    await activate(results);
    assert.equal(await L('[data-battle]').inputValue(),'19');

    // A direct mission link cannot place Dedue in Crimson Flower. A player can
    // still look him up explicitly and return to the search or their chapter.
    const dedue=guide+'blue-lions/dedue/';
    const conflict='?from=teams&route=cf&chapter=13';
    for (const link of [dedue,dedue+'builds/fortress/']) {
      await page.goto(link+conflict);
      assert.equal(await back.count(),0);
      assert.equal(await L('[data-moon]:visible').count(),0);
    }
    await page.goto(roster+conflict+'&name=杜笃#journal');
    await activate(L('[data-member=dedue] h3 a'));
    assert.equal(await L('[data-moon]:visible').count(),0);
    await activate(L('[data-build-card]').first());
    assert.equal(await back.count(),1);
    await activate(results);
    assert.equal(await L('[data-roster] > form [name=name]').inputValue(),'杜笃');
    await activate(back);
    assert.equal(local(page),teams+'?chapter=13#cf');

    const battle = houses.hub+'battles/gd-01/?house=gd&chapter=1#finish';
    await page.goto(battle);
    await activate(L('#finish [data-study-link=person]'));
    await activate(card);
    await activate(switchToBow);
    await page.reload();
    assert.equal(await back.count(),0);
    assert.equal(await results.count(),0);
    assert.equal(current(page).searchParams.get('step'),'finish');
    await activate(L('[data-battle-return]'));
    assert.equal(local(page),battle);

    await page.goto(sniper+'?from=academy&house=be&chapter=11');
    await activate(switchToBow);
    assert.equal(current(page).searchParams.has('route'),false);
    await activate(back);
    assert.equal(local(page),teams+'?house=be&chapter=11#academy');
    for (const query of ['', 'chapter=7&house=gd', 'from=teams&route=cf&chapter=19',
      'from=teams&route=am&chapter=13&chapter=14','from=academy&house=gd&chapter=7&route=am',
      'from=academy&house=be&chapter=7&dlc=1&dlc=0', 'battle=gd-01&house=gd&chapter=1&step=constructor',
      'via=https://example.invalid&return=https://example.invalid','via=roster&via=quick&name=雷欧妮']) {
      await page.goto(sniper+(query?'?'+query:'')+'#sniper-skills');
      assert.equal(await L('.build-page .sample-link:visible').count(),0,query);
      assert.equal(await switchToBow.evaluate(a=>a.search),'');
      assert(await L('#sniper-skills').isVisible());
      await fits(page);
    }
    console.log(size[0],'学院、战争篇、名册、快查、战役、同项对照、复制/刷新/后退及冲突参数通过');
    await page.close();
  }
});
