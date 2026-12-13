import { bucketCount, normalizeTerm, protectedTitle, shard } from '../../src/lib/azuma/terms.mjs';
import { pages, sections, locationOf, guide } from './catalog.mjs';

// A query fetches one small shard, even from the site-wide search box.
export const searchFiles = Array.from({ length: bucketCount }, (_, i) => 'public/guides/azuma/find/' + i + '.json');
export function splitSearch(bundles, lookup) {
  const maps = searchFiles.map(() => new Map());
  function add(term, href, title, context) {
    if (!term) return;
    const key = normalizeTerm(term);
    const map = maps[shard(key)];
    if (!map.has(key)) map.set(key, new Map());
    const matches = map.get(key);
    const path = href.slice(guide.length);
    if (!matches.has(path)) matches.set(path, [path, title, context]);
  }
  for (const p of pages) {
    const section = sections.find(g => p.file.startsWith(g.id + '/')).label;
    const label = protectedTitle(p.href) ? p.key + ' · 后期攻略' : p.title;
    const context = section + ' · ' + p.key;
    add(p.key, p.href, label, context);
    add(p.title, p.href, label, context);
    add(p.title.split(' · ')[0], p.href, label, context);
    if (/^T\d\d$/.test(p.key)) add(p.title.slice(4), p.href, label, context);
  }
  const personByKey = new Map(Object.values(bundles.party.roles).map(p => [p.key, p]));
  function byTag(word, tag, primary) {
    const page = pages[lookup[tag]];
    const main = page.key.startsWith('5.') && personByKey.has(page.key);
    const isTop = tag.startsWith('v2-');
    const title = isTop ? page.title : primary;
    add(word, page.href + (isTop ? '' : '#' + tag), title, isTop ? page.key + ' · 章节' : page.title);
    if (main) {
      const role = personByKey.get(page.key);
      const event = locationOf.get(role.visit);
      if (event) add(word, event.href, event.title, role.visit + ' · 相关事件');
      add(word, guide + 'teams/by-member/?member=' + encodeURIComponent(primary), primary + ' · 按人查队', '配队与轮换');
    }
  }
  for (const [tag, , names] of bundles.names.names) for (const word of names) byTag(word, tag, names[0]);
  for (const [word, tag] of bundles.names.direct) byTag(word, tag, word);
  return maps.map(map => Object.fromEntries([...map].map(([term, hits]) => [term, [...hits.values()]])));
}
