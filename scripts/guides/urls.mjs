import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { load } from 'cheerio';
import { games, locations, read } from './files.mjs';
import { guideRedirects } from '../guide-redirects.mjs';

export function published(site) {
  const pages = {};
  const redirects = {};
  const { anchors } = JSON.parse(read(path.join(site.archive, 'content-inventory.json')));
  for (const file of readdirSync(site.dist, { recursive: true }).filter(f => f.endsWith('.html')).sort()) {
    const url = site.hub + file.replaceAll('\\', '/').replace(/index\.html$/, '');
    const $ = load(read(path.join(site.dist, file)));
    const refresh = $('meta[http-equiv="refresh" i]').attr('content');
    if (refresh) {
      const dest = refresh.match(/url\s*=\s*(.+)$/i)?.[1];
      assert(dest, '无效跳转 ' + url);
      const target = new URL(dest, 'https://example.invalid' + url);
      redirects[url] = target.pathname + target.search + decodeURIComponent(target.hash);
      continue;
    }
    const main = $('main');
    assert.equal(main.length, 1, url);
    const headings = [], content = [], seen = new Set();
    let section = null;
    for (const node of main.find('[id],a[name]').addBack('[id]').toArray()) {
      for (const id of new Set([node.attribs.id, node.name === 'a' && node.attribs.name].filter(Boolean))) {
        assert(!seen.has(id), '同页重复书签 ' + url + '#' + id);
        seen.add(id);
        if (anchors[id] === url + '#' + id) section = id;
        if (/^h[1-6]$/.test(node.name)) {
          headings.push({ id, title: $(node).text().trim(), section: id === '_top' ? null : section });
        } else content.push(id);
      }
    }
    pages[url] = { title: main.find('h1').first().text().trim(), headings, content };
  }
  const expected = Object.fromEntries(Object.entries(guideRedirects()).filter(([from]) => from.startsWith(site.hub)));
  assert.deepEqual(redirects, expected, site.id + ' 跳转与配置不一致');
  for (const target of [...Object.values(anchors), ...Object.values(redirects)]) {
    const [page, id] = target.split('#');
    assert(pages[page] && (!id || pages[page].content.includes(id) || pages[page].headings.some(h => h.id === id)), target);
  }
  return { pages, redirects };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const key of Object.keys(games)) {
    const site = locations(key);
    const data = published(site);
    const pages = Object.values(data.pages);
    console.log(site.id, { pages: pages.length, headings: pages.flatMap(p => p.headings).length,
      content: pages.flatMap(p => p.content).length, redirects: data.redirects });
    mkdirSync(site.output, { recursive: true });
    writeFileSync(path.join(site.output, 'url-baseline.json'), JSON.stringify(data, null, 2) + '\n');
  }
}
