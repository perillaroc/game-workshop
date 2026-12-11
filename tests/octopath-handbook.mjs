import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyImport } from './octopath-import.mjs';
import { verifyManuscript, verifyUrlBaseline } from './octopath-publication.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const manuscriptPath = '../../games/Octopath Traveler 0/歧路旅人0 角色培养与队伍攻略.md';
const original = process.env.OCTOPATH_GUIDE_SOURCE ?? path.resolve(root, manuscriptPath);
const manuscript = await readFile(original, 'utf8');
const temp = path.join(root, '.workshop-demo');
await mkdir(temp, { recursive: true });
const sandbox = await mkdtemp(path.join(temp, 'handbook-'));
const working = path.join(sandbox, 'source-site');
const copy = path.join(sandbox, 'manuscript.md');

async function copyInputs(from, to) {
  await mkdir(to);
  for (const item of ['src', 'public', 'scripts', 'docs/migrations', 'package.json', 'pnpm-lock.yaml', '.node-version', 'astro.config.mjs', 'tsconfig.json']) {
    await cp(path.join(from, item), path.join(to, item), { recursive: true });
  }
  await symlink(path.join(root, 'node_modules'), path.join(to, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
}

async function build(site, source) {
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' };
  delete env.OCTOPATH_GUIDE_MODE;
  if (source) env.OCTOPATH_GUIDE_SOURCE = source;
  else {
    delete env.OCTOPATH_GUIDE_SOURCE;
    for (const item of [manuscriptPath, '.astro', 'dist']) assert.ok(!existsSync(path.resolve(site, item)), '独立构建意外读到 ' + item);
  }
  const child = spawn(process.execPath, [process.env.npm_execpath, 'run', 'build'], { cwd: site, stdio: 'inherit', env });
  await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error('构建失败 ' + code)));
  });
  return path.join(site, 'dist');
}

function exchangeFrontRow(source) {
  const lines = source.split('\n');
  const section = lines.findIndex(line => /^#### 1\.2\.1\s/.test(line));
  assert.ok(section >= 0);
  const end = lines.findIndex((line, i) => i > section && /^#{2,6}\s/.test(line));
  const row = lines.findIndex((line, i) => i > section && i < end && /^\|\s*前排\s*\|/.test(line));
  assert.ok(row > section, '1.2.1 缺少前排');
  const cells = lines[row].split(/(?<!\\)\|/);
  const fern = cells.findIndex(cell => cell.includes('弗恩'));
  const macy = cells.findIndex(cell => cell.includes('梅西'));
  assert.ok(fern >= 2 && macy >= 2 && fern !== macy, '六人队前排应有弗恩和梅西');
  [cells[fern], cells[macy]] = [cells[macy], cells[fern]];
  lines[row] = cells.join('|');
  return lines.join('\n');
}

try {
  await copyInputs(root, working);
  await writeFile(copy, manuscript);
  const importCopy = await verifyImport(working, copy, manuscript);
  const fromSource = await build(working, copy);
  const before = verifyManuscript(fromSource, manuscript);

  const standalone = path.join(sandbox, 'repository-only');
  await copyInputs(root, standalone);
  const published = await build(standalone);
  const htmlFiles = async dist => (await readdir(dist, { recursive: true })).filter(file => file.endsWith('.html')).sort();
  const pages = await htmlFiles(published);
  assert.deepEqual(pages, await htmlFiles(fromSource), '独立构建应包含全站相同的 HTML 路径');
  assert.ok(existsSync(path.join(published, 'pagefind/pagefind-entry.json')), '独立构建应生成搜索索引');
  assert.deepEqual(verifyManuscript(published, manuscript), before);
  verifyUrlBaseline(published);
  console.log('仓库快照独立生成 ' + pages.length + ' 个 HTML 和搜索索引，全站 HTML 路径与原稿构建一致。');

  const changed = exchangeFrontRow(manuscript);
  await writeFile(copy, changed);
  const after = verifyManuscript(await build(working, copy), changed);
  const expected = structuredClone(before);
  const [front, back] = expected.get('1.2.1');
  const fern = front.indexOf('弗恩');
  const macy = front.indexOf('梅西');
  const stia = back.indexOf('斯蒂娅');
  assert.ok(stia >= 0 && [fern, macy].includes(stia), '斯蒂娅应与交换的前排队员之一同列');
  const partner = front[stia];
  [front[fern], front[macy]] = [front[macy], front[fern]];
  assert.deepEqual(after, expected, '仅六人队前排梅西与弗恩的站位应有变动');
  console.log('六人队前排交换后，斯蒂娅同列搭档由' + partner + '变为' + front[stia] + '，同伴反查同步，其余 ' + (before.size - 1) + ' 套阵容逐格相同。');

  const snapshot = 'src/data/octopath-handbook.json';
  const good = await readFile(path.join(working, snapshot));
  await writeFile(copy, changed.replace(/^#### 1\.2\.1[^\n]*/m, '$&\n$&'));
  assert.match(importCopy(true), /重复编号/);
  assert.ok(good.equals(await readFile(path.join(working, snapshot))), '导入失败应保留交换后的快照');
  await rm(copy);

  const recovery = path.join(sandbox, 'snapshot-recovery');
  await copyInputs(working, recovery);
  const { managedPages } = JSON.parse(good);
  assert.equal(managedPages.length, 43);
  const files = managedPages.map(route => {
    assert.match(route, /^\/games\/octopath-traveler-0\/guide\/(?:teams|characters)\/[\w-]+\/$/);
    return path.join('src/content/docs', route.slice(1, -1) + '.mdx');
  });
  for (const file of files) await rm(path.join(recovery, file));
  verifyManuscript(await build(recovery), changed);
  for (const file of [snapshot, ...files]) {
    assert.ok((await readFile(path.join(working, file))).equals(await readFile(path.join(recovery, file))), '快照重建差异 ' + file);
  }
  assert.equal(await readFile(original, 'utf8'), manuscript);
  console.log('交换后的快照在无原稿、无缓存的副本中逐字节恢复 8 个阶段页与 35 个培养页。');
} finally {
  if (path.dirname(sandbox) === temp) await rm(sandbox, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 });
}
