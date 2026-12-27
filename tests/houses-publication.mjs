import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'cheerio';
import { houses } from './guide-browser.mjs';
import { digest, read, reviewedGuide } from '../scripts/guides/files.mjs';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';

const root = 'dist'+houses.hub;
const forbidden = /个人游玩手账|保存或恢复本章编队|加入编队|试算招募|招募条件试算|用同一目标的战斗预报试算|记录入队和培养目标/;
const controls = 'input[type=file],[data-open-journal],[data-log-person],[data-team-add],[data-forecast],[data-training-stage],[data-advisor]';
function audit(html) {
  const $ = load(html);
  assert.equal($(controls).length,0,'发现个人游玩控件');
  assert.doesNotMatch($('body').text(),forbidden);
  assert.doesNotMatch(html,/workshop\.houses\.journal|houses\.lineup\.v1/);
}
assert.throws(()=>audit('<button data-team-add>加入编队</button>'),/个人游玩控件/);
assert.throws(()=>audit('<input type="file">'),/个人游玩控件/);
const files = readdirSync(root,{recursive:true}).filter(name=>name.endsWith('index.html'));
for (const file of files) {
  try { audit(readFileSync(join(root,file),'utf8')); }
  catch(e) { throw Error(file+' '+e.message.slice(0,180)); }
}
const baseline=JSON.parse(read(join(houses.archive,'url-baseline.json')));
const {integrity,...snapshot}=JSON.parse(read('src/data/houses-guide.json'));
const fresh=housesSnapshot(importHouses(process.env.HOUSES_GUIDE_SOURCE));
assert.equal(snapshot.sha256LF,reviewedGuide(houses).sha256LF,'请复核并登记新版原稿');
assert.equal(digest(JSON.stringify(snapshot)),integrity,'快照内容有变');
assert.equal(digest(JSON.stringify(fresh)),integrity,'当前原稿导入结果与快照不同');
const {routes,characters,recruitment}=snapshot.panels;
const builds=characters.rows.flatMap(p=>p.builds);
assert.equal(characters.rows.length,40);
assert.equal(builds.length,77);
assert.equal(new Set(builds.map(b=>b.url)).size,77);
assert.equal(routes.gear.length,2);
assert.equal(files.length,Object.keys(baseline.pages).length + Object.keys(baseline.redirects).length +
  builds.length + routes.gear.length + 1,'旧页面、重定向、练法、配件与金鹿首战');
console.log(files.length,'个地址已检查，含旧名册跳转、折叠原文及旧个人控件反例');

const page=url=>load(read(join('dist',url,'index.html')));
const teams=page(houses.guide+'summary/teams/');
const dates=page(houses.guide+'reference/recruitment/');
const side=recruitment.calendar.filter(e=>e.kind==='外传');
assert.equal(side.length,26);
assert.equal(teams('[data-battle-id]').length,side.length);
for (const {id,kind,title,paid,ranges,verify,action} of side) {
  const calendar=dates('[data-event="'+id+'"]');
  const battle=teams('[data-battle-id="'+id+'"]');
  assert.equal(calendar.attr('data-title'),title);
  for (const node of [calendar,battle]) {
    assert.deepEqual(JSON.parse(node.attr('data-date')),{kind,paid,ranges,verify},title);
    assert(node.text().includes(action),title);
  }
}
for (const gear of routes.gear) {
  const $=page(gear.url);
  const facts=$('[data-gear-page]').text();
  for (const key of ['effect','obtain','priority','alternative']) assert(facts.includes(gear[key]),gear.name+' '+key);
  assert.deepEqual($('[data-first] p').toArray().map(e=>$(e).text()),gear.periods.map(p=>p.hint));
  assert.deepEqual($('#sources a').toArray().map(e=>$(e).attr('href')),gear.sources.map(s=>s.href));
}
const vw=routes.routes.find(r=>r.id==='vw');
assert.equal(teams('[data-lineup]').length,4);
for (const {plan,limits:[{chapter}]} of vw.rows.filter(r=>r.plan)) {
  const lineup=teams('[data-deployment=vw] [data-limit="'+chapter+'"]').siblings('[data-lineup]');
  assert.deepEqual(lineup.find('[data-seat] [data-starter]').toArray().map(a=>teams(a).text()),[...vw.core,...plan.extra]);
  for (const text of [plan.before,plan.action,plan.gear.note,...plan.swaps.map(s=>s.note)]) assert(lineup.text().includes(text),chapter);
  assert.deepEqual(lineup.find('details a').toArray().map(a=>teams(a).attr('href')),plan.sources.map(s=>s.href));
}
console.log('原稿、版次与快照一致。40 人、77 条练法、26 场外传、两件配件、翠风四章与十种替换核对通过。');
