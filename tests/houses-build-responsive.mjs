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
