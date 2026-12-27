import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio';
import { browserTest, activate, fits, houses } from './guide-browser.mjs';
import { views } from './houses-planner-utils.mjs';

const { panels }=JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
const [gem,ring]=panels.routes.gear;
const sniper=houses.guide+'golden-deer/leonie/builds/sniper/';
const chapter='?from=academy&house=gd&chapter=7';
const readPage=url=>load(readFileSync('dist'+url+'index.html','utf8'));
for (const item of [gem,ring]) {
  const page=readPage(item.url);
  assert.equal(page('h1').text(),item.name);
  assert.equal(page('[data-used-by]').length,77);
  for (const u of item.uses) {
    const a=page('[data-owner="'+u.owner+'"][data-build="'+u.build+'"]');
    assert.equal(a.closest('[data-usage]').attr('data-usage'),u.usage);
    const dest=new URL(a.attr('href'),'http://localhost');
    assert.equal(dest.pathname,u.url);
    const body=readPage(u.url);
    assert.equal(body(dest.hash).length,1);
    for (const part of ['quick','kit']) {
      const href=item.url+'?owner='+u.owner+'&build='+u.build+'&part='+part;
      assert.equal(body('a[data-gear-link][href="'+href+'"]').length,u.usage==='mention'?0:1,href);
    }
  }
}
console.log('两件配件与 77 条练法按用途逐条双向核对通过');

await browserTest(async open=>{
  for (const size of views) {
    const page=await open(size);
    const L=s=>page.locator(s);
    const include=L('[data-edition] [name=include]');
    const active=L('[data-gear-page] [data-first]:visible');
    const checkCount=async (item,paid)=>{
      const expected=item.uses.filter(u=>!u.paid||paid);
      for (const usage of ['training','recommended','mention']) {
        const rows=expected.filter(u=>u.usage===usage);
        const group=L('[data-usage='+usage+']');
        if (!rows.length) {assert.equal(await group.count(),0);continue;}
        const people=new Set(rows.map(r=>r.owner));
        assert.equal(await group.locator('summary span').innerText(),people.size+' 人 · '+rows.length+' 条');
        assert.deepEqual(await group.locator('li:not([hidden]) a').evaluateAll(els=>els.map(a=>a.pathname)),rows.map(r=>r.url));
      }
    };
    for (const [item,checks] of [[gem,[[7,0],[8,8],[10,8],[11,11],[12,12]]],[ring,[[4,0],[5,5],[6,6]]]]) {
      for (const [n,first] of checks) {
        await page.goto(item.url+'?from=academy&house=gd&chapter='+n);
        assert.equal(await active.count(),1);
        assert.equal(await active.getAttribute('data-first'),String(first));
        assert.doesNotMatch(await active.innerText(),/你已|已获得|已拿到|已经完成|你错过/);
        await fits(page);
      }
      await checkCount(item,false);
      await include.check();
      await checkCount(item,true);
      await page.reload();
      await checkCount(item,true);
      await L('[name=at]').selectOption('');
      assert.equal(await active.count(),item.periods.length);
      await L('[name=at]').selectOption('5');
      const route=L('[data-usage=recommended] [data-used-by]').first();
      await activate(route);
      const returnLink=L('[data-item-return]:visible');
      await activate(returnLink);
      assert.equal(new URL(page.url()).pathname,item.url);
      assert.equal(await L('[name=at]').inputValue(),'5');
      assert(await include.isChecked());
      assert.equal(new URL(page.url()).hash,'#uses');
    }

    await page.goto(houses.hub);
    for (const item of [gem,ring]) {
      await activate(L('workshop-search .trigger'));
      await page.getByRole('dialog').getByRole('searchbox').fill(item.name);
      const firstHit=page.getByRole('dialog').locator('.page-result').first();
      await firstHit.waitFor();
      assert.equal(await firstHit.evaluate(a=>a.pathname),item.url);
      await page.keyboard.press('Escape');
    }
    const search=L('[data-quick] [type=search]');
    await L('[data-school-form] [name=house]').selectOption('gd');
    await L('[data-school-form] [name=chapter]').selectOption('11');
    await search.fill('知识宝珠');
    const first=L('.suggestions a:visible').first();
    assert.match(await first.innerText(),/保护全部纹章石/);
    await activate(first);
    assert.equal(new URL(page.url()).pathname,gem.url);
    assert.equal(await active.getAttribute('data-first'),'11');
    await activate(L('[data-results-back]'));
    assert.equal(await search.inputValue(),'知识宝珠');
    await L('[data-school-form] [name=chapter]').selectOption('5');
    await search.fill('命中戒指');
    assert.match(await first.innerText(),/要塞/);
    await activate(first);
    await activate(L('[data-back]'));
    assert(page.url().endsWith('?house=gd&chapter=5#academy'));

    for (const item of [gem,ring]) for (const part of ['quick','kit']) {
      await page.goto(sniper+chapter+'#sniper-'+part);
      await activate(L('#sniper-'+part+' [data-gear-link][href*="/'+item.id+'/"]'));
      await page.reload();
      const back=L('[data-gear-back]');
      assert.match(await back.innerText(),/雷欧妮/);
      await activate(back);
      assert(page.url().endsWith(sniper+chapter+'#sniper-'+(part==='quick'?'quick-gear':'kit')),page.url());
      await activate(L('[data-back]'));
      assert(page.url().endsWith('?house=gd&chapter=7#academy'));
    }
    await page.goto(gem.url+'?owner=leonie&build=unknown&part=kit');
    assert.equal(await L('[data-gear-back]:visible').count(),0);
    assert.equal(await L('[data-back]:visible').count(),0);
    await page.goto(gem.url+'?owner=flayn&build=dark-flier&part=kit');
    assert(await include.isChecked());
    await activate(L('[data-gear-back]'));
    assert(page.url().endsWith('/flayn/builds/dark-flier/#dark-flier-kit'));
    await page.goto(sniper+'?from=academy&house=gd&chapter=1&battle=gd-01&step=prepare');
    await activate(L('.build-quick [data-gear-link][href*="knowledge-gem"]'));
    await activate(L('[data-gear-back]'));
    await activate(L('[data-battle-return]'));
    assert(page.url().endsWith('/battles/gd-01/?house=gd&chapter=1#prepare'));
    await page.close();
    console.log(size[0],'8 个日期边界、按版本计数、双向锚点、原章与快查回程通过');
  }
  const plain=await open([320,800],{javaScriptEnabled:false,colorScheme:'dark'});
  for (const item of [gem,ring]) {
    await plain.goto(item.url);
    await plain.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
    assert.equal(await plain.locator('[data-first]:visible').count(),item.periods.length);
    assert.equal(await plain.locator('[data-used-by]').count(),77);
    await fits(plain);
  }
  await plain.close();
});
