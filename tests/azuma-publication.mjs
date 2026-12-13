import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { load } from 'cheerio';
import { docFile, guide, hub, pages, routes, v2 } from '../scripts/azuma/catalog.mjs';
import { normalizeTerm, shard } from '../src/lib/azuma/terms.mjs';
import { syncAzuma } from '../scripts/azuma/import.mjs';

const read = p => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const data = p => JSON.parse(read('dist/guides/azuma/data/' + p + '.json'));
const choices = JSON.parse(read('src/data/azuma/choices.json'));
const { manifest } = syncAzuma({ mode: 'snapshot' });
const root = load(read('dist' + hub + 'index.html'));
assert.equal(root('.az-groups a').length, 380);
assert.deepEqual(root('.az-groups a').toArray().map(n => n.attribs.href), pages.map(r=>r.href));
assert.equal(root('a[href*="/spoilers/"]').length, 0);
const controls = new Set(), published = new Set(), ids = new Set();
const numbers = { links:0, cross:0, tables:0, details:0, sources:0, figures:0, narrow:0, reverse:0 };
const text = el => el.text().replace(/\s+/gu, '');
for (const r of routes) {
  const raw = read('dist' + r.href + 'index.html');
  const $ = load(raw);
  const body = $('.az-article');
  const original = load(r.spoiler ? choices.html : read(docFile(r)).split('\n---\n')[1], null, false);
  const source = r.spoiler ? original.root() : original('.az-article');
  assert.equal(body.length, 1, r.key);
  assert.equal($('h1').length, 1, r.key);
  assert.equal(text(body), text(source), r.key + ' 正文内容变化');
  const tags = $('[id]').toArray().map(node => node.attribs.id);
  assert.equal(tags.length, new Set(tags).size, 'ID 重复 ' + r.key);
  for (const tag of v2.chapters[r.key].anchors) {
    assert(tags.includes(tag), r.key + ' 锚点丢失 ' + tag);
    if (!r.spoiler) ids.add(tag);
  }
  assert.deepEqual(body.find('a[href]').toArray().map(n => n.attribs.href),
    source.find('a[href]').toArray().map(n => n.attribs.href), r.key + ' 链接或顺序变化');
  const metrics = {
    links: body.find('a[href]:not(.source):not([data-az-cross])').length, cross: body.find('.other-book').length,
    tables: body.find('table').length, details: body.find('details').length, sources: body.find('a.source').length,
    figures: body.find('figure img').length, narrow: body.find('.mini-fig').length,
    reverse: body.find('a[data-az-cross]').length,
  };
  assert.deepEqual(body.find('img').toArray().map(n => n.attribs.alt), source.find('img').toArray().map(n => n.attribs.alt), r.key);
  for (const img of body.find('img')) {
    assert(img.attribs.src.startsWith('/guides/azuma/' + (r.spoiler ? 'choices/' : 'figures/')));
    assert(img.attribs.alt && existsSync('dist' + img.attribs.src));
  }
  if (r.spoiler) {
    assert.equal($('html').attr('data-pagefind-ignore'), 'all');
    assert.equal($('meta[name=robots]').attr('content'), 'noindex');
    assert.equal($('#az-choice-gate[open]').length, 0);
    for (const [k,v] of Object.entries(manifest.choices)) assert.equal(metrics[k] ?? 0, v, k);
    continue;
  }
  published.add(r.href);
  assert(!raw.includes('/guides/azuma/choices/') && !raw.includes('同伴的生死'), '主册泄露另册 ' + r.key);
  assert.equal(body.find('.other-book').toArray().filter(n => $(n).text() !== '查看选择结果〔剧透〕').length, 0, r.key);
  assert.equal($('meta[data-pagefind-filter="game[content]"]').attr('content'), manifest.gameId);
  assert.equal(body.find('h2,h3').length, $('starlight-toc a[href^="#sec-"]').length, r.key + ' 页内目录缺失');
  for (const n of body.find('[data-check]')) {
    const key = n.attribs['data-check'];
    assert(!key.startsWith('line-') && !controls.has(key), '勾选项冲突 ' + key);
    controls.add(key);
  }
  for (const name in numbers) numbers[name] += metrics[name];
}
for (const [key, n] of Object.entries(manifest.main)) assert.equal(numbers[key], n, key);
assert.equal(numbers.links, 37816);
assert.equal(numbers.tables, 1732);
assert.equal(numbers.figures, 319);
assert.equal(numbers.cross, 10);
assert.equal(ids.size, 9661);
assert.equal(controls.size, 910);
assert.deepEqual(controls, new Set(data('checks').items.map(([key])=>key)));

const { names, direct } = data('names');
const targets = data('targets');
assert.equal(names.length, 1291);
assert.equal(direct.length, 3200);
assert.equal(Object.keys(targets.lookup).length, ids.size);
const byTerm = new Map();
for (const file of readdirSync('dist/guides/azuma/find')) {
  const terms = JSON.parse(read('dist/guides/azuma/find/' + file));
  for (const [k, matches] of Object.entries(terms)) {
    assert.equal(shard(k) + '.json', file);
    assert(!byTerm.has(k));
    byTerm.set(k, matches);
    for (const [part] of matches) {
      const u = new URL(guide + part, 'https://local.invalid');
      assert(published.has(u.pathname), part);
      if (u.hash) assert.equal(targets.items[targets.lookup[u.hash.slice(1)]][1], u.pathname, part);
    }
  }
}
function leadsTo(word, tag) {
  assert(ids.has(tag), word + ' ' + tag);
  const href = targets.items[targets.lookup[tag]][1];
  const path = href.slice(guide.length) + (tag.startsWith('v2-') ? '' : '#' + tag);
  assert(byTerm.get(normalizeTerm(word))?.some(([url]) => path === url), word + ' 无直达 ' + tag);
}
for (const [tag, alias, words] of names) {
  assert(ids.has(alias), alias);
  for (const word of words) leadsTo(word, tag);
}
for (const [word, tag] of direct) leadsTo(word, tag);
const sitemaps = readdirSync('dist').filter(x => x.startsWith('sitemap') && x.endsWith('.xml'));
if (sitemaps.length) {
  const found = [];
  for (const file of sitemaps) {
    const xml = read('dist/' + file);
    assert(!xml.includes(hub + 'spoilers/'), '剧透页进入站点地图');
    const $ = load(xml, { xml: true });
    for (const loc of $('url > loc')) {
      const pathname = new URL($(loc).text()).pathname;
      if (pathname.startsWith(hub)) found.push(pathname);
    }
  }
  assert.deepEqual(found.sort(), [hub, ...pages.map(r=>r.href)].sort(), '站点地图中的公开网址需与路由表逐一对应');
  console.log('龙之天地 · 站点地图与 '+found.length+' 个公开网址一致。');
}
console.log('龙之天地 · 逐页正文、目录与索引通过', numbers, byTerm.size, '个检索词');
