import assert from 'node:assert/strict';
import {browserTest} from './guide-browser.mjs';
import {hub,locationOf,pages} from '../scripts/azuma/catalog.mjs';

const widths=[[320,760],[390,844],[768,970],[1024,768],[1366,880]];
const cases=['hub','0.3','1.13','5.01','T01','6.3','8.5.2','附录D.10','附录D.14','2.7','2.9','4.3','附录A.1','C1'];
const extra={'附录D.14':'?batch=feast#az-tool','8.5.2':'?pt=pt-mt-f5#az-tool','T01':'?step=1#az-tool','附录D.10':'#dish-164'};
const violations=[];
async function layout(p,k,width,scale,js=true) {
  const result=await p.evaluate(async ({scale,js})=>{
    if(scale!==100)document.documentElement.style.fontSize=scale+'%';
    if(js)await document.fonts.ready;
    const viewport=document.documentElement;
    const excess=viewport.scrollWidth-innerWidth;
    const leaks=excess>0?Array.from(document.querySelectorAll('body *')).filter(el=>
      el.getBoundingClientRect().right>innerWidth+1&&!el.closest('.scroll-x,.az-chart,.sidebar-pane,.az-list,dialog'))
      .map(e=>e.tagName+'.'+e.className).slice(-6):[];
    return {excess,leaks,theme:viewport.dataset.theme};
  },{scale,js});
  if(result.excess>0)violations.push({k,width,scale,js,...result});
  return result;
}
function check() {
  assert.equal(violations.length,0,JSON.stringify(violations.slice(0,14)));
}
await browserTest(async open=>{
  for(const [w,h] of widths)for(const colorScheme of ['light','dark']) {
    const p=await open([w,h],{colorScheme});
    p.setDefaultTimeout(12000);
    const requests=[];
    p.on('request',r=>requests.push(new URL(r.url()).pathname));
    for(const k of cases) {
      const url=k==='hub'?hub:locationOf.get(k).href;
      await p.goto(url+(extra[k]||''));
      await p.waitForSelector('[data-journal]:not([hidden])');
      if(k!=='hub')await p.waitForSelector('.az-article[data-reader-ready]',{state:'attached'});
      if(await p.locator('[data-az-tool]').count())await p.waitForSelector('[data-az-tool][data-ready]');
      if(k==='hub') {
        assert.equal(await p.locator('#story-order .az-stops a:visible').count(),6);
        assert(!requests.some(url=>/\/(checks|bookmarks|targets|food|village|map|skills|party)\.json$|\/choices\/|\/figures\//.test(url)));
      }
      if(k==='C1'){
        assert(!await p.locator('#az-choice-gate').evaluate(el=>el.open));
        await p.locator('#az-choice-gate summary').press('Enter');
      }
      assert.equal((await layout(p,k,w,100)).theme,colorScheme);
      await layout(p,k,w,125);
      if(k==='2.9') {
        const cells=p.locator('[data-lot]');
        assert.deepEqual(await cells.evaluateAll(all=>['宅','药','摊','·'].map(c=>all.filter(e=>e.dataset.lot===c).length)),[18,16,4,58]);
        assert(await cells.evaluateAll(all=>all.every((e,i)=>Math.abs(e.getBoundingClientRect().left-all[i%12].getBoundingClientRect().left)<1)));
      }
      if(k==='T01') {
        const advance=p.locator('.az-panel').getByText('换一次',{exact:true});
        if(w<=768)await advance.tap();
        else {
          await advance.focus();await p.keyboard.press('Tab');
          assert(await p.evaluate(()=>document.activeElement.matches(':focus-visible')&&getComputedStyle(document.activeElement).outlineStyle!=='none'));
          await advance.press('Enter');
        }
        assert.equal(await p.locator('.az-panel').getAttribute('data-step'),'2');
      }
      if(k==='5.01') {
        await p.locator('figure figcaption button').first().press('Enter');
        await p.waitForSelector('.az-zoom[open] img');
        await p.locator('.az-zoom [data-scale=in]').click();
        await p.keyboard.press('Escape');
        assert(!await p.locator('.az-zoom').isVisible());
        await p.locator('[data-log-open]').click();
        const ledger=p.locator('.az-ledger dialog[open]');
        await ledger.getByRole('button',{name:'导入与备份'}).click();
        assert(await ledger.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'手账横向溢出 '+w);
        await p.keyboard.press('Escape');
      }
      if(k==='附录A.1'&&w===320)assert(await p.locator('.az-cards td[data-column]').count()>0,'四列技能格转成卡片');
      if(k==='附录D.10'&&w===320){
        const scrolled=await p.locator('.az-compare .scroll-x').evaluateAll(nodes=>nodes.some(el=>{
          el.scrollLeft=80;return el.scrollLeft>0 && window.scrollX===0;
        }));
        assert(scrolled,'长表只在表格内滚动');
      }
    }
    await p.close();
    console.log(w,colorScheme,'完成 '+cases.length+' 个入口的常规与 125% 字号、图表与交互检查。');
  }
  check();
  if(!process.argv.includes('--all'))return;
  for(const javaScriptEnabled of [true,false]) {
    const p=await open([320,740],{javaScriptEnabled});
    p.setDefaultTimeout(15000);
    let scanned=0;
    for(const r of pages) {
      await p.goto(r.href);
      if(javaScriptEnabled) {
        await p.waitForSelector('.az-article[data-reader-ready]');
        if(await p.locator('[data-az-tool]').count())await p.waitForSelector('[data-az-tool][data-ready]');
      }
      await layout(p,r.key,320,100,javaScriptEnabled);
      if(++scanned%100===0)console.log('320 像素已查',scanned,'/',pages.length,'篇，脚本',javaScriptEnabled);
    }
    await p.close();
    console.log('320 像素全书宽度扫描',pages.length,'篇，脚本',javaScriptEnabled);
  }
  check();
});
