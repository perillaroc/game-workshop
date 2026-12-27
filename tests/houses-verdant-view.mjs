import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browserTest, activate, fits, houses } from './guide-browser.mjs';

const {panels}=JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
const vw=panels.routes.routes.find(r=>r.id==='vw');
const teams=houses.guide+'summary/teams/';
const chapters=[19,20,21,22];
await browserTest(async open=>{
  for (const size of [[375,812],[1440,900]]) {
    const page=await open(size);
    const L=s=>page.locator(s);
    await page.goto(houses.hub);
    await L('[data-war-route]').selectOption('vw');
    await L('[data-battle]').selectOption('18');
    await activate(L('[data-battle-form] button'));
    const section=L('[data-deployment="vw"]:visible');
    await section.waitFor();
    assert.equal(await L('[data-lineup]:visible').count(),0);
    assert.doesNotMatch(await section.innerText(),/十杰|拉弥奴|沼泽|地震/);
    const plan=section.locator('[data-lineup]:visible');
    const onPage=s=>plan.locator(s);
    const roster=()=>onPage('[data-seat] a:visible').allTextContents();
    for (const n of chapters) {
      await activate(section.locator('[data-chapter="'+n+'"]'));
      const path=teams+'?chapter='+n+'#vw';
      assert(page.url().endsWith(path));
      assert.equal(await section.locator('[data-limit]:visible').getAttribute('data-limit'),String(n));
      const row=vw.rows.find(r=>r.limits[0].chapter===n);
      const {extra,gear,swaps,before,action}=row.plan;
      const expected=[...vw.core,...extra];
      assert.deepEqual(await roster(),expected);
      assert.equal(await onPage('[data-seat] strong:visible').count(),2);
      const shown=await section.innerText();
      assert(shown.includes(before) && shown.includes(action));
      if (n<22) assert.doesNotMatch(shown,/十杰|拉弥奴|沼泽/);
      if (n<21) assert.doesNotMatch(shown,/侧室|地震/);
      if (n===20) assert.match(shown,/无自由出击日/);
      const holders=()=>onPage('[data-handoff] dd').allInnerTexts();
      assert.deepEqual(await holders(),[gear.ring,gear.gem]);
      const targets=await onPage('a[data-related]').evaluateAll(links=>links.map(a=>a.search));
      assert(targets.length>=expected.length+2);
      assert(targets.every(q=>q==='?from=teams&route=vw&chapter='+n));
      await fits(page);
      for (const {gap,out,into,note} of swaps) {
        const choice=plan.getByRole('button',{name:gap,exact:true});
        await activate(choice);
        assert.equal(await choice.getAttribute('aria-pressed'),'true');
        assert.deepEqual(await roster(),expected.map(p=>p===out?into:p));
        assert.equal(await onPage('[data-scenario]:visible').count(),1);
        assert((await onPage('[role=status]').innerText()).includes(note));
        assert.deepEqual(await holders(),[gear.ring,gear.gem].map(p=>p===out?into:p));
        await fits(page);
      }
      await activate(onPage('[data-swap=""]'));
      assert.deepEqual(await roster(),expected);
      await activate(onPage('[data-swap]').nth(1));
      await activate(onPage('[data-seat] [data-replacement]:visible a'));
      assert.equal(new URL(page.url()).search,'?from=teams&route=vw&chapter='+n);
      await activate(L('[data-back]:visible'));
      assert(page.url().endsWith(path));
      await activate(onPage('[data-handoff] dt a').nth(n%2));
      await L('[data-gear-page]').waitFor();
      await activate(L('[data-back]:visible'));
      assert(page.url().endsWith(path));
      assert.deepEqual(await roster(),expected);
    }
    await activate(section.locator('[data-paid-war]'));
    await activate(onPage('[data-seat] a:visible').first());
    assert.equal(new URL(page.url()).search,'?from=teams&route=vw&chapter=22&dlc=1');
    await activate(L('[data-back]:visible'));
    assert(page.url().endsWith('?chapter=22&dlc=1#vw'));
    await activate(L('[data-war-link=am]'));
    await L('[data-deployment=am]:visible').waitFor();
    assert.equal(await L('[data-lineup]:visible').count(),0);
    assert.equal(await L('[data-limit]:visible').getAttribute('data-limit'),'22');
    console.log(size.join('×'),'四章 46 席、10 种缺员、配件随人交接、跨页回程及后章战法隐藏通过');
    await page.close();
  }
  const narrow=await open([320,740],{colorScheme:'dark'});
  await narrow.goto(teams+'?chapter=21#vw');
  await narrow.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
  const plan=narrow.locator('[data-lineup]:visible');
  await activate(plan.getByRole('button',{name:'没招萨米亚'}));
  await fits(narrow);
  assert.deepEqual(await plan.locator('ol, li, dt, dd, p, button').evaluateAll(els=>els
    .filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1).map(e=>e.innerText)),[]);
  console.log('320 宽、200% 字号下首发、换人与配件分栏无局部裁切');
});
