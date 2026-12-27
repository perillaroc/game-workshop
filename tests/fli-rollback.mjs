// Exercise release rollback at the same origin, without changing the checkout.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, symlinkSync, rmSync, existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { browserTest } from './guide-browser.mjs';
import { root } from '../scripts/guides/files.mjs';
import { hub, pages } from '../scripts/fli/catalog.mjs';
import { storageName } from '../src/lib/fli/journey.mjs';

const previous = '48ee71ea30aa33e2cb2ce7f673f16484358bbe56';
const parent = path.resolve(root, '.workshop-demo');
mkdirSync(parent, { recursive: true });
const base = mkdtempSync(path.join(parent, 'fli-revert-'));
const real = realpathSync(base);
assert.equal(path.dirname(real), realpathSync(parent));
const home = (key) => pages.find((x) => x.key === key).url;
try {
  const archive = path.join(base, 'before.tar');
  execFileSync('git', ['archive', '--format=tar', '--output', archive, previous], { cwd: root });
  execFileSync('tar', ['-xf', archive, '-C', base], { cwd: root });
  symlinkSync(
    path.resolve(root, 'node_modules'),
    path.join(base, 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir'
  );
  const env = { ...process.env };
  for (const key of ['OCTOPATH', 'SKY', 'HOUSES', 'AZUMA', 'SENTINELS', 'FLI']) {
    delete env[key + '_GUIDE_SOURCE'];
    env[key + '_GUIDE_MODE'] = 'snapshot';
  }
  assert(!existsSync(path.join(base, 'dist')));
  const run = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
    cwd: base,
    stdio: 'inherit',
    env,
  });
  assert.equal(run.status, 0);
  const dist = path.resolve(base, 'dist');
  for (const rel of [hub, '/guides/fli/', home('01.11')]) {
    assert(!existsSync(path.join(dist, rel)), rel + ' 仍出现在旧正式包');
  }
  await browserTest(async (open) => {
    const p = await open([390, 844]);
    const key = storageName('1');
    const state = () => p.evaluate((key) => localStorage.getItem(key), key);
    await p.goto(hub + 'journal/?book=team&item=B01');
    await p.locator('[data-tag="team/B01"] textarea').fill('回退位置核对');
    await p.goto(home('01.11'));
    await p.locator('[data-read]').click();
    await p.locator('[data-bookmark]').click();
    const before = await state();
    assert.equal(JSON.parse(before).items['team/B01'].m, '回退位置核对');
    const save = async () => {
      const req = p.waitForEvent('download');
      await p.getByText('导出 JSON 备份', { exact: true }).click();
      return JSON.parse(readFileSync(await (await req).path(), 'utf8'));
    };
    await p.goto(hub + 'journal/');
    const copy = await save();
    const older = async (route) => {
      const uri = decodeURIComponent(new URL(route.request().url()).pathname);
      const file = path.resolve(dist, '.' + uri + (uri.endsWith('/') ? 'index.html' : ''));
      assert(file.startsWith(dist + path.sep));
      if (existsSync(file)) await route.fulfill({ path: file });
      else await route.fulfill({ status: 404, path: path.join(dist, '404.html') });
    };
    await p.route('**/*', older);
    await p.goto('/');
    assert.equal(await p.locator('.game-card').count(), 6);
    assert.equal(await p.locator('.game-card a[href="' + hub + '"]').count(), 0);
    assert.equal((await p.goto(hub)).status(), 404);
    await p.goto('/games/fire-emblem-engage/guide/introduction/');
    await p.locator('main h1').waitFor();
    assert.equal(await state(), before);
    await p.unroute('**/*', older);
    await p.goto(hub);
    await p.locator('[data-resume]').click();
    await p.locator('[data-read][aria-pressed=true]').waitFor();
    assert(new URL(p.url()).pathname === home('01.11'));
    assert.equal(await state(), before);
    await p.goto(hub + 'journal/?book=team&item=B01');
    assert.equal(await p.locator('.journal-item textarea').first().inputValue(), '回退位置核对');
    await p.selectOption('#journey-slot', '2');
    await p.locator('#journal-transfer > summary').click();
    await p.setInputFiles('#journey-file', {
      name: 'copy.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(copy)),
    });
    await p.locator('.journey-review .solid').click();
    const restored = await save();
    assert.deepEqual(restored.items, copy.items);
    assert.equal(restored.place, copy.place);
    assert.equal(await state(), before);
  });
  console.log(
    '同源回退至 W03 ' +
      previous.slice(0, 7) +
      ' 后六个专区正常。恢复全书后，书签、已读、笔记及备份还原到空旅程通过。'
  );
} finally {
  assert(
    path.dirname(base) === parent &&
      /^fli-revert-[\w-]{6}$/.test(path.basename(base)) &&
      realpathSync(base) === real
  );
  rmSync(base, { recursive: true, force: true, maxRetries: 3 });
}
