import { capture } from './houses-planner-utils.mjs';
import assert from 'node:assert/strict';
import { browserTest, activate, fits, houses } from './guide-browser.mjs';
const home=houses.guide+'golden-deer/leonie/';
const path=key=>home+'builds/'+key+'/';
await browserTest(async open=>{
  for (const width of [320,375,768,1080,1280,1440]) {
    const page=await open([width,900],{colorScheme:width%2===0?'dark':'light'});
    if (width===320 || width===1440) await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
      document.documentElement.style.setProperty('font-size','200%','important');
    }));
    await page.goto(home+'?house=gd&chapter=1&battle=gd-01&step=prepare#training-goal');
    await fits(page);
    await activate(page.locator('[data-build-card]').first());
    assert.match(await page.locator('[data-battle-return]').getAttribute('href'),/#prepare$/);
    await fits(page);
    await activate(page.locator('#sniper-kit nav a').first());
    assert.equal(new URL(page.url()).hash,'#bow-knight-kit');
    const nearby=page.locator('#bow-knight-kit > [data-topic-return]');
    assert.equal(await nearby.getAttribute('href'),await page.locator('[data-battle-return]').getAttribute('href'));
    assert.match(await nearby.innerText(),/金鹿首战/);
    await fits(page);
    await page.goBack();
    assert.equal(new URL(page.url()).pathname,path('sniper'));
    await activate(page.locator('.build-tabs a').last());
    assert.match(await page.locator('#bow-knight-arts').innerText(),/近距离连射/);
    await activate(page.locator('[data-battle-return]'));
    assert.equal(new URL(page.url()).hash,'#prepare');
    await page.close();
    console.log(width,'选择、同节切换、后退、战役回程通过');
  }
  const page=await open([375,812],{javaScriptEnabled:false});
  await page.route('**/*',r=>r.request().resourceType()==='image'?r.abort():r.continue());
  await page.goto(home);
  await activate(page.locator('[data-build-card]').first());
  await activate(page.locator('.build-quick a').last());
  assert.match(await page.locator('#sniper-example').innerText(),/拉斐尔/);
  await activate(page.locator('.build-tabs a').last());
  assert.match(await page.locator('#bow-knight-example').innerText(),/反击/);
  await fits(page);
  console.log('脚本与图片均关闭时可阅读两篇攻略');
});

await browserTest(async open=>{
  for(const [w,script] of [[375,true],[1440,true],[320,false]]) {
    const page=await open([w,850],{javaScriptEnabled:script,colorScheme:w===320?'dark':'light'});
    await page.route('**/*',r=>r.request().resourceType()==='image'?r.abort():r.continue());
    await page.goto(path('sniper'));
    if(w===320) await page.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
    await activate(page.locator('#sniper-arts .project-jump a').first());
    const section=page.locator('[data-project=moves]');
    await section.locator('dl').waitFor();
    assert.match(await section.locator('dl').innerText(),/近距离连射/);
    await fits(page);
    await activate(section.locator('nav a').first());
    assert.equal(new URL(page.url()).hash,'#bow-knight-projects-moves-list');
    await section.locator('dl').waitFor();
    assert.equal(await page.locator('#sniper-projects-moves-list').count(),0);
    await fits(page);
    for(const [person,part,need] of [
      ['blue-lions/felix/builds/grappler/','moves',['踏步连击','魔法强打']],
      ['golden-deer/lysithea/builds/gremory/','magic',['暗黑冲击T','传送','阿卜拉克萨斯']],
      ['black-eagles/petra/builds/dragon-lure/','classes',['剑客','弓箭手']],
    ]) {
      await page.goto(houses.guide+person);
      const group=page.locator('[data-project='+part+']');
      await activate(group.locator('summary'));
      const contents=await group.locator('dl').innerText();
      for(const text of need) assert(contents.includes(text),text);
      await capture(page,'培养清单-'+part,'[data-project='+part+']');
      if(part==='magic') assert.equal(await group.locator('dt').count(),10);
      if(part==='classes') {
        await activate(group.locator('nav a'));
        await group.locator('dl').waitFor();
        assert.match(page.url(),/dragon-strike-projects-classes-list/);
        assert.match(await group.locator('dl').innerText(),/土匪/);
      }
      await fits(page);
    }
    await page.close();
    console.log(w,script,'推荐、完整选项、同项目对照与无图走读通过');
  }
});
