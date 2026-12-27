import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { constants, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, realpathSync, renameSync,
  rmSync, symlinkSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { root } from '../guides/files.mjs';
import { validateSources } from '../validate-content.mjs';
import { overlay } from './compile.mjs';
import { syncFli } from './import.mjs';

const out = path.join(root, '.workshop-demo', 'fli-preview');
mkdirSync(out, { recursive: true });
const parent = realpathSync(out);
assert.equal(path.dirname(parent), path.join(realpathSync(root), '.workshop-demo'), '试读目录不可指向站外');
const dir = mkdtempSync(path.join(parent, 'stage-'));
const modules = path.join(dir, 'node_modules');
const dist = path.join(parent, 'dist');
const astro = path.join(root, 'node_modules/astro/bin/astro.mjs');

function run(...args) {
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', SITE_URL: 'http://127.0.0.1:4371' };
  delete env.URL;
  for (const name of ['SKY', 'OCTOPATH', 'HOUSES', 'SENTINELS', 'AZUMA', 'FLI']) {
    env[name + '_GUIDE_MODE'] = 'snapshot';
    delete env[name + '_GUIDE_SOURCE'];
  }
  const p = spawnSync(process.execPath, args, { env, cwd: dir, stdio: 'inherit', windowsHide: true });
  if (p.error) throw p.error;
  assert.equal(p.status, 0, args.join(' ') + ' 构建失败');
}

try {
  syncFli({ prepare: true });
  // Only the temporary project gets the extra game, chapters and illustrations.
  for (const entry of ['src', 'public', 'scripts', 'package.json', 'astro.config.mjs', 'tsconfig.json']) {
    cpSync(path.join(root, entry), path.join(dir, entry), { recursive: true });
  }
  for (const [src, dest] of overlay) {
    const file = path.join(dir, dest);
    mkdirSync(path.dirname(file), { recursive: true });
    copyFileSync(path.join(dir, src), file, constants.COPYFILE_EXCL);
  }
  validateSources(path.join(dir, 'src/content'), path.join(dir, 'public'));
  symlinkSync(path.join(root, 'node_modules'), modules, process.platform === 'win32' ? 'junction' : 'dir');
  if (process.argv.includes('--check')) run(astro, 'check');
  run(astro, 'build');
  run('scripts/check-output.mjs');

  const previous = path.join(dir, 'previous');
  if (existsSync(dist)) {
    assert.equal(realpathSync(dist), dist, '试读产物不能是链接');
    renameSync(dist, previous);
  }
  try {
    renameSync(path.join(dir, 'dist'), dist);
  } catch (error) {
    if (existsSync(previous)) renameSync(previous, dist);
    throw error;
  }
  console.log('试读版构建完成，运行 pnpm fli:preview 在本机阅读。');
} finally {
  const scratch = realpathSync(dir);
  assert(path.dirname(scratch) === parent && /^stage-[\w-]{6}$/.test(path.basename(scratch)));
  if (existsSync(modules)) unlinkSync(modules);
  rmSync(scratch, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 });
}
