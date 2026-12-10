import { existsSync, linkSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { guide, indexBook } from './octopath-source.mjs';
import { importParties } from './octopath-parties.mjs';
import { importTraining } from './octopath-training.mjs';
import { samplePages } from './octopath-samples.mjs';
import { guideRedirects } from './guide-redirects.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const catalog = path.join(root, 'docs/migrations/octopath-traveler-0-v3');
const read = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const json = file => JSON.parse(read(file));

// Linking a prepared file makes both ownership and the PID visible in one operation.
function withWriter(snapshot, publish) {
  const lock = snapshot + '.lock';
  const ticket = lock + '.' + randomUUID() + '.tmp';
  const wait = new Int32Array(new SharedArrayBuffer(4));
  writeFileSync(ticket, String(process.pid));
  try {
    for (;;) {
      try {
        linkSync(ticket, lock);
        break;
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        let owner;
        try {
          owner = Number(read(lock));
        } catch (err) {
          if (err.code === 'ENOENT') continue;
          throw err;
        }
        if (!Number.isSafeInteger(owner) || owner < 1) throw new Error('导入锁缺少进程号 ' + lock);
        try {
          process.kill(owner, 0);
        } catch (err) {
          if (err.code === 'ESRCH') {
            try {
              if (read(lock) === String(owner)) unlinkSync(lock);
            } catch (missing) {
              if (missing.code !== 'ENOENT') throw missing;
            }
            continue;
          }
          if (err.code !== 'EPERM') throw err;
        }
        Atomics.wait(wait, 0, 0, 50);
      }
    }
    try { return publish(); } finally { unlinkSync(lock); }
  } finally { unlinkSync(ticket); }
}

export function compileHandbook(source, filename, directory, inventory, baseline) {
  const book = indexBook(source, filename, inventory, baseline, directory);
  const edition = source.match(/^(.+?版)\s*·/m)?.[1];
  if (!edition) book.fail(book.intro, '缺少原稿版次');
  const actors = new Map();
  const sections = {};
  for (const part of book.sections.values()) {
    if (['stage', 'pair-guide', 'loadout', 'note'].includes(part.type) && !part.body) book.fail(part, '缺少小节正文');
    if (part.identity) {
      if ([...actors.values()].some(a => a.identity === part.identity)) book.fail(part, '重复的角色身份 ' + part.identity);
      actors.set(part.id, { number: part.id, identity: part.identity, type: part.type, name: part.title, href: part.href, openingPositions: [], prebattleVariants: [] });
    }
    sections[part.id] = { number: part.id, title: part.title, level: part.level, type: part.type, stage: part.stage,
      parent: part.parent, href: part.href, line: part.line, markdown: part.markdown };
  }
  const { stages, formations, variants } = importParties(book, inventory, actors);
  const companions = [], jobs = [];
  for (const actor of actors.values()) {
    if (actor.type === 'companion') companions.push(importTraining(book, actor, formations));
    else jobs.push(actor);
  }
  const manuscript = { title: book.lines[0].replace(/^#\s+/, ''), sha256LF: createHash('sha256').update(source).digest('hex') };
  return { edition, source: manuscript, introduction: { href: book.intro.href, markdown: book.intro.markdown }, anchors: book.anchors,
    stages, formations, companions, jobs, variants, sections };
}

// Prepare every replacement before publishing. The JSON is published last and can regenerate both sample files.
function writeBatch(changes) {
  const prepared = [], applied = [];
  try {
    for (const [file, content] of changes) {
      const original = existsSync(file) ? readFileSync(file) : null;
      if (content === null ? !original : original?.toString('utf8').replace(/\r\n/g, '\n') === content) continue;
      const tmp = file + '.' + randomUUID() + '.tmp';
      prepared.push({ file, original, tmp, content });
      if (content !== null) writeFileSync(tmp, content);
    }
    for (const change of prepared) {
      if (change.content === null) unlinkSync(change.file);
      else renameSync(change.tmp, change.file);
      applied.push(change);
    }
  } catch (error) {
    for (const { file, original, tmp } of applied.reverse()) {
      if (original) { writeFileSync(tmp, original); renameSync(tmp, file); }
      else unlinkSync(file);
    }
    throw error;
  } finally {
    for (const { tmp } of prepared) if (existsSync(tmp)) unlinkSync(tmp);
  }
}

function publish(directory, snapshot, compiled) {
  const previous = existsSync(snapshot) ? json(snapshot) : null;
  const data = compiled ?? previous;
  if (!data?.companions) throw new Error('缺少完整的攻略手册快照 ' + snapshot);
  const redirects = guideRedirects();
  if (compiled) {
    const aliases = json(path.join(root, 'docs/migrations/octopath-traveler-0-anchors.json'));
    const destinations = new Map(Object.values(data.sections).map(s => [s.href, s]));
    for (const [alias, relative] of Object.entries(aliases)) {
      const target = destinations.get(guide + relative);
      if (target && alias !== target.href.split('#')[1]) (target.aliases ??= []).push(alias);
    }
    for (const old of Object.values(previous?.sections ?? {})) {
      if (destinations.has(old.href)) continue;
      const [page, anchor] = old.href.split('#');
      const target = destinations.get(guide + aliases[anchor]);
      if ((!target || target.href.split('#')[0] !== page) && !redirects[page]) {
        throw new Error('旧章节需要保留书签或登记跳转 ' + old.number + ' ' + old.href);
      }
    }
  }
  const samples = samplePages(data);
  const changes = new Map();
  function filename(route) {
    if (!/^\/games\/octopath-traveler-0\/guide\/(?:teams|characters)\/[a-z0-9-]+\/$/.test(route)) throw new Error('无效的样板页地址 ' + route);
    return path.join(directory, route.slice(guide.length, -1) + '.mdx');
  }
  for (const [route, content] of samples) {
    const file = filename(route);
    if (existsSync(file.replace(/\.mdx$/, '.md')) || (existsSync(file) && !read(file).includes('# 本文由攻略原稿生成。'))) {
      throw new Error('生成目标已由其他页面占用 ' + route);
    }
    changes.set(file, content);
  }
  for (const old of previous?.managedPages ?? []) {
    if (samples.has(old)) continue;
    const redirect = redirects[old];
    if (!redirect || !Object.values(data.sections).some(s => s.href === redirect || s.href.split('#')[0] === redirect)) {
      throw new Error('退役的生成页需要登记旧地址与有效的新目标 ' + old);
    }
    const file = filename(old);
    if (existsSync(file) && !read(file).includes('# 本文由攻略原稿生成。')) throw new Error('旧地址包含手写页面 ' + file);
    changes.set(file, null);
  }
  if (compiled) {
    data.managedPages = [...samples.keys()];
    changes.set(snapshot, JSON.stringify(data, null, 2) + '\n');
  }
  writeBatch(changes);
}

export function syncOctopathHandbook() {
  const directory = path.join(root, 'src/content/docs', guide.slice(1));
  if (!existsSync(directory)) return; // The fixture catalog has its own games.
  const sourceFile = process.env.OCTOPATH_GUIDE_SOURCE ?? path.resolve(root, '../../games/Octopath Traveler 0/歧路旅人0 角色培养与队伍攻略.md');
  const snapshot = path.join(root, 'src/data/octopath-handbook.json');
  const useSource = process.env.OCTOPATH_GUIDE_MODE !== 'snapshot' && (process.env.OCTOPATH_GUIDE_SOURCE || existsSync(sourceFile));
  const compiled = useSource ? compileHandbook(read(sourceFile), sourceFile, directory,
    json(path.join(catalog, 'content-inventory.json')), json(path.join(catalog, 'url-baseline.json'))) : null;
  if (compiled) mkdirSync(path.dirname(snapshot), { recursive: true });
  withWriter(snapshot, () => publish(directory, snapshot, compiled));
  if (useSource) return path.resolve(sourceFile);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = syncOctopathHandbook();
  const data = json(path.join(root, 'src/data/octopath-handbook.json'));
  console.log((source ? '已从原稿导入' : '已读取仓库快照') + ' ' + data.stages.length + ' 个阶段、' + data.formations.length +
    ' 套阵容、' + data.companions.length + ' 名同伴和 ' + data.jobs.length + ' 个职业。');
}
