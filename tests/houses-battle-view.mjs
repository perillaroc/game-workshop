import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { activate, browserTest, fits, houses } from './guide-browser.mjs';
const journalKey='workshop.houses.journal';

const route=houses.hub+'battles/gd-01/';
const url=route+'?house=gd&chapter=1';
const academy=houses.guide+'summary/teams/';
const {sections}=JSON.parse(readFileSync('src/data/houses-battles/gd-01.json'));
const shots=process.env.GUIDE_SCREENSHOTS;
async function shot(page,name) {
  await page.evaluate(()=>document.fonts.ready);
  await fits(page);
  const clipped=await page.locator('.field-battle :is(h1,h2,h3,nav,section,a,button,summary,p,li)').evaluateAll(list=>
    list.filter(el=>el.clientHeight && el.clientWidth>5 && el.scrollWidth>el.clientWidth+3).map(e=>e.textContent.slice(0,24)));
  assert.deepEqual(clipped,[],name);
  if (!shots) return;
  mkdirSync(shots,{recursive:true});
  await page.screenshot({path:path.join(shots,name+'-'+page.viewportSize().width+'.png')});
}
async function position(page,id) {
  assert.equal(new URL(page.url()).hash,'#'+id);
  await page.waitForFunction(id=>{
    const head=document.querySelector('#'+id+' h2')?.getBoundingClientRect();
    const nav=document.querySelector('.battle-index').getBoundingClientRect();
    return head && head.top>=(nav.top<=1?nav.bottom:0)-2 && head.bottom<innerHeight;
  },id);
}
await browserTest(async open=>{
  for (const [width,height,theme,font] of [[375,812,'light',100],[1440,900,'light',100],[320,740,'dark',125],[1440,900,'dark',125]]) {
    const page=await open([width,height],{colorScheme:theme});
    const L=s=>page.locator(s);
    await page.addInitScript(percent=>{
      document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('font-size',percent+'%','important'));
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async href=>{window.copied=href;}}});
    },font);
    const label=font===100?'':'大字深色';
    await page.goto(houses.hub);
    await activate(L('[data-start=gd]'));
    await activate(L('[data-starter=gd] .battle'));
    assert(page.url().endsWith(url),page.url());
    assert.equal(await L('html').getAttribute('data-theme'),theme);
    assert.equal(await L('[data-action]').count(),7);
    const alert=await L('.battle-alert').boundingBox();
    assert(alert.y>=0 && alert.y+alert.height<=height,JSON.stringify(alert));
    assert.doesNotMatch(await L('.field-battle').innerText(),/翠风|银雪|红花|苍月|其他学级的参战者/);
    await shot(page,label+'首战入口');
    await activate(L('.battle-index a[href="#map"]'));
    const img=L('#field-map img');
    assert(await img.evaluate(el=>el.complete && el.naturalWidth>0));
    await shot(page,label+'方位图');
    await activate(L('[data-map-zoom]'));
    assert(await L('#field-map').evaluate(el=>el.scrollWidth>el.clientWidth));
    await fits(page);
    await activate(L('[data-map-zoom]'));
    for (const {id,title} of sections) {
      await activate(L('.battle-index a[href="#'+id+'"]'));
      await position(page,id);
      assert.equal(await L('#'+id+' h2').innerText(),title);
      if (id==='reinforcements') await shot(page,label+'增援判断');
    }
    await activate(L('#after details summary'));
    assert(await L('#after details a').first().isVisible());
    await activate(L('#sources details:not([data-watch]) summary'));
    assert.match(await L('#sources').innerText(),/休闲模式/);
    await activate(L('#sources details:not([data-watch]) summary'));
    await activate(L('#grove [data-copy-step]'));
    const saved=await page.evaluate(()=>window.copied);
    assert(saved.endsWith(url+'#grove'),saved);
    await page.goto(saved);
    await page.reload();
    await position(page,'grove');
    if (font===100) {
      for (const {id,label} of sections) {
        for (const kind of ['person','skill','team']) {
          await activate(L('.battle-index a[href="#'+id+'"]'));
          await activate(L('#'+id+' [data-study-link='+kind+']'));
          const u=new URL(page.url());
          assert.equal(u.searchParams.get('house'),'gd');
          assert.equal(u.searchParams.get('chapter'),'1');
          assert(!u.searchParams.has('route'));
          const back=L('[data-battle-return]:visible');
          await back.waitFor();
          assert((await back.innerText()).includes(label));
          assert((await back.getAttribute('href')).endsWith(url+'#'+id));
          if (kind==='skill') assert.equal(await L('[data-lookup] [name=skill]').inputValue(),'圣疗');
          if (kind==='team') {
            assert.match(await L('#team').innerText(),/金鹿首战可出击 5 人/);
            assert.equal(await L('[data-team-add], [data-team-list]').count(),0);
          }
          await activate(back);
          await position(page,id);
        }
      }
      await page.goto(url);
      await activate(L('#opening [data-study-link=skill]'));
      await page.goBack();
      await position(page,'opening');
      await page.goto(academy+'?house=gd&chapter=1&dlc=1#academy');
      await activate(L('[data-walkthrough]'));
      assert(await L('[data-expansion]').isVisible());
      await activate(L('#prepare [data-study-link=team]'));
      await activate(L('[data-battle-return]:visible'));
      assert(page.url().endsWith(url+'&dlc=1#prepare'));
      await activate(L('.field-next a').last());
      assert(page.url().endsWith('house=gd&chapter=2&dlc=1#academy'));
      assert(!await L('[data-walkthrough]').isVisible());
      await page.goto(academy+'?house=be&chapter=1#academy');
      assert(!await L('[data-walkthrough]').isVisible());
      await page.goto(houses.guide+'characters/?house=gd&chapter=1&battle=gd-01&step=constructor#team');
      assert(!await L('[data-battle-return]').isVisible());
    }
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),journalKey),null);
    await page.close();
    console.log(width,theme,font,'目录、方位、章节与回程通过');
  }
  for (const [enabled,images] of [[false,true],[false,false],[true,false]]) {
    const page=await open([375,812],{javaScriptEnabled:enabled});
    if (!images) await page.route('**/images/houses/gd-01.svg',r=>r.abort());
    await page.goto(houses.hub);
    await activate(page.locator('.indexes a[href*="/battles/gd-01/"]'));
    assert.equal(await page.locator('#field-map img').evaluate(el=>el.naturalWidth>0),images);
    assert.equal(await page.locator('[data-action]').count(),7);
    const text=await page.locator('.field-battle').innerText();
    for (const step of sections) {
      for (const part of [step.title,step.goal,step.stop,step.fallback,...step.blocks.map(b=>b.body)]) {
        assert(text.includes(part),step.id+' '+part);
      }
    }
    assert.equal(await page.locator('#sources li a').count(),8);
    await activate(page.locator('.battle-index a[href="#collect"]'));
    await position(page,'collect');
    await activate(page.locator('#collect details summary'));
    assert(await page.locator('#collect details a').first().isVisible());
    await shot(page,images?'无脚本阅读':enabled?'无图阅读':'无脚本无图阅读');
    await page.close();
  }
  const search=await open([1440,900]);
  await search.goto(houses.hub);
  await activate(search.locator('workshop-search .trigger'));
  await search.getByRole('dialog').getByRole('searchbox').fill('鹫与狮子与鹿之争');
  const item=search.locator('.results li').filter({has:search.locator('.page-result[href="'+route+'"]')});
  await item.first().waitFor();
  assert.equal(await item.count(),1);
  assert(await item.locator('details > summary').first().isVisible());
  assert.doesNotMatch(await item.innerText(),/休闲模式|其他学级的参战者|翠风|银雪|红花|苍月/);
  assert(!await item.locator('p').first().isVisible());
  await shot(search,'首战搜索');
  await activate(item.locator('.page-result'));
  assert(search.url().endsWith(route));
  assert.equal(await search.locator('link[rel=canonical]').evaluate(el=>new URL(el.href).pathname),route);
  const body=await search.evaluate(async ([id,path])=>{
    const index=await import('/pagefind/pagefind.js');
    const found=await index.search('鹫与狮子与鹿之争',{filters:{game:id}});
    const results=await Promise.all(found.results.map(r=>r.data()));
    return results.find(x=>x.url===path)?.content;
  },[houses.id,route]);
  assert(body && body.includes('金鹿'));
  assert.doesNotMatch(body,/其他学级的参战者|其他模式、难度与学级差异|休闲模式|GameWith/);
  await search.close();
});
console.log('7 段目录和 42 次手册往返、扩展票、实际部署、书签、图片失败与无脚本阅读通过');
