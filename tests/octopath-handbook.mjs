import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { verifyImport } from './octopath-import.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const original = process.env.OCTOPATH_GUIDE_SOURCE ?? path.resolve(root, '../../games/Octopath Traveler 0/歧路旅人0 角色培养与队伍攻略.md');
const manuscript = await readFile(original, 'utf8');
const temp = path.join(root, '.workshop-demo');
await mkdir(temp, { recursive: true });
const project = await mkdtemp(path.join(temp, 'handbook-'));
const copy = path.join(project, 'manuscript.md');
const guide = 'games/octopath-traveler-0/guide/';

async function build(withSource) {
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' };
  delete env.OCTOPATH_GUIDE_MODE;
  if (withSource) env.OCTOPATH_GUIDE_SOURCE = copy;
  else delete env.OCTOPATH_GUIDE_SOURCE;
  const child = spawn(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
    cwd: project, stdio: 'inherit', env,
  });
  await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error('构建失败 ' + code)));
  });
}

async function verify(partner, boardColumn, partnerRow, anchor) {
  const page = async slug => load(await readFile(path.join(project, 'dist', guide, slug, 'index.html'), 'utf8'));
  const team = await page('teams/six-to-eight');
  const character = await page('characters/c02');
  const pair = team('.formation[data-formation="' + anchor + '"] li').eq(boardColumn);
  const card = character('.party-index li[data-formation="' + anchor + '"]');
  assert.equal(pair.find('dd a').eq(partnerRow).text(), partner);
  assert.equal(card.find('.partner a').text(), partner);
  assert.equal(card.find('.partner a').attr('href'), pair.find('dd a').eq(partnerRow).attr('href'));
  assert.equal(card.find('.party-name').attr('href'), '/' + guide + 'teams/six-to-eight/#' + anchor);
  assert.equal(card.find('.position').text(), pair.find('.pair-heading').text() + ' · ' + (partnerRow ? '前排' : '后排'));
  console.log('两页一致：' + card.find('.party-name').text() + '，' + card.find('.position').text() + '，搭档' + partner);
}

try {
  for (const item of ['src', 'public', 'scripts', 'docs/migrations', 'package.json', 'astro.config.mjs', 'tsconfig.json']) {
    await cp(path.join(root, item), path.join(project, item), { recursive: true });
  }
  await symlink(path.join(root, 'node_modules'), path.join(project, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  await writeFile(copy, manuscript);
  const importCopy = await verifyImport(project, copy, manuscript);
  const lines = manuscript.split(/\r?\n/);
  const start = lines.findIndex(line => /^#### 1\.2\.1\s/.test(line));
  assert.ok(start >= 0);
  const firstRow = lines.findIndex((line, index) => index > start && /^\| *前排 *\|/.test(line));
  assert.ok(firstRow > start);
  const ranks = lines.slice(firstRow, firstRow + 2).map(line => line.split(/(?<!\\)\|/));
  const stiaRow = ranks.findIndex(row => row.some(cell => /\[\[#5\.1\s/.test(cell)));
  assert.ok(stiaRow >= 0, '六人开战表中需要有斯蒂娅');
  const seat = ranks[stiaRow].findIndex(cell => /\[\[#5\.1\s/.test(cell));
  const otherRow = 1 - stiaRow;
  const row = ranks[otherRow];
  const replacement = row.findLastIndex((cell, i) => i !== seat && cell.includes('[['));
  assert.ok(replacement >= 2 && row[seat].includes('[['));
  const name = cell => cell.match(/\\\|([^\]]+)\]\]/)[1];
  const anchor = 'section-1-2-1';
  await build(true);
  await verify(name(row[seat]), seat - 2, otherRow, anchor);
  [row[seat], row[replacement]] = [row[replacement], row[seat]];
  lines[firstRow + otherRow] = row.join('|');
  await writeFile(copy, lines.join(manuscript.includes('\r\n') ? '\r\n' : '\n'));
  importCopy();
  await writeFile(copy, lines.join('\n').replace(/^#### 1\.2\.1[^\n]*/m, '$&\n$&'));
  assert.match(importCopy(true), /重复编号/);
  await rm(copy);
  const stored = JSON.parse(await readFile(path.join(project, 'src/data/octopath-handbook.json'), 'utf8'));
  const characterFiles = stored.companions.map(actor => path.join(project, 'src/content/docs', actor.href.split('#')[0].slice(1, -1) + '.mdx'));
  const readCharacters = () => Promise.all(characterFiles.map(file => readFile(file)));
  const expected = await readCharacters();
  for (const file of characterFiles) await rm(file);
  await build(false);
  assert.deepEqual(await readCharacters(), expected, '只用快照应能逐字节重建全部同伴培养页');
  await verify(name(row[seat]), seat - 2, otherRow, anchor);
  assert.equal(await readFile(original, 'utf8'), manuscript);
} finally {
  if (path.dirname(project) === temp) await rm(project, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 });
}
