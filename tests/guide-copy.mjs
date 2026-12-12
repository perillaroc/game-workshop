import { cpSync, mkdirSync, mkdtempSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, locations, read, digest } from '../scripts/guides/files.mjs';
import { importSky, importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
import { skySnapshot } from '../scripts/guides/sky.mjs';

export function isolatedProject() {
  const parent = path.join(root, '.workshop-demo');
  mkdirSync(parent, { recursive: true });
  const base = mkdtempSync(path.join(parent, 'guides-'));
  for (const file of ['src', 'public', 'scripts', 'docs/migrations', 'package.json', 'astro.config.mjs', 'tsconfig.json']) {
    cpSync(path.join(root, file), path.join(base, file), { recursive: true });
  }
  symlinkSync(path.join(root, 'node_modules'), path.join(base, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  return base;
}

export function preview(base, key, data) {
  if (path.dirname(base) !== path.join(root, '.workshop-demo')) throw new Error('仅在隔离副本中替换');
  const site = locations(key, base);
  const { files } = JSON.parse(read(path.join(site.archive, 'file-baseline.json')));
  for (const page of data.managedPages) {
    const old = path.join(site.pages, page.from);
    if (files.find(f => f.from === page.from && f.managed)?.sha256LF !== digest(read(old))) throw new Error(old);
    writeFileSync(path.join(site.pages, page.to), page.text, { flag: 'wx' });
    unlinkSync(old);
  }
  writeFileSync(path.join(base, 'src/data', key + '-guide.json'), JSON.stringify(data, null, 2) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = isolatedProject();
  preview(base, 'sky', skySnapshot(importSky()));
  preview(base, 'houses', housesSnapshot(importHouses()));
  console.log(base);
}
