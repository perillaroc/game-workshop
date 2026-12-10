import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { guideRedirects } from './guide-redirects.mjs';

export const gamePath = '/games/octopath-traveler-0/';
const guide = gamePath + 'guide/';

export function inspectPublished(dist, legacy, differences) {
  const directory = path.join(dist, gamePath);
  const hub = load(readFileSync(path.join(directory, 'index.html'), 'utf8'));
  const origin = new URL(hub('link[rel="canonical"]').attr('href') ?? gamePath, 'https://workshop.invalid').origin;
  // Keep internal addresses host-independent and store fragments using HTML ids.
  function address(value, page) {
    const url = new URL(value, origin + page);
    return url.origin === origin ? url.pathname + url.search + decodeURIComponent(url.hash) : url.href;
  }
  const files = readdirSync(directory, { recursive: true }).map(file => file.replaceAll('\\', '/')).sort();
  const pages = {};
  const redirects = {};
  const routesByAnchor = new Map();
  const references = { mechanics: new Set(), equipment: new Set(), masteries: new Set() };
  const referencePrefixes = {
    mechanics: guide + 'basics/', equipment: guide + 'appendix/equipment/', masteries: guide + 'appendix/masteries/',
  };
  for (const file of files.filter(file => file.endsWith('.html'))) {
    const page = gamePath + file.replace(/(^|\/)index\.html$/, '$1');
    const $ = load(readFileSync(path.join(directory, file), 'utf8'));
    const refresh = $('meta[http-equiv="refresh" i]').attr('content');
    if (refresh !== undefined) {
      const target = refresh.match(/^\s*\d+(?:\.\d+)?\s*;\s*url\s*=\s*(.+)$/i)?.[1];
      if (!target) throw new Error(page + ' 的 HTML 重定向缺少目标');
      redirects[page] = address(target, page);
      continue;
    }
    const main = $('main');
    if (main.length !== 1) throw new Error(page + ' 缺少唯一的 main 正文');
    const headingAnchors = [];
    const contentAnchors = [];
    for (const el of main.find('[id], a[name]').addBack('[id]').toArray()) {
      const attrs = $(el).attr();
      const ids = new Set([attrs.id, el.name === 'a' && attrs.name].filter(Boolean));
      for (const id of ids) {
        const routes = routesByAnchor.get(id) ?? [];
        if (routes.includes(page)) differences.duplicate.push(page + '#' + id);
        routes.push(page);
        routesByAnchor.set(id, routes);
        (/^h[1-6]$/.test(el.name) ? headingAnchors : contentAnchors).push(id);
      }
    }
    pages[page] = { title: main.find('h1').first().text().trim(), headingAnchors, contentAnchors };
    for (const el of main.find('a[href]').toArray()) {
      const target = new URL($(el).attr('href'), origin + page);
      if (target.origin !== origin || target.pathname === page) continue;
      for (const [category, prefix] of Object.entries(referencePrefixes)) {
        if (target.pathname.startsWith(prefix)) references[category].add(address(target.href, page));
      }
    }
  }

  function checkTarget(source, href) {
    const [address, anchor] = href.split('#');
    const page = address.split('?')[0];
    if (!pages[page] || (anchor && !routesByAnchor.get(anchor)?.includes(page))) differences.missing.push(source + ' → ' + href);
  }
  const expectedRedirects = guideRedirects();
  for (const [from, target] of Object.entries(expectedRedirects)) {
    if (!from.startsWith(gamePath)) continue;
    if (!redirects[from]) differences.missing.push('旧跳转 ' + from);
    else if (redirects[from] !== target) differences.changed.push(from + ' → ' + redirects[from] + '（配置为 ' + target + '）');
  }
  for (const [from, target] of Object.entries(redirects)) {
    if (!expectedRedirects[from]) differences.added.push('未登记的跳转 ' + from);
    checkTarget(from, target);
  }
  for (const [alias, relative] of Object.entries(legacy)) {
    const target = guide + relative;
    checkTarget(alias, target);
    checkTarget('旧书签 ' + alias, target.split('#')[0] + '#' + alias);
  }
  const referenceLinks = {};
  for (const [category, targets] of Object.entries(references)) {
    referenceLinks[category] = [...targets].sort();
    for (const href of targets) checkTarget(category, href);
  }
  return { baseline: { scope: gamePath, pages, redirects }, routesByAnchor, referenceLinks };
}
