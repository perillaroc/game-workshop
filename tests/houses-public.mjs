import assert from 'node:assert/strict';
import { activate, browserTest, houses, fits } from './guide-browser.mjs';
import { capture } from './houses-planner-utils.mjs';

const urls = [houses.hub, ...['characters/#journal','characters/?house=gd&chapter=1&lineup=old#team','golden-deer/leonie/','reference/recruitment/#events',
  'summary/teams/?house=gd&chapter=1#academy','summary/teams/?chapter=13#am',
  'summary/teams/?chapter=21#vw','equipment/accuracy-ring/?from=teams&route=vw&chapter=21','equipment/knowledge-gem/',
  'characters/?left=leonie&right=cyril&chapter=7&house=gd#compare',
  'reference/learnsets/?skill=传送#skill-match','reference/scenarios/',
  'golden-deer/leonie/builds/sniper/#sniper-example','black-eagles/petra/builds/dragon-lure/',
  'church/flayn/builds/dark-flier/','ashen-wolves/hapi/builds/bishop/'].map(path => houses.guide + path), houses.hub+'battles/gd-01/'];
await browserTest(async open => {
  const baseline = [];
  for (const mode of ['empty','legacy','disabled']) {
    const page = await open([375,812]);
    const calls = [];
    await page.exposeFunction('reportPrivateUse', key => calls.push(key));
    await page.addInitScript(mode => {
      const book = 'workshop.houses.journal';
      const entries = [[localStorage,book],[sessionStorage,'houses.lineup.v1'],[sessionStorage,'houses.lineup.v1.old']];
      const original = Storage.prototype.getItem;
      const sample = '{"active":"old","profiles":[{"id":"old","name":"private-sentinel"}]}';
      for (const [store,key] of entries) {
        if (mode === 'legacy') store.setItem(key,sample);
      }
      window.untouched = () => entries.every(([store,key]) => original.call(store,key) === (mode==='legacy'?sample:null));
      for (const method of ['getItem','setItem','removeItem','clear']) {
        const fn = Storage.prototype[method];
        Storage.prototype[method] = function(...args) {
          if (method==='clear' || entries.some(([,key])=>String(args[0]).startsWith(key))) window.reportPrivateUse(method+' '+args[0]);
          if (mode==='disabled') throw new DOMException('disabled','SecurityError');
          return fn.apply(this,args);
        };
      }
    },mode);
    page.on('request',r => { if (/private-sentinel|records\/events\.json|journal|backup/.test(r.url())) calls.push(r.url()); });
    for (const [i,url] of urls.entries()) {
      await page.goto(url);
      await page.waitForLoadState();
      assert.equal(await page.locator('input[type=file],[data-open-journal],[data-log-person],[data-team-list],[data-team-add],[data-missions],[data-value],[data-training-stage],[data-forecast]').count(),0);
      if (url.endsWith('#compare')) await page.locator('#compare [data-study]').nth(1).waitFor();
      if (url.endsWith('#vw')) {
        const plan=page.locator('[data-lineup]:visible');
        await activate(plan.getByRole('button',{name:'没招萨米亚'}));
        assert.equal(await plan.locator('[data-handoff] dd').first().innerText(),'锥里尔');
      }
      const main = await page.locator('main').first().innerText();
      assert.doesNotMatch(main,/个人游玩手账|记录入队|记录到手账|导入备份|private-sentinel|加入编队|保存或恢复本章编队/);
      if (mode==='empty') baseline[i]=main;
      else assert.equal(main,baseline[i],mode+' '+url);
      assert(await page.evaluate(()=>window.untouched()));
      if (i===1) {
        assert.equal(await page.locator('[data-member]').count(),40);
        if (mode==='legacy') await capture(page,'旧书签查人物','[data-roster] > form');
      }
      await fits(page);
    }
    await page.goto(houses.hub);
    await page.locator('[data-school-form] [name=house]').selectOption('gd');
    await page.locator('[data-school-form] [name=chapter]').selectOption('7');
    await page.locator('[data-quick] [type=search]').fill('雷欧妮 猎箭齐发');
    await activate(page.locator('[data-quick-build]:visible'));
    await activate(page.locator('.build-tabs a').last());
    await page.reload();
    await activate(page.locator('.build-page [data-back]'));
    assert(page.url().endsWith('?house=gd&chapter=7#academy'));
    assert(await page.evaluate(()=>window.untouched()));
    assert.deepEqual(calls,[]);
    await page.close();
    console.log(mode, urls.length, '个公开入口，存储与文件检查通过');
  }
});
