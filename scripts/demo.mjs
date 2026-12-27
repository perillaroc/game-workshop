import { cp, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [mode, ...args] = process.argv.slice(2);
if (!['build', 'preview', 'test'].includes(mode)) throw new Error('Expected build, preview or test.');
const directory = path.join(root, '.workshop-demo');
await mkdir(directory, { recursive: true });
const project = await mkdtemp(path.join(directory, 'run-'));
const pnpm = process.env.npm_execpath;
if (!pnpm) throw new Error('Run this command with pnpm.');
const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', SITE_URL: 'http://localhost:4321' };
delete env.URL;

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: project, env, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(args.join(' ') + ' exited with ' + (signal ?? code)));
    });
  });
}

// Only generic routes belong to the fixture catalog. A game's standalone
// pages and downloads still build when its content collection is absent.
function includeDemoFile(source) {
  const rel = path.relative(root, source).split(path.sep).join('/');
  if (['src/content', 'src/pages/guides', 'public/guides'].includes(rel)) return false;
  return !/^src\/pages\/games\/[a-z0-9-]+$/.test(rel);
}

let keep = false;
try {
  for (const file of ['src', 'public', 'scripts', 'package.json', 'astro.config.mjs', 'tsconfig.json']) {
    await cp(path.join(root, file), path.join(project, file), { recursive: true, filter: includeDemoFile });
  }
  await cp(path.join(root, 'tests/fixtures/content'), path.join(project, 'src/content'), { recursive: true });
  await cp(path.join(root, 'tests/fixtures/public'), path.join(project, 'public'), { recursive: true });
  await symlink(path.join(root, 'node_modules'), path.join(project, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  // The disposable demo deliberately replaces the entire game catalog. Its
  // build must validate the fixture, without restoring the published books.
  await run(process.execPath, ['scripts/validate-content.mjs']);
  await run(process.execPath, [pnpm, 'exec', 'astro', 'build']);
  await run(process.execPath, ['scripts/check-output.mjs']);
  if (mode === 'test') {
    await run(process.execPath, [path.join(root, 'tests/smoke.mjs'), project]);
  } else if (mode === 'preview') {
    await run(process.execPath, [pnpm, 'run', 'preview', ...args]);
  } else {
    console.log('Fixture build: ' + path.join(project, 'dist'));
    keep = true;
  }
} finally {
  if (!keep) await rm(project, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 });
}
