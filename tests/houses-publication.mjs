import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'cheerio';
import { houses } from './guide-browser.mjs';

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
assert(files.length >= 59);
console.log(files.length,'篇公开页面已查阅，含折叠原文及旧个人控件反例');
