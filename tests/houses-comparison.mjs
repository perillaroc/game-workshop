import assert from 'node:assert/strict';
import { activate, browserTest, fits, houses } from './guide-browser.mjs';

const guide = houses.guide;
const roster = guide + 'characters/?';
const war = (route,n) => 'from=teams&route=' + route + '&chapter=' + n;
await browserTest(async open => {
  for (const size of [[375,812],[1440,900]]) {
    const page = await open(size);
    const L = selector => page.locator(selector);
    const read = selector => L(selector).innerText();
    const cell = (key,id) => read('[data-criterion=' + key + '] [data-archer=' + id + ']');
    const compare = async query => {
      await page.goto(roster + query + '#bow-pair');
      assert(await L('#bow-pair').evaluate(el=>el.open));
      await fits(page);
    };
    await page.goto(guide + 'church/alois/?from=academy&house=be&chapter=11#alois');
    assert.equal(await L('[data-training-stage]').count(),0);
    const count=await L('[data-build-card]').count();
    if (count) assert.equal(count,3);
    else assert.equal(await L('[data-training]:visible').count(),3);
    await page.goto(guide + 'blue-lions/ashe/?from=academy&house=bl&chapter=12#ashe');
    assert.match(await read('[data-field-title]'),/可出击/);
    await activate(L('.bow-link'));
    assert.match(await read('[data-advice-note]'),/第 13 章亚修随吉尔伯特到场/);
    assert.match(await cell('equipment','ashe'),/轻弓和伤药/);
    assert.match(await cell('next','shamir'),/第 13 章.*不能上场/);
    assert.match(await cell('power','ashe'),/曲射/);
    assert.match(await cell('cost','shamir'),/精通.*猎箭齐发/);
    assert.match(await read('[data-example]'),/35 点体力.*仍差 1 点/);
    await fits(page);
    await activate(L('[data-archers] [data-edit-progress]'));
    await L('[data-pick-chapter]').selectOption('13');
    await Promise.all([page.waitForURL(u=>u.searchParams.get('chapter')==='13'),L('[data-pick-progress] button').click()]);
    assert.match(await read('[data-advice-title]'),/亚修固定到场，萨米亚不能替换/);
    assert.match(await cell('now','ashe'),/第 3 回合/);
    assert.match(await cell('now','shamir'),/不能上场/);
    await activate(L('.archer-head a').last());
    assert.match(await read('[data-field-title]'),/不能上场/);
    assert.match(await read('[data-field-note]'),/固定到场/);
    await activate(L('.bow-link'));
    await activate(L('[data-roster] [data-back]'));
    assert(page.url().endsWith('summary/teams/?chapter=13#am'));
    for (const route of ['ss','vw']) {
      await compare(war(route,13));
      assert.match(await read('[data-advice-title]'),/两人都不能部署/);
      assert(!await L('.forecast').isVisible());
      await compare(war(route,15));
      assert.match(await cell('now','ashe'),/不能上场/);
      assert.match(await cell('next','ashe'),/第 16 章.*需已在队/);
    }
    await compare(war('cf',13));
    assert.match(await read('[data-advice-title]'),/两人都在队/);
    await compare(war('cf',18));
    assert.match(await cell('next','ashe'),/已到本线终章/);
    await compare('from=academy&house=bl&chapter=7');
    assert.match(await cell('now','shamir'),/学级对抗战/);
    await page.goto(guide + 'blue-lions/dedue/?' + war('am',16) + '#dedue');
    assert.match(await read('[data-verdict]'),/有条件归队/);
    assert.match(await read('[data-field-title]'),/战中到场/);
    console.log(size.join('×'),'公开训练、两人互跳、四线第 13 章、固定算例、交接与归队通过');
    await page.close();
  }
});
