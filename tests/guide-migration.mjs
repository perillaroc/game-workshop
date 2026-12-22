import assert from 'node:assert/strict';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { read, digest, locations, reviewedGuide } from '../scripts/guides/files.mjs';
import { published } from '../scripts/guides/urls.mjs';
import { checkPageSet } from './guide-supplements.mjs';

for (const key of process.argv.slice(2)) {
  const site = locations(key, process.env.GUIDE_PROJECT);
  const baseline = name => JSON.parse(read(path.join(site.archive, name + '-baseline.json')));
  const { files, pages } = reviewedGuide(site);
  const active = key==='houses' ? JSON.parse(read(path.resolve(site.dist,'../../../src/data/houses-guide.json'))).panels.characters.rows.filter(r=>r.builds) : [];
  const before = baseline('url');
  const after = published(site);
  checkPageSet(site,after.pages,before.pages,true);
  assert.deepEqual(after.redirects, before.redirects);
  for (const { managed, from, to, route, sha256LF } of files) {
    const page = path.join(site.pages, to);
    assert(existsSync(page), page);
    if (managed) assert(!existsSync(path.join(site.pages, from)), route);
    else assert.equal(digest(read(page)), sha256LF, route);
  }
  for (const [url, old] of Object.entries(before.pages)) {
    const page = after.pages[url];
    const reviewed = pages.find(p => site.guide+p.route === url);
    const row = active.find(r=>r.url.split('#')[0]===url);
    const title = row ? row.name+' · 培养路线' : reviewed?.meta?.title ?? old.title;
    assert.equal(page.title, title, url);
    for (const h of old.headings) assert.deepEqual(page.headings.find(x => x.id === h.id), h.id === '_top' ? {...h,title} : h, url + '#' + h.id);
    for (const id of old.content) assert(page.content.includes(id), url + '#' + id);
  }
  console.log(key, files.filter(f => f.managed).length, 'generated,', files.filter(f => !f.managed).length, 'retained,',
    Object.keys(after.pages).length, 'published paths, original bookmarks and redirects OK');
}
