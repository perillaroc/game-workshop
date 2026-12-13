import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { withWriter } from '../handbook-writer.mjs';
import { digest, read, root } from '../guides/files.mjs';
import { transaction } from '../guides/sync.mjs';
import { compile, managed, snapshot, verify } from './compile.mjs';

export const defaultSource = path.resolve(root, '../../games/Rune Factory Guardians of Azuma');
const exporter = fileURLToPath(new URL('export.py', import.meta.url));
const site = { key: 'azuma' };

export function exportBook(source, python = process.env.AZUMA_PYTHON) {
  assert(source && existsSync(path.join(source, '攻略源文档', '目录.json')), '未找到龙之天地原稿目录 ' + source);
  const dir = mkdtempSync(path.join(tmpdir(), 'azuma-export-'));
  try {
    const file = path.join(dir, 'book.json');
    const executable = python || (process.platform === 'win32' ? 'python' : 'python3');
    const p = spawnSync(executable, ['-X', 'utf8', '-B', exporter, file, '--source', source],
      { windowsHide: true, encoding: 'utf8' });
    if (p.error) throw p.error;
    if (p.status !== 0) throw new Error(p.stderr || '原稿导出失败');
    return JSON.parse(readFileSync(file, 'utf8'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function syncAzuma({ base = root, env = process.env, mode, afterWrite, exporter = exportBook } = {}) {
  mode ??= env.AZUMA_GUIDE_MODE || 'source';
  assert(['snapshot', 'source'].includes(mode), 'AZUMA_GUIDE_MODE 应为 source 或 snapshot');
  const source = env.AZUMA_GUIDE_SOURCE ?? defaultSource;
  const manifest = path.join(base, snapshot);
  const allowed = new Set(Array.from(managed, name => path.join(base, name)));
  mkdirSync(path.dirname(manifest), { recursive: true });
  return withWriter(manifest, () => {
    // Always undo an interrupted transaction first, using the code-owned allow-list.
    transaction(base, site, null, allowed);
    const prev = existsSync(manifest) ? verify(JSON.parse(read(manifest)), mode === 'source') : undefined;
    assert(prev || mode !== 'snapshot', '缺少龙之天地快照，首次使用请运行 pnpm azuma:import');
    const current = new Map();
    for (const name of managed) {
      const file = path.join(base, name);
      if (!existsSync(file)) {
        assert(mode !== 'snapshot', '快照缺少文件 ' + name);
        continue;
      }
      const hash = digest(read(file));
      assert(name === snapshot || prev?.files[name] === hash, '生成文件被手改或未登记，请先核对 ' + name);
      current.set(name, hash);
    }
    if (mode === 'snapshot') return { changed: [], manifest: prev };
    assert(source, 'AZUMA_GUIDE_SOURCE 不能为空');
    const result = compile(exporter(path.resolve(source), env.AZUMA_PYTHON));
    const changes = new Map();
    for (const [name, text] of result) {
      const file = path.join(base, name);
      const before = current.get(name);
      // Check again after parsing the book in case a reader or editor changed the tree.
      assert.equal(existsSync(file) ? digest(read(file)) : undefined, before, '导入期间文件有修改 ' + name);
      if (before === digest(text)) continue;
      mkdirSync(path.dirname(file), { recursive: true });
      changes.set(file, text);
    }
    transaction(base, site, changes, allowed, afterWrite);
    return { changed: [...changes.keys()].map(file => path.relative(base, file)), manifest: JSON.parse(result.get(snapshot)) };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const prepare = process.argv.includes('--prepare');
    const env = process.env;
    const mode = env.AZUMA_GUIDE_MODE ||
      (prepare && env.AZUMA_GUIDE_SOURCE === undefined ? 'snapshot' : 'source');
    const { changed, manifest } = syncAzuma({ mode });
    console.log('龙之天地 · ' + (mode === 'source' ? '已从原稿导入' : '已校验仓库快照') +
      '，共 380 篇与独立附录，' + manifest.main.links + ' 条主册内文链接，更新 ' + changed.length + ' 个文件。');
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
