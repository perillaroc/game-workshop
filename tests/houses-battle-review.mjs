import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio';
import { activate, browserTest, fits, houses } from './guide-browser.mjs';
import { capture,views } from './houses-planner-utils.mjs';
import { sampleBook } from './houses-journal-fixtures.mjs';
import { journalKey } from '../src/lib/houses-journal.mjs';

const read=f=>readFileSync(f,'utf8');
const info=JSON.parse(read('src/data/houses-battles/gd-01-sources.json'));
const chapter=JSON.parse(read('src/data/houses-battles/gd-01.json'));
const {panels}=JSON.parse(read('src/data/houses-guide.json'));
const route=houses.hub+'battles/gd-01/';
const url=route+'?house=gd&chapter=1';
const reference=new URL(url,'https://guide.example');
const $=load(read('dist'+route+'index.html'));
const svg=load(read('dist'+$('#field-map img').attr('src')),{xml:true});
const labels=svg('text').toArray().map(e=>svg(e).text());
assert.equal($('script[src^="http"]').length,0);
for (const area of info.areas) {
  const card=$('.map-list li').eq(info.areas.indexOf(area));
  assert(labels.includes(area.id) && labels.includes(area.location));
  assert.equal(card.find('b').text(),area.id);
  assert.equal(card.find('strong').text(),area.location);
  const target=card.find('a').attr('href');
  assert.equal(target,'#'+chapter.sections.find(s=>s.area===area.id).id);
  for (const id of area.enemies) assert(card.text().includes(panels.recruitment.profiles.find(p=>p.id===id).name));
}
for (const step of chapter.sections) {
  const article=$('#'+step.id);
  assert.equal(article.length,1);
  assert.equal(article.find('h2').text(),step.title);
  const links=article.find('[data-study-link]');
  assert.equal(links.length,3);
  for (const link of links) {
    const target=new URL($(link).attr('href'),reference);
    assert.equal(target.origin,reference.origin);
    assert.equal(target.searchParams.get('step'),step.id);
    assert.equal(target.searchParams.get('battle'),info.id);
    assert(!target.searchParams.has('route'));
    const guide=load(read('dist'+target.pathname+'index.html'));
    const destination=guide('[data-battle-return]');
    assert.equal(JSON.parse(destination.attr('data-battle-return'))[step.id],step.label);
    assert.equal(guide(target.hash).length,1);
  }
  assert.deepEqual(article.find('.field-foot details a').toArray().map(a=>$(a).attr('href')),step.refs.map(id=>info.references[id].url));
}
assert.equal($('#sources [data-watch]').length,2);
assert.equal($('#sources details[open]').length,0);
assert.equal($('#sources [data-watch] a').length,4);
assert.deepEqual($('#sources li a').toArray().map(a=>$(a).attr('href')),Object.values(info.references).map(r=>r.url));
assert.equal($('.field-next a').last().attr('href'),houses.guide+'summary/teams/?house=gd&chapter=2#academy');
console.log('金鹿专图 A～E、10 名敌人、7 个书签、21 条资料往返及 8 处来源与成品逐项一致');

await browserTest(async open=>{
  for (const size of views) {
    const page=await open(size);
    const L=s=>page.locator(s);
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async()=>{throw Error('clipboard disabled');}
    }}));
    await page.goto(houses.hub);
    const raw=JSON.stringify(sampleBook());
    await page.evaluate(([key,data])=>localStorage.setItem(key,data),[journalKey,raw]);
    await page.goto(houses.guide+'summary/teams/?house=gd&chapter=1#academy');
    await L('[data-walkthrough]').waitFor();
    await capture(page,'金鹿行动页','[data-academy]');
    await activate(L('[data-walkthrough]'));
    await capture(page,'金鹿首战','.field-battle');
    await activate(L('.battle-index a[href="#map"]'));
    await capture(page,'地图与文字说明','#map');
    await activate(L('.map-list a[href="#reinforcements"]'));
    const section='#reinforcements';
    await capture(page,'东北接敌判断',section);
    await activate(L(section+' [data-copy-step]'));
    const manual=L(section+' input[readonly]');
    assert((await manual.inputValue()).endsWith(url+section));
    await activate(L(section+' [data-study-link=team]'));
    await L('#team [data-counts] h3').waitFor();
    await capture(page,'五人上限与回程','#team');
    await activate(L('[data-battle-return]:visible'));
    assert(page.url().endsWith(url+section));
    await activate(L('.battle-edition a[href="#sources"]'));
    const watch=L('[data-watch]');
    for (const [i,topic] of chapter.watch.entries()) {
      const entry=watch.nth(i);
      await activate(entry.locator('summary'));
      const contents=await entry.innerText();
      assert(contents.includes(topic.detail) && contents.includes(topic.check));
      assert.deepEqual(await entry.locator('a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),topic.refs.map(k=>info.references[k].url));
      await capture(page,i===0?'东北联动依据':'教师行动依据','[data-watch][open] summary');
      const top=await entry.locator('summary').boundingBox();
      const rail=await L('.battle-index').boundingBox();
      assert(top.y>=rail.y+rail.height-1,'核对条目不能被目录遮挡');
      await activate(entry.locator('summary'));
    }
    await activate(L('.battle-index a[href="#after"]'));
    await activate(L('.field-next a').last());
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),journalKey),raw);
    await fits(page);
    await page.close();
  }
});
console.log('两种视口验证地图裁切、联动与教师分歧、复制失败回退、编队回程与跨章不改写周目通过');
