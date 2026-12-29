import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { browserTest, fits, activate } from './guide-browser.mjs';
import { root, gameId } from '../scripts/fortunes/import.mjs';
const pages=JSON.parse(readFileSync(join(root,'src/data/fortunes/catalog.json'),'utf8'));
const home='/games/'+gameId+'/';
const url=id=>id==='home'?home:pages.find(p=>p.id===id).url;
const check=async (el,re)=>assert.match((await el.textContent()).trim(),re);
async function capture(page,locator,label){
  if (!process.env.FW_SHOTS)return;
  await locator.evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:join(process.env.FW_SHOTS,label+'-'+page.viewportSize().width+'.png')});
}
await browserTest(async open=>{
  for(const width of [375,1440]) {
    const p=await open([width,width>768?960:876],{colorScheme:width>768?'light':'dark'});
    const loc=k=>p.locator(k);
    const go=(id,hash='')=>p.goto(url(id)+hash);
    const click=k=>activate(loc(k));
    await go('build-cai');
    await click('#loadout details:first-of-type > summary:first-child >> nth=0');
    await check(loc('#fw-capacity'),/10 次.*强化条件可用 9 次/);
    await loc('#fw-dur').fill('5');
    await check(loc('#fw-capacity'),/最多 3 次.*剩 1 点/);
    await click('#wear summary');
    await click('[data-sequence="2 2 4"]');
    await check(loc('#fw-seq-bill'),/5 → 3 → 1 → 0.*已完成 3/);
    await click('[data-sequence="4 2 2"]');
    await check(loc('#fw-seq-bill'),/余下 1 次无法/);
    await loc('#fw-sequence').fill('2 0');
    await check(loc('#fw-seq-bill'),/请检查/);
    await loc('#fw-dur').fill('0');
    await check(loc('#fw-capacity'),/先换武器/);
    await click('#loadout a[href*="use-check"]');
    for(const [key,value] of [['job','荣光骑士'],['move','旋风枪'],['unit','cai']])
      assert.equal(await loc('#use-check [name='+key+']').inputValue(),value);
    for(const key of ['equipped','learned','deployed'])await loc('#use-check [name='+key+']').check();
    await check(loc('#use-check output'),/本场可以使用/);
    await go('build-tialla');
    await click('#loadout details > summary');
    await check(loc('#loadout'),/远程圣疗.*基础 5 次/s);
    await capture(p,loc('#loadout'),'C5-法术准备');
    await go('build-anna');
    assert.equal(await loc('.fw-plan a[href*="use-check"]').count(),0);
    await check(loc('#loadout'),/猛攻多 1 次/);
    await go('prototype-7');
    await click('.fw-use-weapon > summary');
    await click('#wear summary');
    await click('[data-sequence="2 2 4"]');
    await capture(p,loc('#wear'),'C5-战技顺序');
    await go('merge');
    await loc('#fw-case-0').selectOption('replay');
    await loc('#fw-case-1').selectOption('fusion');
    await loc('#fw-compare-what').selectOption('1');
    await check(loc('.fw-sidebyside'),/回旧章.*融合/s);
    await capture(p,loc('#carry-check'),'E2-继承对照');
    await click('button[data-example]');
    await check(loc('#fw-merged'),/36 与 35.*39（提高 0/);
    await loc('#fw-mod-1').fill('-1');
    await loc('#fw-stat-cap').fill('44');
    await check(loc('#fw-merged'),/44（提高 5.*上限限制/);
    await loc('#fw-stat-cap').fill('38');
    await check(loc('#fw-merged'),/核对/);
    await click('[data-wipe]');
    assert(await loc('#fw-stat-0').evaluate(el=>el===document.activeElement));
    await go('boons');
    await loc('#fw-wallet').fill('1250');
    await loc('#fw-combine').fill('2');
    await loc('#fw-keep').fill('100');
    await loc('#fw-changed').selectOption('2');
    const menus=loc('#boon-16 select');
    await menus.nth(0).selectOption('1');
    await menus.nth(1).selectOption('3');
    await check(loc('#fw-estimate'),/预留后 550.*手动融合 600.*还差 50/s);
    await loc('#fw-changed').selectOption('1');
    await check(loc('#fw-estimate'),/需要更多/);
    await loc('#fw-combine').fill('0.5');
    await check(loc('#fw-estimate'),/整数/);
    await click('#boon-16 a[href*="anna-shop"]');
    await check(loc('#fw-stock-sum'),/120,000/);
    await loc('#fw-stock-discount').selectOption('30');
    await check(loc('#fw-stock-sum'),/84,000.*36,000/);
    await click('[data-stock-none]');
    await check(loc('#fw-stock-sum'),/货架已空/);
    assert.equal(await loc('.fw-steps input:checked').count(),0);
    for(let i=0;i<3;i++)await loc('#fw-stock-'+i).check();
    await loc('#fw-stock-money').fill('45000');
    await loc('#fw-stock-keep').fill('3500');
    await check(loc('#fw-stock-sum'),/42,000.*还差 500/);
    await capture(p,loc('[data-stock]'),'E4-安娜备款');
    await loc('#fw-stock-money').fill('-1');
    await check(loc('#fw-stock-sum'),/正整数/);
    await go('temples');
    await click('[data-three]');
    await check(loc('#fw-prep-sum'),/45,000.*900/);
    await loc('#auroras-temple select').selectOption('request');
    await check(loc('#fw-prep-sum'),/40,000.*700/);
    assert.doesNotMatch(await loc('#fw-prep-sum').textContent(),/青津吉/);
    await p.reload();
    await check(loc('#fw-prep-sum'),/40,000/);
    await capture(p,loc('#temple-cost'),'E4-主殿计划');
    await click('#auroras-temple a[href*="#auroras-request"]');
    assert(await loc('#auroras-request').evaluate(d=>d.open));
    await click('#fw-origin');
    await check(loc('#fw-prep-sum'),/40,000/);
    await click('[data-reset-prep]');
    await check(loc('#fw-prep-sum'),/0 金/);
    await go('aurora');
    await loc('.fw-steps input[value=main]').check();
    await click('[data-check] a[href*="#late-party"]');
    assert(await loc('#field-tactics').evaluate(el=>el.open));
    await click('[data-late-all]');
    await check(loc('[data-late-result]'),/待补 10 人，共 17 席.*待补 18 人，共 25 席/s);
    await capture(p,loc('#late-party'),'E4-终盘补位');
    await loc('#fw-late-anna').uncheck();
    await check(loc('[data-late-result]'),/待补 11 人，共 17 席.*待补 19 人，共 25 席/s);
    await click('#fw-origin');
    assert(await loc('.fw-steps input[value=main]').isChecked());
    assert(!await loc('.fw-steps input[value=roster]').isChecked());
    await go('salvation-6');
    assert(!await loc('#field-tactics').evaluate(el=>el.open));
    await p.close();
    console.log(width+'px 继承、融合、祝福、店价、神殿待办与终盘补位通过');
  }

  const noScript=await open([320,812],{javaScriptEnabled:false});
  for(const [id,sel,pattern] of [
    ['temples','#marss-temple',/刀剑将领/], ['anna','#anna-shop',/84,000/], ['merge','#carry-fusion',/能力/],
    ['salvation-6','#late-party',/东翼护卫/], ['classes','[data-entry]',/刀剑将领/],
  ]) {
    await noScript.goto(url(id));
    assert.match((await noScript.locator(sel).allTextContents()).join(''),pattern);
    await fits(noScript);
  }
  await noScript.close();
  const large=await open([375,844]);
  await large.addInitScript(()=>{
    for (const k of ['localStorage','sessionStorage']) Object.defineProperty(window,k,{get(){throw new DOMException('Disabled','SecurityError')}});
  });
  for(const id of ['home','cai-4','prototype-7','roster','quests','classes','learn','atlas','armory','aurora','anna','temples','merge','boons','salvation-6']) {
    await large.goto(url(id));
    await large.addStyleTag({content:'html{font-size:200%!important}'});
    await large.evaluate(()=>document.fonts.ready);
    await fits(large);
    if(id==='anna') {
      await large.locator('#fw-stock-discount').selectOption('20');
      await check(large.locator('#fw-stock-sum'),/96,000/);
    }
  }
  await large.close();
  const print=await open([800,1024]);
  await print.emulateMedia({media:'print'});
  for (const id of ['temples','prototype-7','merge','salvation-6']) {
    await print.goto(url(id));
    const pdf=await print.pdf({format:'A4'});
    assert(pdf.length>10000 && await print.locator('h1').isVisible());
  }
  console.log('晚期无脚本可查，禁用存储与双倍字号 15 页、四项打印通过');
});
