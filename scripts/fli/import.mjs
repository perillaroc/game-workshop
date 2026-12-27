import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { withWriter } from '../handbook-writer.mjs';
import { digest, read, root } from '../guides/files.mjs';
import { transaction } from '../guides/sync.mjs';
import { sourceRoot, hub, assets } from './catalog.mjs';
import { compile, loadBook, managed, manifestPath, verifyManifest } from './compile.mjs';

const site = { key: 'fli' };
const hash = file => existsSync(file) ? digest(file.endsWith('.png') ? readFileSync(file) : read(file)) : undefined;

export function selectMode(env, prepare) {
  const mode = env.FLI_GUIDE_MODE ?? (prepare && env.FLI_GUIDE_SOURCE === undefined ? 'snapshot' : 'source');
  assert(mode === 'source' || mode === 'snapshot', 'FLI_GUIDE_MODE 应为 source 或 snapshot');
  return mode;
}

function checkTree(base, updating, manifest) {
  for (const rel of ['src/data/fli', 'src/content/docs' + hub, 'public' + assets]) {
    const folder = path.join(base, rel);
    if (!existsSync(folder)) continue;
    for (const item of readdirSync(folder, { withFileTypes: true, recursive: true })) {
      if (item.isDirectory()) continue;
      const name = path.relative(base, path.join(item.parentPath, item.name)).replaceAll('\\', '/');
      assert(item.isFile() && managed.has(name), '未登记文件或路径已变更，停止写入 ' + name);
    }
  }
  const current = new Map();
  for (const name of managed) {
    const checksum = hash(path.join(base, name));
    if (!checksum) {
      assert(updating, '快照缺少文件 ' + name);
      continue;
    }
    assert(name === manifestPath || manifest?.files[name] === checksum, '生成文件被手改或未登记 ' + name);
    current.set(name, checksum);
  }
  return current;
}

export function syncFli({ base = root, env = process.env, prepare = false, exporter = loadBook, afterWrite } = {}) {
  const updating = selectMode(env, prepare) === 'source';
  const file = path.join(base, manifestPath);
  mkdirSync(path.dirname(file), { recursive: true });
  const allowed = new Set(Array.from(managed, name => path.join(base, name)));
  // A killed writer may leave its temporary PID ticket behind. Never put
  // transient writer files in the tracked book content.
  const workspace = path.join(base, '.workshop-demo');
  mkdirSync(workspace, { recursive: true });
  return withWriter(path.join(workspace, 'fli-import'), () => {
    transaction(base, site, null, allowed);
    const previous = existsSync(file) ? verifyManifest(JSON.parse(read(file)), updating) : undefined;
    assert(previous || updating, '缺少幻想生活ｉ全书快照，请运行 pnpm fli:import');
    const current = checkTree(base, updating, previous);
    if (!updating) return { changed: [], manifest: previous };
    const output = compile(exporter(sourceRoot(env)));
    const changes = new Map();
    for (const [name, value] of output) {
      const target = path.join(base, name);
      const before = current.get(name);
      assert.equal(hash(target), before, '导入期间文件有修改 ' + name);
      if (before === digest(value)) continue;
      mkdirSync(path.dirname(target), { recursive: true });
      changes.set(target, value);
    }
    transaction(base, site, changes, allowed, afterWrite);
    return { changed: [...changes.keys()].map(p => path.relative(base, p).replaceAll('\\', '/')),
      manifest: JSON.parse(output.get(manifestPath)) };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const prepare = process.argv.includes('--prepare');
    const { changed, manifest } = syncFli({ prepare });
    const verb = selectMode(process.env, prepare) === 'source' ? '导入' : '校验';
    console.log(`幻想生活ｉ · 已${verb} ${manifest.pages.length} 节攻略，更新 ${changed.length} 个文件。`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
