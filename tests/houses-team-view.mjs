import assert from 'node:assert/strict';
import { activate,browserTest,houses } from './guide-browser.mjs';
import { capture, views } from './houses-planner-utils.mjs';

await browserTest(async open=>{
  for (const size of views) {
    const page=await open(size);
    const L=s=>page.locator(s);
    const T=s=>L('#team '+s);
    const count=T('[data-counts]');
    const starters=T('[data-lineup=starters] [data-teammate]');
    const group=(key,id)=>T('[data-lineup='+key+'] [data-teammate='+id+']');
    const button=(id,action)=>T('[data-teammate='+id+'] [data-lineup-action='+action+']');
    const visit=async q=>{
      await page.goto(houses.guide+'characters/?'+q+'#team');
      await T('[data-counts] h3').waitFor();
    };
    const add=async id=>{
      await T('select[data-new-member]').selectOption(id);
      await activate(T('.team-add button'));
    };
    await page.goto(houses.guide+'summary/teams/?chapter=16#am');
    await activate(L('[data-deployment=am] a[href$="#team"]'));
    await group('joining','dedue').waitFor();
    assert.match(await count.innerText(),/2 \/ 10 人/);
    await activate(L('[data-member=ashe] [data-team-add]'));
    assert.equal(await starters.count(),1);
    await activate(L('[data-member=ashe] [data-team-add]'));
    assert.match(await T('[data-team-status]').innerText(),/未重复/);
    assert.equal(await starters.count(),1);
    for (const id of ['felix','mercedes','sylvain','ingrid','annette','gilbert','shamir']) await add(id);
    assert.equal(await starters.count(),8);
    assert.match(await count.innerText(),/还可选 0/);
    assert(!page.url().includes('ashe'));
    await add('cyril');
    assert(await group('overflow','cyril').isVisible());
    assert(await group('joining','dedue').isVisible());
    await capture(page,'苍月满编','#team');
    await activate(button('ashe','bench'));
    assert(await group('reserve','ashe').isVisible());
    assert(await group('starters','cyril').isVisible());
    await activate(button('ashe','promote'));
    assert(await group('overflow','cyril').isVisible());
    await activate(button('cyril','remove'));
    await page.reload();
    await group('starters','ashe').waitFor();
    assert.equal(await starters.count(),8);
    await activate(T('[data-edit-progress]'));
    await T('[data-pick-chapter]').selectOption('13');
    await Promise.all([page.waitForURL(u=>u.searchParams.get('chapter')==='13'),T('[data-pick-progress] button').click()]);
    await T('[data-lineup=wave]').first().waitFor();
    assert.equal(await T('[data-lineup=wave]').count(),3);
    assert.match(await count.innerText(),/9 人/);
    assert(!await T('.team-add').isVisible());
    assert(await group('unavailable','shamir').isVisible());
    assert.match(await T('[data-team-list]').innerText(),/第 9 列/);
    for (const route of ['ss','vw']) {
      await visit('chapter=13&route='+route);
      assert.match(await count.innerText(),route==='ss'?/8 人/:/9 人/);
      assert.equal(await T('[data-lineup=wave]').count(),3);
    }
    await visit('chapter=13&route=cf');
    assert.match(await count.innerText(),/11 人/);
    assert(await T('.team-add').isVisible());
    await visit('chapter=16&route=am');
    assert.equal(await starters.count(),8);
    await page.goto(houses.guide+'characters/?chapter=14&route=vw&left=claude&right=hilda#compare');
    await activate(L('#compare [data-team-add=hilda]'));
    await T('[data-teammate=hilda]').waitFor();
    await page.goto(houses.guide+'characters/?chapter=14&route=vw&job=bow#roles');
    await activate(L('#roles [data-team-add=leonie]'));
    await T('[data-teammate=leonie]').waitFor();
    await page.evaluate(()=>sessionStorage.clear());
    await visit('chapter=13&route=am');
    await capture(page,'固定到场','#team');
    await visit('chapter=8&house=gd');
    assert.match(await count.innerText(),/暂不推算/);
    const gap=T('a[href*="job=heal"]');
    await activate(gap);
    await L('#roles [data-role-member=marianne]').waitFor();
    assert.equal(await L('#roles [data-job]').inputValue(),'heal');
    await page.close();
    console.log(size.join('×'),'加入编队、超额与候补、四线切换、固定到场和岗位缺口通过');
  }
});
