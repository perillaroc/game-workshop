import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';

const directory = path.resolve('dist');
const files = new Set();
async function collect(relativeDirectory) {
  for (const entry of await readdir(path.join(directory, relativeDirectory), { withFileTypes: true })) {
    const file = path.posix.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) await collect(file);
    else files.add(file);
  }
}
await collect('');

const pages = new Map();
for (const file of files) {
  if (file.endsWith('.html')) pages.set(file, load(await readFile(path.join(directory, file), 'utf8')));
}
const base = new URL('https://local.invalid');
const errors = [];
for (const [file, $] of pages) {
  const pageUrl = new URL('/' + file.replace(/(^|\/)index\.html$/, '$1'), base);
  const refs = $('a[href], img[src], script[src], link[rel="stylesheet"][href], link[rel="icon"][href]');
  for (const element of refs) {
    const value = $(element).attr('href') ?? $(element).attr('src');
    const url = new URL(value, pageUrl);
    if (url.origin !== base.origin) continue;
    const pathname = decodeURIComponent(url.pathname).slice(1);
    const target = files.has(pathname) ? pathname : path.posix.join(pathname, 'index.html');
    if (!files.has(target)) {
      errors.push(file + ' → ' + value);
      continue;
    }
    if (url.hash && pages.has(target)) {
      const id = decodeURIComponent(url.hash.slice(1));
      const dest = pages.get(target);
      if (id.toLowerCase() !== 'top' && !dest('[id], a[name]').toArray().some(el => dest(el).attr('id') === id || dest(el).attr('name') === id)) {
        errors.push(file + ' → ' + value);
      }
    }
  }
}
if (!files.has('404.html')) errors.push('dist/404.html is missing');
if (errors.length) throw new Error('Invalid build output:\n' + errors.join('\n'));
console.log('Checked links and resources across ' + pages.size + ' HTML pages.');
