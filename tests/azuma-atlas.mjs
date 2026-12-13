import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {browserTest,fits} from './guide-browser.mjs';
import {atlasEntries,matchPoints} from '../src/lib/azuma/atlas-rules.mjs';
import {locationOf} from '../scripts/azuma/catalog.mjs';

const book=JSON.parse(read('public/guides/azuma/data/map.json'));
const rows=atlasEntries(book);
const checks=new Set(JSON.parse(read('public/guides/azuma/data/checks.json')).items.map(r=>r[0]));
const charts=new Set(rows.map(p=>p.fig).filter(Boolean));
const find=fields=>matchPoints(rows,fields,k=>k==='pt-mt-f5');
assert.equal(rows.length,599);
assert.equal(charts.size,32);
assert.equal(new Set(rows.map(p=>p.id)).size,599);
assert.equal(find({status:'text'}).length,173);
assert.equal(find({status:'drawn'}).length,426);
assert.equal(find({area:'雪狼岳'}).length,11);
assert.equal(find({area:'雪狼岳',status:'missing'}).length,10);
assert.equal(find({area:'雪狼岳',status:'text'}).length,3);
assert.equal(find({ability:'+'}).length,19);
assert.equal(new Set(Object.values(book.abilities).flat()).size,162);
assert.deepEqual(['鼓','剑','扇','伞','鬼面','锡杖'].map(ability=>find({ability}).length),[7,20,31,82,18,25]);
assert.equal(find({ability:'扇',word:'岳蛙０５ 风车'})[0].id,'pt-mt-f5');
for(const r of rows){
  assert(checks.has(r.id),r.id);
  assert.equal(r.xy.length,r.fig?2:0);
  assert.equal(book.paths[r.chapter],locationOf.get(r.chapter).file+'/');
}
for(const fig of charts) {
  const svg=read('public/guides/azuma/figures/'+fig+'.svg','utf8');
  const [W,H]=/viewBox="0 0 (\d+) (\d+)"/.exec(svg).slice(1).map(Number);
  const labels=Array.from(svg.matchAll(/<rect x="([^"]+)" y="([^"]+)" width="(50|54)" height="(26|28)"/g),r=>r.slice(1).map(Number));
  for(const p of rows.filter(r=>r.fig===fig)) {
    const [x,y]=p.xy;
    // The sky panels center on their printed text, one source pixel below the rectangle center.
    const i=labels.findIndex(([a,b,w,h])=>Math.hypot(a+w/2-x*W/100,b+h/2-y*H/100)<1.1);
    assert(i>=0,p.code+' '+fig);
    labels.splice(i,1);
  }
}
await browserTest(async open=>{
  const page=await open([1366,875]);
  const go=async(k,suffix='')=>{
    await page.goto(locationOf.get(k).href+suffix);
    await page.waitForSelector('[data-az-tool=atlas][data-ready]');
    await fits(page);
  };
  const tool=page.locator('[data-az-tool=atlas]');
  const pins=tool.locator('button[data-pin]');
  const select=key=>tool.locator('[name="'+key+'"]');
  const point=key=>tool.locator('[data-place="'+key+'"]');
  const desc=tool.locator('.az-directions');
  const active=async tag=>{
    await page.waitForFunction(id=>{
      const pin=document.querySelector('[data-pin="'+id+'"]');
      const img=document.querySelector('.az-sheet img');
      if(!pin || !img?.naturalWidth || pin.getAttribute('aria-pressed')!=='true')return false;
      const box=pin.getBoundingClientRect(),frame=img.getBoundingClientRect();
      const x=(box.left+box.width/2-frame.left)/frame.width*100;
      const y=(box.top+box.height/2-frame.top)/frame.height*100;
      return Math.abs(x-parseFloat(pin.style.left))<.08 && Math.abs(y-parseFloat(pin.style.top))<.08;
    },tag);
  };
  await go('8.5.2');
  assert.equal(await pins.count(),8);
  assert.equal(await point('pt-mt-y1').count(),1);
  await point('pt-mt-f5').click();
  await active('pt-mt-f5');
  assert(await tool.locator('.az-chart').evaluate(el=>el.scrollHeight<=el.clientHeight+1),
    '默认桌面视口应完整显示雪狼岳图例');
  assert.match(await desc.textContent(),/风车/);
  await tool.getByLabel('放大点位图').click();
  await active('pt-mt-f5');
  await page.setViewportSize({width:390,height:844});
  await active('pt-mt-f5');await fits(page);
  await tool.locator('[data-pin=pt-mt-f3]').click();
  assert.match(await desc.textContent(),/岳蛙03/);
  await point('pt-mt-f5').click();
  await desc.locator('input').check();
  assert(await page.locator('.az-article [data-check=pt-mt-f5]').isChecked());
  await select('status').selectOption('missing');
  assert.equal(await tool.locator('[data-place]').count(),10);
  assert.equal(await point('pt-mt-f5').count(),0);
  await select('status').selectOption('text');
  await point('pt-mt-y1').click();
  assert.match(await desc.textContent(),/山内东壁/);
  assert(!await tool.locator('.az-chart').isVisible());
  await page.locator('.az-article td:has(#pt-mt-f5) .az-see').click();
  await active('pt-mt-f5');
  await desc.locator('a[href$="#dish-164"]').click();
  await page.waitForSelector('#dish-164',{state:'attached'});
  await page.locator('tr:has(#dish-164) a[href$="#pt-mt-f5"]').click();
  await active('pt-mt-f5');
  await go('8.14');
  assert.equal(await tool.locator('[data-place]').count(),599);
  await select('ability').selectOption('伞');
  assert.equal(await tool.locator('[data-place]').count(),82);
  await tool.locator('input[type=search]').fill('鲑鱼饭团 岳蛙05');
  assert.equal(await tool.locator('[data-place]').count(),1);
  await active('pt-mt-f5');
  await go('8.6.1','?pt=pt-sk-c1#az-tool');
  await active('pt-sk-c1');
  for(const key of new Set(rows.map(r=>r.chapter))) {
    const raw=read('dist'+locationOf.get(key).href+'index.html','utf8');
    assert(raw.includes('data-az-tool="atlas"'),key);
  }
  await page.close();
});
console.log('599 项、32 图 426 个标签与 173 条文字地标、回访、缩放与地图清单互查通过。');
