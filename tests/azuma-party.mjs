import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { choices, formations, lineup, nextMilestone } from '../src/lib/azuma/party-rules.mjs';
import { locationOf } from '../scripts/azuma/catalog.mjs';
import { browserTest, fits } from './guide-browser.mjs';

const data=JSON.parse(read('public/guides/azuma/data/party.json'));
const list=Object.entries(data.roles);
assert.equal(list.length,33);
assert.equal(list.flatMap(([,r])=>r.growth).length,653);
assert.equal(list.filter(([,r])=>r.switch).length,8);
assert.equal(Object.keys(data.teams).length,20);
const names=rows=>rows.map(r=>r.name);
const variants=k=>formations(data,k);
for(const [key,t] of Object.entries(data.teams)) {
  const all=variants(key);
  assert.equal(t.swaps.length,7);
  assert.equal(new Set(all.map(v=>v.id)).size,all.length);
  for(const v of all) {
    assert.equal(new Set(v.members.map(s=>s[0])).size,v.members.length);
    for(const [name] of v.members)assert(name==='水牛哞哞' || data.roles[name]);
    for(let i=0;i<=6;i++){
      const s=lineup(all,v.id,i);
      if(v.id==='base'){
        assert.equal(names(s.front).join('、'),t.swaps[i][2],key+' '+i);
        if(i)assert.equal(s.change.replace(/\s/g,''),t.swaps[i][1].replace(/\s/g,''),key+' '+i);
      }
      if(v.members.length<6) assert(!s.full && !s.step && !s.bench.length);
      else assert.equal(new Set(names([...s.front,...s.bench])).size,6);
    }
  }
}
for(const [name,r] of list) {
  assert.equal(locationOf.get(r.key).href,r.href);
  assert.equal(locationOf.get(r.visit).href,r.visitHref);
  for(const col of ['goal','purpose','gear','then','first','when','role']) assert(r[col],name+' '+col);
  assert(choices(data,{member:name}).length,name);
  for(const kind of ['等级','牵绊']) {
    const rows=r.growth.filter(row=>row[0]===kind);
    for(const [,value] of rows){
      const next=nextMilestone(r.growth,kind,value);
      const level=Math.min(...rows.filter(entry=>entry[1]>value).map(entry=>entry[1]));
      assert.deepEqual(next.next,rows.filter(entry=>entry[1]===level));
    }
  }
  if(r.switch){
    const [team,pos,old]=r.switch;
    const members=lineup(variants(team),'sub-'+r.key.replace('.','-'),0).plan.members;
    assert.equal(members[pos-1][0],name);
    assert(!members.some(row=>row[0]===old));
  }
}
assert.deepEqual(choices(data,{member:'水牛哞哞'}),['T17']);
assert.deepEqual(choices(data,{element:'火'}),['T13']);
assert.deepEqual(choices(data,{stage:'春村开荒',style:'单手剑'}),['T01']);
assert.deepEqual(choices(data,{battle:'废弃神社马头鬼'}),[]);
assert.deepEqual(names(lineup(variants('T20'),'murasame',0).bench),['萨扎','草津','拓弥']);
assert.deepEqual(names(lineup(variants('T17'),'alt1',0).front),['伊吕波','玛罗','村雨']);
assert.equal(lineup(variants('T01'),'invalid',3).step,0);
for(const step of ['','-2','42','2.0','1x','Infinity'])assert.equal(lineup(variants('T01'),'base',step).step,0);

await browserTest(async open=>{
  const page=await open([390,844]);
  const ready=()=>page.waitForSelector('#az-tool[data-ready]');
  const go=async(k,q='')=>{await page.goto(locationOf.get(k).href+q);await ready();await fits(page);};
  const panel=page.locator('.az-panel');
  const front=()=>panel.locator('.az-front [data-person]').evaluateAll(els=>els.map(el=>el.dataset.person));
  await go('5.0');
  assert.equal(await panel.locator('.az-choice').count(),33);
  await panel.locator('[name=job]').selectOption('防护');
  await panel.locator('.az-choice').filter({hasText:'伊吕波'}).click();
  await ready();
  await panel.getByLabel('当前等级').fill('5');
  assert.match(await panel.locator('.az-next').textContent(),/等级 10/);
  await panel.getByText('按 伊吕波 选队').click();
  await ready();
  assert.equal(await panel.locator('[name=member]').inputValue(),'伊吕波');
  await panel.locator('[name=style]').selectOption('单手剑');
  await panel.locator('.az-choice').filter({hasText:'T01'}).click();
  await ready();
  assert.deepEqual(await front(),['伊吕波','丽日','村雨']);
  await panel.getByText('换一次').press('Enter');
  assert.deepEqual(await front(),['丽日','村雨','萨扎']);
  const shared=page.url();
  await page.goBack();
  assert.deepEqual(await front(),['伊吕波','丽日','村雨']);
  await page.goForward();
  assert.equal(page.url(),shared);
  await panel.locator('[data-person=萨扎]').click();
  await ready();
  await panel.getByText('返回 T01',{exact:false}).click();
  await ready();
  assert.deepEqual(await front(),['丽日','村雨','萨扎']);
  for(let i=1;i<6;i++)await panel.getByText('换一次').click();
  assert.deepEqual(await front(),['伊吕波','丽日','村雨']);
  await panel.getByText('回选队条件').click();
  await ready();
  assert.equal(await panel.locator('[name=member]').inputValue(),'伊吕波');
  assert.equal(await panel.locator('[name=style]').inputValue(),'单手剑');
  await go('T01','?step=-1&mode=__proto__');
  assert.equal(await panel.getAttribute('data-step'),'0');
  await panel.locator('[name=mode]').selectOption('sub-'+data.roles['彼方'].key.replace('.','-'));
  assert.match(await panel.locator('.az-note').textContent(),/宴后暂时不能编/);
  assert.deepEqual(await front(),['伊吕波','彼方','村雨']);
  await panel.locator('[name=mode]').selectOption('alt2');
  assert(!await panel.getByText('换一次').isVisible());
  assert.deepEqual(await front(),['伊吕波','丽日','铃']);
  await go('T17');
  assert((await panel.locator('[data-person=水牛哞哞]').getAttribute('href')).endsWith('/monsters/basics/'));
  await go('5.33');
  assert.equal(await panel.getByLabel('当前牵绊').count(),0);
  await page.setViewportSize({width:1366,height:850});
  for(const [,r] of list){
    await go(r.key);
    const info=await panel.textContent();
    for(const k of ['purpose','first','then','gear'])assert(info.includes(r[k]),r.key+' '+k);
    assert(await panel.locator('a[href="'+r.visitHref+'"]').count());
  }
  await page.close();
});
console.log('通过同伴 33 人、653 项成长、20 套 × 7 步、8 个额外替补、筛选和往返定位。');
