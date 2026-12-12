import assert from 'node:assert/strict';
import { writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { load } from 'cheerio';
import { isolatedProject } from './guide-copy.mjs';
import { locations, read } from '../scripts/guides/files.mjs';

const base = isolatedProject();
try {
  const source = read(locations('houses').source);
  const marker = '复仇【仅杜笃核对】';
  const changed = source.replace(/^(\| \[杜笃\]\(#dedue\) \| 枪 C\+ )复仇/m, '$1' + marker);
  assert.equal(changed.split(marker).length, 2);
  const file = path.join(base, 'houses-copy.md');
  writeFileSync(file, changed);
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
    cwd:base, env:{ ...process.env, HOUSES_GUIDE_SOURCE:file, SKY_GUIDE_MODE:'snapshot' }, stdio:'inherit',
  });
  assert.equal(result.status, 0);
  const site = locations('houses', base);
  const html = route => load(read(path.join(site.dist, 'guide', route, 'index.html')));
  const lookup = html('reference/learnsets');
  for (const route of ['blue-lions/dedue','black-eagles/bernadetta','church/cyril']) {
    const id = route.split('/')[1];
    const page = html(route);
    for (const text of [lookup('[data-learn="' + id + '"]').text(), page('[data-officer] [data-category]').text()]) {
      assert(text.includes('复仇'), route);
      assert.equal(text.includes(marker), id === 'dedue', route);
    }
  }
  assert.equal(read(locations('houses').source), source);
  console.log('临时改稿只影响杜笃及其习得行，另两名复仇使用者未变');
} finally { rmSync(base, { recursive:true, force:true, maxRetries:3 }); }
