import assert from 'node:assert/strict';
import { writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { load } from 'cheerio';
import { isolatedProject } from './guide-copy.mjs';
import { locations, read } from '../scripts/guides/files.mjs';

const base = isolatedProject();
try {
  const file = path.join(base, 'sky-copy.md');
  const source = read(locations('sky').source);
  const changed = source.replace(/^(\*\*本章逐孔配装\*\*.*\[雪拉扎德\]\()#c5-2-2\)/m, '$1#c5-1-2)');
  assert.notEqual(source, changed);
  writeFileSync(file, changed);
  const site = locations('sky', base);
  const snapshot = () => JSON.parse(read(path.join(base, 'src/data/sky-guide.json')));
  const before = snapshot();
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
    env: { ...process.env, SKY_GUIDE_SOURCE: file, HOUSES_GUIDE_MODE: 'snapshot' }, cwd: base, stdio: 'inherit',
  });
  assert.equal(result.status, 0);
  const after = snapshot();
  for (let i = 1; i <= 6; i++) {
    const id = 'progress-' + i;
    assert.deepEqual(after.panels[id].options, before.panels[id].options);
    if (i !== 2) assert.deepEqual(after.panels[id].quick, before.panels[id].quick);
  }
  const html = route => load(read(path.join(site.dist, 'guide', route, 'index.html')));
  const bose = html('progress/bose'), actor = html('characters/scherazard');
  assert.equal(bose('[data-quick="c5-1-2"]').length, 1);
  assert.equal(bose('[data-quick="c5-2-2"]').length, 0);
  assert.equal(actor('[data-step="c5-1-2"] [data-stop=bose][data-primary]').length, 1);
  assert.equal(actor('[data-step="c5-2-2"] [data-stop=bose][data-primary]').length, 0);
  assert.equal(source, read(locations('sky').source));
  console.log('柏斯单处改稿同步快捷与反查，76 个备选不变');
} finally { rmSync(base, { recursive: true, force: true, maxRetries: 3 }); }
