import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { browserTest, houses, fits } from './guide-browser.mjs';
import { buildCards, chapters } from '../scripts/guides/builds.mjs';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
import { load } from 'cheerio';

const book=importHouses();
const {panels}=housesSnapshot(book);
const current=JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
const rows=panels.characters.rows;
const expected={
  edelgard:2,bernadetta:3,dorothea:2,hubert:1,ferdinand:2,linhardt:1,caspar:2,petra:2,
  dimitri:2,dedue:2,felix:3,mercedes:2,ashe:2,annette:2,sylvain:2,ingrid:1,
  claude:1,lorenz:2,hilda:1,raphael:2,lysithea:3,ignatz:1,marianne:2,leonie:2,
  byleth:3,catherine:2,cyril:2,shamir:1,flayn:3,hanneman:2,manuela:1,alois:3,seteth:1,gilbert:2,
  jeritza:2,yuri:1,balthus:2,constance:2,hapi:3,anna:2,
};
assert.equal(current.sha256LF,book.sha256LF);
assert.deepEqual(Object.fromEntries(rows.map(r=>[r.id,r.builds.length])),expected);
// Use the personal tables as an independent coverage oracle.
const byClass = id => rows.flatMap(r => panels[r.id].builds.routes
  .filter(b=>b.id===id).map(b=>({person:panels[r.id], b})));
const grapplers=byClass('grappler'), mages=byClass('gremory');
assert.equal(grapplers.length,6);
assert.equal(mages.length,4);
for (const {person,b} of [...grapplers,...mages]) {
  const [arts,reason,faith]=person.learned.groups;
  const choices=b.id==='grappler' ? arts.skills.filter(s=>s.subject==='格斗') : [...reason.skills,...faith.skills];
  assert(choices.length>0 && choices.every(s=>s.name && s.level && s.subject),b.url);
  if (person.id==='felix') assert.deepEqual(choices.map(s=>s.name),['踏步连击','魔法强打']);
  if (person.id==='lysithea') assert.equal(choices.length,10);
}
const seen=new Set();
const dom=url=>load(readFileSync(join('dist',url,'index.html'),'utf8'));
const roster=dom(houses.guide+'characters/');
const report=[];
for (const person of rows) {
  const {id,url,name,pick}=person;
  const home=url.split('#')[0];
  const data=panels[id].builds;
  const card=dom(home);
  assert.deepEqual(data,current.panels[id].builds);
  assert.deepEqual(person.builds,buildCards(data));
  assert.equal(data.pick,pick);
  assert(card('.build-pick').text().includes(pick));
  const rosterCard=roster('[data-member='+id+']');
  assert(rosterCard.text().includes(pick));
  assert.equal(rosterCard.find('[data-route-card]').length,expected[id]);
  assert.equal(card('[data-build-card]').length,expected[id]);
  assert.equal(new Set(data.routes.map(b=>b.title)).size,expected[id]);
  for (const b of data.routes) {
    assert(!seen.has(b.url),b.url);
    seen.add(b.url);
    assert.equal(b.url,home+'builds/'+b.id+'/');
    assert.equal(rosterCard.find('a[href="'+b.url+'"]').length,1,b.url);
    assert.equal(card('[data-build-card][href="'+b.url+'"]').length,1);
    const line=rosterCard.find('a[href="'+b.url+'"]').text();
    for (const text of [b.title,b.signature,b.goal,b.condition]) assert(line.includes(text),b.url);
    const $=dom(b.url);
    assert.equal($('.build-tabs [aria-current=page]').attr('href'),b.url);
    assert.equal($('.build-tabs a').length,expected[id]+1);
    assert.equal($('.build-quick > a').length,5);
    const header=$('[data-build-text] header').text();
    for (const field of [b.condition,b.plan,b.signature,b.goal,b.cost]) assert(header.includes(field),b.url+' '+field);
    assert($('.build-reason').text().includes(b.reason),b.url);
    assert.deepEqual($('.build-quick a span').toArray().map(el=>$(el).text()),b.body.quick.map(row=>row.text),b.url);
    for (const topic of ['train','skills','arts','kit','example']) {
      const body=$('#'+b.id+'-'+topic+' > dl > div');
      const actual=body.toArray().map(el=>[$(el).find('dt').text(),$(el).find('dd').text()]);
      assert.deepEqual(actual,b.body[topic].map(row=>[row.label.replace(/^◇ /,''),row.text]),b.url+' '+topic);
    }
    assert.equal($('.build-map').attr('data-board'),b.map.join('/'));
    assert.deepEqual($('#sources a').toArray().map(el=>$(el).attr('href')),b.body.sources.map(s=>s.href),b.url);
    for (const a of $('main [href^="#"]').toArray()) {
      const key=$(a).attr('href').slice(1);
      if (key) assert.equal($('[id="'+key+'"]').length,1,b.url+'#'+key);
    }
    for (const key of Object.keys(chapters)) assert(b.body[key]?.length,b.url+' '+key);
    if (id==='leonie') {
      const rows=$('.exam-grid dl');
      assert.equal(rows.length,6);
      assert.deepEqual(rows.eq(0).find('dd').map((_,el)=>$(el).text()).get().slice(2),['力量 +2','60 点']);
      assert.deepEqual(rows.eq(1).find('dd').map((_,el)=>$(el).text()).get().slice(2),['命中 +20','100 点']);
    }
    assert.doesNotMatch($('main').text(),/\+260 经验|\+20100 经验/);
    const count=key=>b.body[key].filter(a=>!a.label.startsWith('◇')).length;
    if (b.projects) {
      const groups=$('[data-project]');
      assert.equal(groups.length,6,b.url);
      const section=k=>$('[data-project='+k+']');
      assert.equal(section('study').find('dt').length,12,b.url);
      assert.equal(section('stats').find('dt').length,10,b.url);
      const [arts,reason,faith]=panels[id].learned.groups;
      for (const [group,skills] of [['moves',arts.skills],['magic',[...reason.skills,...faith.skills]]]) {
        const labels=section(group).find('dt').toArray().map(el=>$(el).text());
        if (group==='magic') assert.equal(labels.length,skills.length,b.url);
        for(const s of skills) {
          assert(labels.includes(s.name+' · '+s.subject+' '+s.level),b.url+' '+s.label);
          if(s.caveat) assert(section(group).text().includes(s.caveat),b.url);
        }
      }
      for (const text of Object.values(b.projects)) assert($('.projects').text().includes(text),b.url+' '+text);
      assert.doesNotMatch($('.projects').text(),/射程与(?:耐久|次数)待核|undefined|NaN|\bnull\b/);
    }
    const all=JSON.stringify(b);
    assert(count('skills')<=5 && count('arts')<=3);
    assert(b.body.example.length>=2 && b.map.join('').includes('我'));
    assert(b.body.sources.some(s=>s.href.startsWith('https://')));
    assert(!/破盔 · 斧术 C\+|猛击 · 斧术 D","text":"相邻打一下，消耗 3|圣愈，基础 6/.test(all));
    if (person.paid || b.id==='dark-flier') assert.match(b.condition,/扩展票/);
    if (b.id==='sniper') assert.match(all,/猎箭齐发/);
    if (b.id==='grappler') assert.match(all,/猛烈铁拳/);
    if (/^(dragon|wyvern|falcon|dark-flier|barbarossa)/.test(b.id)) assert.match(all,/飞行团|飞行骑士团/);
    if (b.id==='dancer') assert.match(b.condition,/白鹭杯/);
    if (b.id==='bishop') assert.match(all,/次/);
    if (id==='ingrid'||id==='balthus'||id==='dedue'||id==='hilda') assert.match(all,/待实机|实机核对/);
    report.push([name,id,b.id,b.title,home,b.url,b.condition,b.line,b.goal,b.signature,count('skills'),count('arts'),
      Object.values(chapters).join('、'),b.body.sources.map(s=>s.href).join(' '),'无']);
  }
}
assert.equal(seen.size,77);
await browserTest(async open=>{
  const page=await open([320,850],{colorScheme:'dark',javaScriptEnabled:false});
  const index=await open([1080,900]);
  await index.goto(houses.hub);
  for (const person of rows) {
    const home=person.url.split('#')[0];
    await page.goto(home);
    await fits(page);
    const paths=await index.evaluate(async ({name,game})=>{
      const search=await import('/pagefind/pagefind.js');
      const {results}=await search.search(name,{filters:{game}});
      return (await Promise.all(results.map(r=>r.data()))).map(r=>r.url);
    },{name:person.id==='byleth'?'贝雷特':person.name,game:'fire-emblem-three-houses'});
    assert(paths.includes(home),home+' 未收录总览');
    for (const b of person.builds) {
      assert(paths.includes(b.url),b.url+' 未收录子页');
      await page.goto(b.url+'#'+b.id+'-example');
      await fits(page);
      assert(await page.locator(':target figure').isVisible(),b.url);
      await page.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
      await fits(page);
    }
    console.log(person.name,person.builds.length,'总览、子页、目录、战例锚点、窄屏及本作搜索通过');
  }
});
if (process.env.GUIDE_AUDIT_TSV) {
  const head=['姓名','人物标识','路线标识','路线标题','总览','子页','适用条件','原稿行号','科目目标','关键机制','特技数','战技数','必备小节','来源','差异'];
  writeFileSync(process.env.GUIDE_AUDIT_TSV,'\uFEFF'+[head,...report].map(row=>row.join('\t')).join('\n')+'\n');
}
console.log(rows.length,'人',seen.size,'篇，原稿、目录、快照、发布页与搜索无差异。');
