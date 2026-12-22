import assert from 'node:assert/strict';
import { readBuilds, attachBuilds, buildCards, chapters } from '../scripts/guides/builds.mjs';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';

const read = s => readBuilds(s.split('\n'),{petra:'/games/p/guide/petra/#petra'},(line,why)=>{
  throw Error('原稿:'+line+' '+why);
});
const fixture = n => {
  const keys=['strike','guard','wing'].slice(0,n);
  const title = key => '飞龙将领 · '+key;
  return [
    '<a id="petra"></a>','### 佩托拉','<!-- builds:petra -->','**简介** 机动','**首选** 突袭',
    ...keys.map(k=>'- ['+title(k)+'](#build-petra-'+k+')'),
    ...keys.flatMap(k=>[
      '<a id="build-petra-'+k+'"></a>','#### '+title(k),
      '**适用** '+(k==='wing'?'扩展票':'本篇'),'**打法** 越障','**关键** 斧','**培养** 飞行','**取舍** 避弓',
      '**选择理由** 机动','**站位图** 空我敌/友空空',
      ...Object.entries(chapters).flatMap(([part,name])=>['##### '+name,...(part==='sources'?
        ['- [资料](#petra)']:Array(part==='quick'?5:1).fill('- **要点** 示范'))]),
    ]),'<!-- /builds -->','保留正文',
  ].join('\n');
};
for (const count of [1,2,3]) {
  const raw=fixture(count);
  const model=read(raw);
  const {petra}=model.builds;
  attachBuilds(model,[{id:'petra',url:'/games/p/guide/petra/#petra'}]);
  const cards=buildCards(petra);
  assert.equal(cards.length,count);
  assert.equal(new Set(cards.map(c=>c.url)).size,count);
  assert.equal(cards[0].url,'/games/p/guide/petra/builds/strike/');
  assert.equal(model.lines.at(-1),'保留正文');
  assert.equal(model.lines.length,raw.split('\n').length);
  assert(!model.lines.join('').includes('示范'));
  if (count===3) assert.equal(cards[2].condition,'扩展票');
}
const raw=fixture(2);
for (const bad of [
  raw.replaceAll('guard','strike'),raw.replace('(#petra)','(#unknown)'),
  raw.replace('##### 特技怎么选',''), raw.replace('**适用** 本篇','**适用** '),
  raw.replace('空我敌/友空空','空我敌/友'),raw.replace('<!-- /builds -->',''),
  raw.replace('builds:petra','builds:ashe'),raw.replace(/<a id="build-petra-guard"[\s\S]*<!-- \/builds -->/,'<!-- /builds -->'),
]) assert.throws(()=>read(bad),/原稿:\d+/);
const {panels}=housesSnapshot(importHouses());
const trial = {leonie:2,shamir:1,marianne:2,felix:3,bernadetta:3,byleth:3};
if (panels.byleth.builds) {
  for (const [key,count] of Object.entries(trial)) {
    const {routes}=panels[key].builds;
    assert.equal(routes.length,count);
    assert.equal(new Set(routes.map(x=>x.id)).size,count);
    for (const route of routes) {
      assert.equal(route.body.quick.length,5);
      assert(route.body.sources.some(s=>s.href.startsWith('https://')));
      assert(route.body.example.length>=2);
    }
  }
  assert.deepEqual(panels.byleth.builds.routes.map(r=>r.condition.split(' · ').at(-1)),['两位主角通用','仅贝雷丝','仅贝雷特']);
  assert(panels.shamir.builds.routes[0].body.arts.some(a=>a.label.startsWith('◇')&&a.label.includes('猎箭齐发')));
}
let size=0;
for (const row of panels.characters.rows) {
  const builds=panels[row.id].builds;
  assert.deepEqual(row.builds,buildCards(builds));
  assert(builds?.routes.length,row.id);
  for (const r of builds.routes) {
    assert.equal(r.url,row.url.split('#')[0]+'builds/'+r.id+'/');
    size++;
  }
}
console.log('已核对 40 人，正式路线',size,'条。单条、并列、同职业和 8 种异常原稿通过。');

// Check the fallback and its activation condition independently.
for (const [actor,id,without,withSkill] of [
  ['petra','dragon-strike','弓手削血','鬼神一击'],
  ['petra','dragon-lure','队友掩护','飞行 B 学会并装备'],
  ['dimitri','battalion-counter','旋风枪','两项都学会并装备'],
  ['ingrid','falcon','轻枪','装备飞燕一击'],
  ['byleth','falcon','残血目标','装备飞燕一击'],
  ['alois','warrior','幸运 +8','力量 4 点'],
  ['jeritza','death-counter','投枪','装备应击'],
]) {
  const r=panels[actor].builds.routes.find(r=>r.id===id);
  const recommendation=r.body.skills.find(s=>s.label==='◇ 优先装备').text;
  assert(recommendation.includes(without) && recommendation.includes(withSkill), actor+' '+id);
}
assert(!JSON.stringify(panels.petra.builds.routes[1].body.train).includes('精通取鬼神一击'));
assert.match(JSON.stringify(panels.ignatz.builds.routes[0].body.skills),/个人命中/);

function distance(rows,from,to) {
  const cell = name => [rows.find(row=>row.includes(name)).indexOf(name), rows.findIndex(row=>row.includes(name))];
  const [x,y]=cell(from), [a,b]=cell(to);
  return Math.abs(x-a)+Math.abs(y-b);
}
const diagram=(who,id)=>panels[who].builds.routes.find(b=>b.id===id).map;
const pair=diagram('mercedes','gremory');
assert.equal(distance(pair,'我','敌'),2);
assert.equal(pair.join('').split('友').length-1,2);
assert.equal(distance(['空空友空','我空空敌'],'我','敌'),3);
const rider=diagram('hanneman','dark-knight');
assert.equal(distance(rider,'起','我'),5);
assert.equal(distance(rider,'我','敌'),3);
assert.equal(distance(rider,'我','退'),2);
assert.match(rider.join('/'),/退友我/);
assert.equal(distance(['起空空空空我空空敌','空空空退空空空空空'],'我','退'),3);

const catalogue=panels.characters.rows;
assert.deepEqual([1,2,3].map(n=>catalogue.filter(p=>p.builds.length===n).length),[10,23,7]);
for(const r of catalogue) {
  assert(r.pick.length>10);
  assert.equal(new Set(r.builds.map(b=>b.title)).size,r.builds.length);
  assert.equal(new Set(r.builds.map(b=>b.signature)).size,r.builds.length);
}

import { labels, projectsFor } from '../scripts/guides/projects.mjs';
const fields=Object.fromEntries(labels.map(k=>[k,'无']));
Object.assign(fields,{主修:'格斗 A',副修:'指挥 D',职业路径:'战士 → 综合格斗家',无需投入:'剑、枪、斧、弓、理学、信仰、重装、马术、飞行'});
const sample='##### 培养项目\n'+Object.entries(fields).map(([k,v])=>'- **'+k+'**　'+v).join('\n');
const sampleText=fixture(1).replace('##### 职业与科目',sample+'\n##### 职业与科目');
assert.deepEqual(read(sampleText).builds.petra.routes[0].projects,fields);
assert.throws(()=>read(sampleText.replace('指挥 D','格斗 C')),/科目重复/);
assert.throws(()=>read(sampleText.replace('剑、枪、斧','剑、枪')),/无需投入/);
assert.throws(()=>read(sampleText.replace('主修','替代')),/未知/);
const render=(actor,projects)=>Object.fromEntries(projectsFor(panels[actor],{projects}).map(g=>[g.key,g]));
const fists=render('felix',fields);
assert.equal(fists.study.rows.length,12);
for (const name of ['踏步连击','魔法强打']) {
  const action=fists.moves.rows.find(r=>r.label.startsWith(name));
  assert.match(action.text,/目标内 · 格斗 · 1 格 · 耗/);
}
assert.match(fists.classes.rows[1].text,/专用 猛烈铁拳/);
assert(fists.magic.rows.every(s=>s.text.includes('不能施放')));
const mage=render('lysithea',{...fields,主修:'理学 A、信仰 A',职业路径:'格莫瑞',无需投入:'剑、枪、斧、弓、格斗、重装、马术、飞行'});
assert.equal(mage.magic.rows.length,10);
assert(mage.magic.rows.every(s=>s.text.includes('目标内')));
assert.match(mage.magic.rows.find(s=>s.label.startsWith('传送')).text,/本职 2 次/);

function checkKit(b) {
  for(const a of b.body.arts.filter(s=>!s.label.startsWith('◇'))) {
    const match=a.label.match(/(剑|枪|斧|箭|弓|格斗)术? [ABCDE]/);
    if(!match || a.label.startsWith('冥想')) continue;
    const weapon=({箭:'弓',格斗:'手甲'})[match[1]]||match[1];
    assert(b.body.quick[3].text.includes(weapon),b.url+' 缺少'+weapon);
  }
}
const missing=structuredClone(panels.caspar.builds.routes[1]);
missing.body.quick[3].text='铁手甲';
assert.throws(()=>checkKit(missing),/缺少斧/);
for (const r of catalogue) {
  for (const b of panels[r.id].builds.routes) if (b.projects) checkKit(b);
}
