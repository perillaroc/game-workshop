import assert from 'node:assert/strict';
import path from 'node:path';
import { activate, browserTest, fits, houses } from './guide-browser.mjs';

const teams = houses.guide + 'summary/teams/';
const recruit = houses.guide + 'reference/recruitment/';
const black = teams + '?house=be&chapter=11#academy';
const snap = async (page, name) => {
  await fits(page);
  if (process.env.GUIDE_SCREENSHOTS) {
    await page.screenshot({ path:path.join(process.env.GUIDE_SCREENSHOTS, 'houses-' + page.viewportSize().width + '-' + name + '.png') });
  }
};
await browserTest(async open => {
  for (const size of [[375,812],[1440,900]]) {
    const page = await open(size, { colorScheme:'light' });
    await page.goto(black);
    await page.evaluate(() => document.fonts.ready);
    const academy = page.locator('[data-academy]');
    const story = academy.locator('[data-branch-story]');
    assert.equal(await page.locator('[data-war-link=academy]').getAttribute('href'), '?house=be&chapter=11#academy');
    const positions = {};
    for (const [name, selector] of Object.entries({ save:'[data-save]', invitation:'[data-task="alois"] a', story:'[data-branch-story] summary' })) {
      const box = await academy.locator(selector).boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= size[1], name + ' 应在首屏内 ' + size[0]);
      positions[name] = Math.round(box.y);
    }
    assert.equal(await story.getAttribute('open'),null);
    assert.match(await academy.innerText(), /C\+[\s\S]+答应同行[\s\S]+个别指导/);
    assert.doesNotMatch(await academy.innerText(), /杜笃|弱者之战|芙莲离开|保护她|帝都|·\s+·/);
    await snap(page,'be-11');
    await activate(academy.locator('[data-task="alois"] a'));
    assert.match(page.url(), /church\/alois\/\?from=academy&house=be&chapter=11#alois$/);
    await page.reload();
    await activate(page.locator('[data-back]'));
    assert(page.url().endsWith(black));
    await activate(academy.locator('[data-battle-list] header a'));
    assert(page.url().endsWith(recruit + '?house=be&chapter=11#events'));
    const list = page.locator('[data-event-list]');
    assert.doesNotMatch(await list.innerText(), /弱者之战|杜笃|帝都|芙莲离开/);
    assert.equal(await list.locator('[data-kind="外传"]:visible').count(),9);
    await page.locator('[name=person]').fill('阿罗伊斯');
    await Promise.all([
      page.waitForURL(url => url.hash === '#recruit' && url.searchParams.get('person') === '阿罗伊斯'),
      page.locator('[formaction="#recruit"]').click(),
    ]);
    assert.equal(await page.locator('[data-person]:visible').count(),1);
    assert.equal(await page.locator('[data-exception][open]').count(),0);
    await activate(page.locator('[data-person]:visible h3 a'));
    await activate(page.locator('[data-back]'));
    assert(page.url().endsWith(black));
    await activate(academy.locator('.day-links a').filter({hasText:'人物名册'}));
    const back = page.locator('[data-back]');
    assert.equal(await back.getAttribute('href'),black);
    await page.locator('[data-roster] input[name=name]').fill('阿罗伊斯');
    await Promise.all([page.waitForURL(url => url.searchParams.get('name') === '阿罗伊斯'), page.locator('[data-roster] > form button').click()]);
    await activate(page.locator('[data-member=alois] h3 a'));
    await activate(page.locator('[data-back]'));
    assert(page.url().endsWith(black));
    await activate(academy.locator('.day-links a').filter({hasText:'个人习得'}));
    await activate(page.locator('[data-lookup] a').filter({hasText:'传送'}).first());
    await activate(page.locator('[data-learn]:visible a').first());
    await activate(page.locator('[data-back]'));
    assert(page.url().endsWith(black));
    await activate(academy.locator('[data-branch-link]'));
    await page.locator('[data-branch-story][open]').waitFor();
    assert(await story.evaluate(e => e.open && e.innerText.includes('帝都')));
    await page.goto(black);
    await page.locator('[data-branch-story]:not([open])').waitFor();
    assert.equal(await story.getAttribute('open'),null);
    console.log(size.join('×'), positions, '黑鹫留档、邀请、剧透边界与四种回程通过');
    await page.close();
  }

  const page = await open([375,812],{colorScheme:'light'});
  const by = s => page.locator(s);
  const site = () => page.goto(houses.hub);
  await site();
  assert.match(await by('.sequence').innerText(), /选学级.+模拟战.+招募.+分线.+所选路线/);
  for (const [id, person] of [['be','艾黛尔贾特'],['bl','帝弥托利'],['gd','库罗德']]) {
    await activate(by('[data-start=' + id + ']'));
    const first = by('[data-starter]:visible');
    assert.equal(await first.count(),1);
    assert((await first.innerText()).includes(person));
    assert.equal(await first.locator('li').first().locator('p').evaluate(el => el.innerText.split('、').length),5);
    assert.equal(await by('[data-school-form] [name=house]').inputValue(),id);
  }
  await snap(page,'opening');
  const war = by('[data-war-route]');
  for (const [key,end] of [['vw',22],['cf',18],['ss',21],['am',22]]) {
    await war.selectOption(key);
    const select = by('[data-battle]');
    assert.deepEqual(await select.locator('option').evaluateAll(els => els.map(el => +el.value)),Array.from({length:end-12},(_,i) => i+13));
    await select.selectOption(String(end));
    assert((await by('[data-battle-form]').getAttribute('action')).endsWith('#' + key));
  }
  await Promise.all([page.waitForURL(url => url.hash === '#am' && url.searchParams.get('chapter') === '22'),by('[data-battle-form] button').click()]);
  assert.match(await by('[data-limit]:visible').innerText(), /12 人/);
  await site();
  const lookup = by('[data-quick] [type=search]');
  await lookup.fill('希尔凡');
  assert.equal(await by('[aria-label=人物结果] a:visible').count(),1);
  assert.match(await by('[aria-label=外传结果]').innerText(), /不被眷顾的人们/);
  await lookup.fill('近距离连射');
  assert.equal(await by('[aria-label=招式结果] a:visible').count(),1);
  await lookup.fill('弱者之战');
  assert.equal(await by('.suggestions a:visible').count(),0);
  await by('[data-quick] [name=scope]').check();
  await activate(by('.suggestions a:visible'));
  assert.equal(await by('[data-event=dedue]:visible').count(),1);
  assert.equal(await by('[data-story][open]').count(),0);
  await site();
  const form = by('[data-school-form]');
  await form.locator('[name=house]').selectOption('be');
  await form.locator('[name=chapter]').selectOption('12');
  await form.locator('[name=route]').selectOption('ss');
  await Promise.all([page.waitForURL(url => url.hash === '#academy' && url.searchParams.get('route') === 'ss'),form.locator('button').click()]);
  assert.equal(await by('[data-task=invite-hilda]:visible').count(),1);
  assert.match(await by('[data-prep]:visible').innerText(),/银雪.+10 人[\s\S]+西提司/);
  assert.equal(await by('[data-battle-id=hilda]:visible').count(),1);
  await snap(page,'ss-12');
  await activate(by('[data-task=invite-hilda] h3 a'));
  assert.equal(await by('[data-back]').getAttribute('href'),teams + '?house=be&route=ss&chapter=12#academy');
  await activate(by('[data-back]'));
  await activate(by('[data-next-war=ss]'));
  assert.match(await by('[data-battle-list]').innerText(), /没有自由出击日/);

  await page.goto(teams + '?house=be&chapter=12#academy');
  assert.equal(await by('[data-prep]:visible, [data-task=invite-hilda]:visible, [data-battle-id=hilda]:visible').count(),0);
  assert(await by('[data-undecided]').isVisible());
  await by('.school-form [name=route]').selectOption('cf');
  await Promise.all([page.waitForURL(url => url.searchParams.get('route') === 'cf'),by('.school-form button').click()]);
  assert.match(await by('[data-prep]:visible').innerText(),/临时营地.+不能再招/);
  assert.doesNotMatch(await by('[data-academy]').innerText(),/邀请希尔妲|固定到场|邀请阿罗伊斯/);
  await page.goto(teams + '?house=bl&chapter=9#academy');
  const shortcut = by('.sidebar-content a').filter({ hasText:'苍月出击' }).first();
  assert((await shortcut.getAttribute('href')).endsWith('?chapter=13#am'));
  assert.match(await by('[data-task=cup]').innerText(),/第二周结束前/);
  assert.match(await by('[data-task=rhea-c]').innerText(),/本章截止/);
  assert.match(await by('[data-battle-id=dedue]').innerText(),/C 支援/);
  await snap(page,'bl-9');
  await by('[data-expand]').click();
  assert.equal(await by('[data-battle-id]:visible').count(),11);
  await by('.school-form [name=dlc]').check();
  await Promise.all([page.waitForURL(url => url.searchParams.get('dlc') === '1'),by('.school-form button').click()]);
  await by('[data-expand]').click();
  assert.equal(await by('[data-battle-id]:visible').count(),14);
  await activate(by('[data-battle-list] header a'));
  assert.equal(await by('[data-kind="外传"]:visible').count(),14);
  assert.equal(await by('[data-story][open]').count(),0);
  await activate(by('[data-back]'));
  assert(page.url().endsWith('?house=bl&chapter=9&dlc=1#academy'));
  await page.goto(teams + '?house=gd&chapter=10#academy');
  assert.equal(await by('[data-task=rhea-c]:visible').count(),0);
  assert.match(await by('[data-battle-id=hilda]').innerText(), /本章开始.+分隔世界的墙壁[\s\S]+锥里尔/);
  assert.equal(await by('[data-free-day] a').innerText(),'赤红谷冒险故事');
  await snap(page,'gd-10');
  await activate(by('[data-free-day] a'));
  assert.equal(await by('[data-event=canyon]:visible').getAttribute('data-status'),'deadline');
  await activate(by('[data-back]'));
  assert(page.url().endsWith('?house=gd&chapter=10#academy'));
  for (const [chapter,status] of [[6,'upcoming'],[7,'starting'],[9,'active'],[11,'deadline'],[12,'expired']]) {
    await page.goto(recruit + '?house=be&chapter=' + chapter + '&person=不被眷顾的人们#events');
    const event = by('[data-event]:visible');
    assert.equal(await event.count(),1);
    assert.equal(await event.getAttribute('data-event'),'sylvain');
    assert.equal(await event.getAttribute('data-status'),status);
    assert.match(await event.innerText(), /在队且存活/);
    if (chapter === 9) {
      await event.locator('summary').click();
      assert.match(await event.innerText(), /戈迪耶骑士团.+破裂之枪.+补拿/);
    }
  }
  await page.goto(recruit + '?route=ss&chapter=18&person=分隔世界的墙壁#events');
  assert.equal(await by('[data-event=hilda]').getAttribute('data-status'),'check');
  assert.match(await by('[data-event=hilda]').innerText(), /有分歧.+出击菜单/);
  await page.goto(recruit + '?house=bl&chapter=11&time=expired#events');
  assert.equal(await by('[data-event]:visible:not([data-status=expired])').count(),0);
  assert(await by('[data-event=rhea-c]').isVisible());
  await page.goto(recruit + '?scope=all&dlc=1#events');
  assert.equal(await by('[data-kind="外传"]:visible').count(),26);
  assert.equal(await by('[data-event]:visible').count(),34);
  assert.match(await page.title(),/手册 §11/);
  assert.match(await by('.sidebar-content').innerText(),/手册 §11/);
  await page.goto(houses.guide + 'introduction/');
  assert.match(await by('.sl-markdown-content p:visible').first().innerText(),/一周目顺序.+第一场模拟战/);
  await activate(by('.sl-markdown-content a').filter({hasText:'排第一场模拟战'}));
  assert(page.url().endsWith('?chapter=1#academy'));
  await activate(by('[data-pick=bl]'));
  assert.match(await by('[data-opening-team]:visible').innerText(), /帝弥托利、杜笃、菲力克斯、梅尔赛德司/);
  await page.goto(houses.guide + 'introduction/');
  await activate(by('.sl-markdown-content a').filter({hasText:'第 11～12 章分线与备装'}));
  assert(page.url().endsWith('?chapter=11#academy'));
  assert.equal(await by('[data-branch-story]:visible').count(),0);
  await activate(by('[data-pick=be]'));
  assert(page.url().endsWith(black));
  assert.equal(await by('[data-branch-story]').getAttribute('open'),null);
  const plain = await open([375,812],{javaScriptEnabled:false});
  await plain.goto(houses.hub);
  assert.equal(await plain.locator('[data-starter]:visible').count(),3);
  await plain.goto(recruit + '#events');
  const original = plain.locator('.guide-original');
  if (!(await original.evaluate(e=>e.open))) await original.locator(':scope > summary').click();
  assert.match(await original.innerText(), /第 7～11 章[\s\S]+不被眷顾的人们/);
  await fits(plain);
  console.log('三班开局、四线有效章数、扩展票、跨期查看、按外传名查前后章、标题与无脚本阅读通过');
});
