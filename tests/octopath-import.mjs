import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { compileHandbook } from '../scripts/octopath-handbook.mjs';

export async function verifyImport(project, copy, manuscript) {
  const directory = path.join(project, 'src/content/docs/games/octopath-traveler-0/guide');
  const migration = path.join(project, 'docs/migrations/octopath-traveler-0-v3');
  const json = async file => JSON.parse(await readFile(file, 'utf8'));
  const inventory = await json(path.join(migration, 'content-inventory.json'));
  const urls = await json(path.join(migration, 'url-baseline.json'));
  const source = manuscript.replace(/\r\n/g, '\n');
  const compile = text => compileHandbook(text, copy, directory, inventory, urls);
  function importCopy(expectFailure = false) {
    const run = spawnSync(process.execPath, ['scripts/octopath-handbook.mjs'], {
      cwd: project, env: { ...process.env, OCTOPATH_GUIDE_SOURCE: copy, OCTOPATH_GUIDE_MODE: 'source' }, encoding: 'utf8',
    });
    assert.equal(run.status, expectFailure ? 1 : 0, run.stderr);
    return run.stderr;
  }
  importCopy();
  const snapshot = path.join(project, 'src/data/octopath-handbook.json');
  const { managedPages } = await json(snapshot);
  const files = [snapshot, ...managedPages.map(route => path.join(project, 'src/content/docs', route.slice(1, -1) + '.mdx'))];
  const bytes = () => Promise.all(files.map(f => readFile(f)));
  const good = await bytes();
  importCopy();
  assert.deepEqual(await bytes(), good, '同一输入的全部生成文件必须逐字节相同');
  const data = JSON.parse(good[0]);
  assert.deepEqual(Object.keys(data.sections), inventory.sections.map(s => s.id));
  assert.ok(data.anchors['party-progress'].href.endsWith('/introduction/#party-progress'));
  assert.deepEqual(data.stages.map(s => data.formations.filter(f => f.stage === s.number).map(f => f.number)), inventory.coverage.map(c => c.formations));
  assert.equal(data.stages.find(s => s.number === '1.5').groups.length, 4);
  assert.equal(data.companions.length, 35);
  assert.equal(data.jobs.length, 8);
  assert.equal(data.companions.filter(c => c.format === 'list').length, 15);
  const actors = new Map([...data.companions, ...data.jobs].map(c => [c.identity, c]));
  let occupied = 0;
  for (const f of data.formations) {
    assert.equal(f.columns.length, 4);
    assert.ok(f.condition && f.inBattle && f.adjustments);
    f.columns.forEach((pair, col) => {
      assert.equal(pair.length, 2);
      pair.forEach((member, row) => {
        if (!member) return;
        occupied++;
        const actor = actors.get(member.identity);
        assert.equal(member.href, actor.href);
        assert.deepEqual(actor.openingPositions.find(p => p.formation === f.id),
          { formation: f.id, href: f.href, column: col + 1, rank: row ? '后排' : '前排', partner: pair[1 - row]?.identity ?? null });
      });
    });
  }
  assert.equal(occupied, [...actors.values()].reduce((n, a) => n + a.openingPositions.length, 0));
  assert.equal(data.companions.filter(c => !c.openingPositions.length).length, 5);
  assert.equal(data.variants.length, 5);
  assert.ok(actors.get('c24').prebattleVariants.length && !actors.get('c24').openingPositions.length);
  assert.deepEqual(data.formations.find(f => f.number === '1.1.1').columns.map(col => col[1]), [null, null, null, null]);
  assert.match(data.formations.find(f => f.number === '1.8.4').pairGuides[1], /section-1-5-5-1$/);
  for (const person of data.companions) {
    assert.equal(Object.keys(person.training).length, 6);
    assert.equal(person.skills.length, 7);
    assert.ok(person.skills.every(s => s.sources.length && typeof s.mastery.canCreate === 'boolean'));
  }
  const skill = (id, name) => actors.get(id).skills.find(s => s.name === name);
  const heal = skill('c10', '恢复魔法');
  assert.equal(heal.sp, 12);
  assert.match(heal.effect, /整排前卫或整排后卫/);
  for (const id of ['c02', 'c06']) {
    assert.equal(skill(id, 'SP传递').sp, null);
    assert.match(skill(id, 'SP传递').cost, /(?:剩余|当前)\s*SP/);
  }
  assert.match(actors.get('c02').supportConditions.find(s => s.name === '黄金绿叶').text, /留后且已开/);
  assert.ok(actors.get('c02').prerequisites.some(entry => entry.section === '5.1.4' && /训练所达到二级并学全/.test(entry.text)));
  assert.equal(skill('c02', '强化传递').mastery.canCreate, false);
  assert.equal(skill('c21', '调查').mastery.canCreate, false);
  assert.equal(skill('c34', '五月雨斩').mastery.canCreate, false);

  const heading = /^#### 1\.1\.1[^\n]*/m.exec(source)[0];
  const front = /^\| 前排 \|[^\n]+$/m.exec(source)[0];
  const slots = front.split(/(?<!\\)\|/);
  const duplicate = [...slots];
  duplicate[3] = duplicate[2];
  const bad = source.replace(front, duplicate.join('|'));
  function rejects(text, diagnostic) {
    assert.throws(() => compile(text), err => err.message.includes(copy + ':') && diagnostic.test(err.message), diagnostic.toString());
  }
  rejects(source.replace(heading, heading + '\n' + heading), /\[1\.1\.1\].*重复编号/);
  rejects(source.replace('^party-progress', '^not-the-progress-table'), /未知 Wiki 目标|未登记的命名锚点/);
  rejects(source.replace(front, front.replace('#5.1　斯蒂娅', '#5.999　未知同伴')), /\[1\.1\.1\].*前排第 2 列.*未知/);
  rejects(source.replace(front, slots.filter((_, i) => i !== 5).join('|')), /\[1\.1\.1\].*第 4 列/);
  rejects(bad, /\[1\.1\.1\].*前排第 2 列.*重复占位/);
  const deleted = source.replace(/^#### 5\.1\.6[^\n]*\n[\s\S]*?(?=^### )/m, '');
  rejects(deleted, /5\.1\.6.*原地址/);
  const renamed = compile(source.replace(heading, '#### 1.1.1　新标题'));
  assert.equal(renamed.sections['1.1.1'].href, data.sections['1.1.1'].href);
  assert.equal(renamed.sections['1.1.1'].title, '新标题');
  const table = source.match(/^#### 5\.5\.3[^\n]*\n([\s\S]*?)(?=^#### )/m)[1];
  const reformatted = source.replace(/(^#### 5\.1\.3[^\n]*\n)[\s\S]*?(?=^#### )/m, (_, heading) => heading + table);
  assert.equal(compile(reformatted).companions[0].format, 'table', '导入器应识别原稿里实际使用的战技格式');
  const broken = path.join(directory, 'protagonist/warrior.md');
  const page = await readFile(broken, 'utf8');
  try {
    await writeFile(broken, page.replace('id="section-4-2"', 'id="missing-4-2"'));
    rejects(source, /\[1\.1\.1\].*前排第 1 列.*目标锚点不存在/);
  } finally {
    await writeFile(broken, page);
  }
  await unlink(path.join(directory, 'characters/c10.mdx'));
  importCopy();
  assert.deepEqual(await bytes(), good, '缺失的同伴培养页应能从原稿重新生成');
  await writeFile(copy, bad);
  assert.match(importCopy(true), /重复占位/);
  assert.deepEqual(await bytes(), good, '校验失败应保留全部已发布文件');
  await writeFile(copy, manuscript);
  const oldPage = '/games/octopath-traveler-0/guide/teams/pair-08/';
  const oldFile = path.join(directory, 'teams/pair-08.mdx');
  await writeFile(oldFile, '# 本文由攻略原稿生成。', { flag: 'wx' });
  await writeFile(files[0], JSON.stringify({ ...data, managedPages: [...data.managedPages, oldPage] }));
  importCopy();
  await assert.rejects(readFile(oldFile), { code: 'ENOENT' });
  assert.deepEqual(await bytes(), good, '已有跳转的旧生成页按清单退役，正式数据保持一致');
  console.log('已核对 36 套阵容与 ' + occupied + ' 个开战位置的双向关系、245 个战技、变阵、错误定位、改名、删章和失败后的快照。');
  return importCopy;
}
