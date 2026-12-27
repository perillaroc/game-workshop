import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import { siteUrl } from './site-url.mjs';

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

// Keep only each page's anchors and unresolved fragments. In particular, a
// table with hundreds of links must not rescan the destination DOM per cell.
const pages = new Map();
const base = new URL('https://local.invalid');
const errors = [], fragments = [];
const site = siteUrl();
if (site) {
  const origin = new URL(site).origin;
  for (const [file, query, expected] of [
    ['sitemap-index.xml', 'sitemap > loc', origin + '/sitemap-0.xml'],
    ['sitemap-0.xml', 'url > loc', origin + '/'],
  ]) {
    if (!files.has(file)) {
      errors.push('Missing ' + file);
      continue;
    }
    const xml = load(await readFile(path.join(directory, file), 'utf8'), { xml: true });
    if (!xml(query).toArray().some(node => xml(node).text() === expected)) {
      errors.push(file + ' is missing ' + expected);
    }
  }
}
for (const file of files) {
  if (!file.endsWith('.html')) continue;
  const $ = load(await readFile(path.join(directory, file), 'utf8'));
  if (site && file === 'index.html' && $('link[rel="canonical"]').attr('href') !== new URL('/', site).href) {
    errors.push('Incorrect canonical URL on the home page');
  }
  const ids = new Set();
  for (const node of $('[id], a[name]')) {
    if (node.attribs.id) ids.add(node.attribs.id);
    if (node.attribs.name && node.name === 'a') ids.add(node.attribs.name);
  }
  pages.set(file, ids);
  const pageUrl = new URL('/' + file.replace(/(^|\/)index\.html$/, '$1'), base);
  for (const element of $('a[href], img[src], script[src], link[rel="stylesheet"][href], link[rel="icon"][href]')) {
    const value = element.attribs.href ?? element.attribs.src;
    const url = new URL(value, pageUrl);
    if (url.origin !== base.origin) continue;
    const pathname = decodeURIComponent(url.pathname).slice(1);
    const target = files.has(pathname) ? pathname : path.posix.join(pathname, 'index.html');
    if (!files.has(target)) errors.push(file + ' → ' + value);
    else if (url.hash && target.endsWith('.html')) {
      fragments.push({ file, target, value, id: decodeURIComponent(url.hash.slice(1)) });
    }
  }
}
for (const { file, target, value, id } of fragments) {
  if (id.toLowerCase() !== 'top' && !pages.get(target)?.has(id)) errors.push(file + ' → ' + value);
}
if (!files.has('404.html')) errors.push('dist/404.html is missing');
if (errors.length) throw new Error('Invalid build output:\n' + errors.join('\n'));
console.log('Checked links and resources across ' + pages.size + ' HTML pages.');
