import assert from 'node:assert/strict';
import { writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { load } from 'cheerio';
import { isolatedProject } from './guide-copy.mjs';
import { locations, read } from '../scripts/guides/files.mjs';

const base = isolatedProject();
try {
  const source = read(locations('houses').source);
  const marker = '复仇【仅杜笃核对】';
  const changed = source.replace(/^(\| \[杜笃\]\(#dedue\) \| 枪 C\+ )复仇/m, '$1' + marker)
    .replace('| 知识宝珠 | 0–7 | ', '| 知识宝珠 | 0–7 | 【配件试改】')
    .replace('| 21 | 萨米亚 | 洛廉兹 | ', '| 21 | 萨米亚 | 洛廉兹 | 【配队试改】')
    .replace('| 第 7～11 章 | 希尔凡在队且存活即可打', '| 第 8～11 章 | 【日历试改】希尔凡在队且存活即可打')
    .replace('主角基础等级要求为 15，支援可降低门槛','主角基础等级要求为 20，支援可降低门槛');
  assert.equal(changed.split(marker).length, 2);
  assert.equal(changed.split('【日历试改】').length, 2);
  assert.equal(changed.split('【配件试改】').length, 2);
  assert.equal(changed.split('【配队试改】').length, 2);
  const file = path.join(base, 'houses-copy.md');
  writeFileSync(file, changed);
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
    cwd:base, env:{ ...process.env, HOUSES_GUIDE_SOURCE:file, SKY_GUIDE_MODE:'snapshot' }, stdio:'inherit',
  });
  assert.equal(result.status, 0);
  const site = locations('houses', base);
  const html = route => load(read(path.join(site.dist, 'guide', route, 'index.html')));
  const lookup = html('reference/learnsets');
  const teams = html('summary/teams');
  const gem = html('equipment/knowledge-gem');
  assert.match(gem('[data-first="0"]').text(),/【配件试改】/);
  assert.doesNotMatch(gem('[data-first="8"]').text(),/【配件试改】/);
  assert.match(teams('[data-limit="21"]').siblings('[data-lineup]').text(),/【配队试改】/);
  assert.doesNotMatch(teams('[data-limit="22"]').siblings('[data-lineup]').text(),/【配队试改】/);
  for (const route of ['church/alois','reference/recruitment']) {
    const $ = html(route);
    const values = $('[data-requirement=alois] [data-need]').toArray().map(n=>Number($(n).attr('data-need')));
    assert.deepEqual(values,[20,16,12,8,4,0],route);
  }
  for (const [route, selector] of [['summary/teams','[data-battle-id]'], ['reference/recruitment','[data-event]']]) {
    const $ = html(route);
    const changedRow = $(selector).filter((_,el) => $(el).text().includes('【日历试改】'));
    assert.equal(changedRow.length,1,route);
    assert.match(changedRow.text(), /不被眷顾的人们/);
    assert.deepEqual(JSON.parse(changedRow.attr('data-date')).ranges, { all:[8,11] },route);
  }
  for (const route of ['blue-lions/dedue','black-eagles/bernadetta','church/cyril']) {
    const id = route.split('/')[1];
    const page = html(route);
    const path=page('[data-build-card]').first().attr('href').split('/guide/')[1];
    const skills=html(path)('[data-project=moves]').text();
    assert.equal(skills.includes(marker),id==='dedue',path);
    assert(skills.includes('复仇'),path);
    const move = page('[data-officer] [data-skill]').filter((_,el)=>page(el).text().includes('复仇'));
    const href = new URL(move.attr('href'),'http://localhost');
    assert.equal(href.searchParams.get('skill'),id==='dedue' ? marker : '复仇');
    for (const text of [lookup('[data-learn="' + id + '"]').text(), page('[data-officer] [data-category]').text()]) {
      assert(text.includes('复仇'), route);
      assert.equal(text.includes(marker), id === 'dedue', route);
    }
  }
  assert.equal(read(locations('houses').source), source);
  console.log('临时改稿同步更新希尔凡窗口、阿罗伊斯招募表、杜笃复仇反查、宝珠提示与翠风第 21 章。相邻阶段及其他习得者不变。');
} finally { rmSync(base, { recursive:true, force:true, maxRetries:3 }); }
