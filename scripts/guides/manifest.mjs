// Run only against the pre-migration tree. Archive reviewed output separately.
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { games, locations, pageName, read, digest } from './files.mjs';

const rules = {
  sky: { total: 27, generated: 16, groups: ['progress', 'characters'],
    extra: ['basics/roles-and-orbments/', 'appendix/collectibles-and-clear-save/'] },
  houses: { total: 57, generated: 44, groups: ['black-eagles', 'blue-lions', 'golden-deer', 'church', 'ashen-wolves'],
    extra: ['characters/', 'summary/teams/', 'reference/recruitment/', 'reference/learnsets/'] },
};

for (const key of Object.keys(games)) {
  const site = locations(key), rule = rules[key];
  const { pages } = JSON.parse(read(path.join(site.archive, 'content-inventory.json')));
  const urls = JSON.parse(read(path.join(site.archive, 'url-baseline.json'))).pages;
  const remaining = new Set(pages.map(p => p.route));
  assert.equal(remaining.size, rule.total);
  assert.equal(Object.keys(urls).length, rule.total + 1);
  const files = [];
  for (const file of readdirSync(site.pages, { recursive: true }).filter(f => /\.mdx?$/.test(f)).sort()) {
    const from = file.replaceAll('\\', '/');
    const route = pageName(from);
    assert(from.endsWith('.md') && remaining.delete(route) && urls[site.guide + route], '重复或未知地址 ' + from);
    const managed = rule.extra.includes(route) || (rule.groups.includes(from.split('/')[0]) && !from.endsWith('/index.md'));
    const to = managed ? from + 'x' : from;
    assert.equal(pageName(to), route);
    files.push({ route, from, to, managed, sha256LF: digest(read(path.join(site.pages, from))) });
  }
  assert.equal(remaining.size, 0, [...remaining].join(', '));
  const generated = files.filter(f => f.managed).length;
  assert.equal(generated, rule.generated);
  console.log(site.id, { generated, retained: files.length - generated });
  mkdirSync(site.output, { recursive: true });
  writeFileSync(path.join(site.output, 'file-baseline.json'), JSON.stringify({ id: site.id, files }, null, 2) + '\n');
}
