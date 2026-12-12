import { cpSync, mkdirSync, mkdtempSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { root } from '../scripts/guides/files.mjs';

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
