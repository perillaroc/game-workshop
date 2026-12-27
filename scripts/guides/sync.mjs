import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { digest, locations, root, read, pageName } from './files.mjs';
import { importBook } from './source.mjs';
import { skySnapshot } from './sky.mjs';
import { housesSnapshot } from './houses.mjs';
import { withWriter } from '../handbook-writer.mjs';

const compilers = { sky: skySnapshot, houses: housesSnapshot };
const json = file => JSON.parse(read(file));
const serial = data => JSON.stringify(data, null, 2) + '\n';
const requireThat = (check, label) => { if (!check) throw new Error(label); };

function validate(data, site, files) {
  requireThat(data?.id === site.id && data.version && data.managedPages?.length && data.panels, '缺少完整快照 ' + site.id);
  const seen = new Set();
  for (const p of data.managedPages) {
    const original = files.find(f => f.managed && f.route === p.route);
    requireThat(original && original.to === p.to && original.from === p.from && pageName(p.to) === p.route &&
      /^[a-z0-9/-]+\.mdx$/.test(p.to) && !seen.has(p.to), '未登记或重复的生成页 ' + p.to);
    requireThat(data.panels[p.entry] && p.text.includes('# 由原稿生成') && digest(p.text) === p.sha256LF, '快照内容不完整 ' + p.to);
    seen.add(p.to);
  }
  requireThat(data.integrity === digest(JSON.stringify({ ...data, integrity: undefined })), '快照校验失败 ' + site.id);
}

// Store the previous bytes next to the staged files. A killed process leaves a journal
// for the next writer. Recovery never follows file names supplied by the snapshot.
export function transaction(base, site, changes, allowed, afterWrite) {
  // Source text is compared with normalized line endings. Binary artwork must
  // round-trip as bytes, both while staging and when skipping identical files.
  const equals = (file, value) => Buffer.isBuffer(value)
    ? readFileSync(file).equals(value) : read(file) === value;
  const parent = path.join(base, '.workshop-demo');
  mkdirSync(parent, { recursive: true });
  const pending = path.join(parent, 'pending-' + site.key);
  function restore() {
    const log = json(path.join(pending, 'journal.json'));
    for (const [i, row] of log.entries()) {
      const target = path.join(base, row.file);
      requireThat(allowed.has(target), '未知恢复路径 ' + target);
      const actual = existsSync(target) ? digest(readFileSync(target)) : null;
      if (actual === row.before) continue;
      requireThat(actual === row.after, '中断后文件被编辑 ' + target);
      if (row.before === null) unlinkSync(target);
      else {
        const backup = readFileSync(path.join(pending, i + '.bak'));
        requireThat(digest(backup) === row.before, '备份损坏 ' + target);
        writeFileSync(target, backup);
      }
    }
    rmSync(pending, { recursive: true, force: true });
  }
  if (!changes) {
    if (existsSync(pending)) restore();
    return;
  }
  const stage = mkdtempSync(path.join(parent, 'stage-' + site.key + '-'));
  try {
    const log = [];
    for (const [file, text] of changes) {
      requireThat(allowed.has(file), '写入越界 ' + file);
      const before = existsSync(file) ? readFileSync(file) : null;
      if (text === null ? !before : before && equals(file, text)) continue;
      const n = log.length;
      if (before) writeFileSync(path.join(stage, n + '.bak'), before);
      if (text !== null) {
        const tmp = path.join(stage, n + '.new');
        writeFileSync(tmp, text);
        requireThat(equals(tmp, text), '临时文件验证失败 ' + file);
      }
      log.push({ file: path.relative(base, file), before: before && digest(before), after: text !== null ? digest(text) : null });
    }
    if (!log.length) return;
    writeFileSync(path.join(stage, 'journal.json'), serial(log));
    renameSync(stage, pending);
    try {
      for (const [i, row] of log.entries()) {
        const target = path.join(base, row.file);
        if (row.after === null) unlinkSync(target);
        else renameSync(path.join(pending, i + '.new'), target);
        afterWrite?.(i);
      }
      renameSync(pending, stage);
    } catch (error) { restore(); throw error; }
  } finally { rmSync(stage, { recursive: true, force: true }); }
}

export function syncGuide(key, { base = root, migrate = false, env = process.env, afterWrite = undefined, compile = compilers[key] } = {}) {
  const site = locations(key, base);
  if (!existsSync(site.pages)) return;
  const snapshot = path.join(base, 'src/data', key + '-guide.json');
  const { files } = json(path.join(site.archive, 'file-baseline.json'));
  const allowed = new Set([snapshot, ...files.filter(f => f.managed).flatMap(f =>
    [f.from, f.to].map(name => path.join(site.pages, name)))]);
  const prefix = key.toUpperCase() + '_GUIDE_';
  const override = env[prefix + 'SOURCE'];
  const file = override !== undefined ? path.resolve(override) : site.source;
  if (override !== undefined && (!override || !existsSync(file))) throw new Error('原稿不存在 ' + file);
  const useSource = env[prefix + 'MODE'] !== 'snapshot' && existsSync(file);
  withWriter(snapshot, () => {
    transaction(base, site, null, allowed);
    const previous = existsSync(snapshot) ? json(snapshot) : null;
    if (previous) validate(previous, site, files);
    let data = previous;
    if (useSource) {
      data = compile(importBook(site, file));
      data.integrity = digest(JSON.stringify(data));
    }
    validate(data, site, files);
    const next = new Set(data.managedPages.map(p => p.to));
    for (const old of previous?.managedPages ?? []) requireThat(next.has(old.to), '受管页面缺失 ' + old.to);
    const changes = new Map();
    for (const p of data.managedPages) {
      const old = previous?.managedPages.find(x => x.to === p.to);
      const md = path.join(site.pages, p.from);
      const mdx = path.join(site.pages, p.to);
      if (existsSync(md)) {
        requireThat(!old && useSource && migrate && !existsSync(mdx) &&
          files.find(f => f.from === p.from)?.sha256LF === digest(read(md)), '保留手写文件，首次迁移需核对哈希 ' + md);
        changes.set(md, null);
      } else if (existsSync(mdx)) {
        requireThat(old?.sha256LF === digest(read(mdx)), '生成页被手改 ' + mdx);
      } else requireThat(old, '首次迁移缺少原文件 ' + md);
      changes.set(mdx, p.text);
    }
    if (useSource) changes.set(snapshot, serial(data));
    transaction(base, site, changes, allowed, afterWrite);
  });
  return useSource ? file : undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = process.argv[2];
  const file = syncGuide(key, { migrate: process.argv.includes('--migrate') });
  console.log(key, file ?? '仓库快照');
}
