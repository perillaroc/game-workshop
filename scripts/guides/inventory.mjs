// Run on the original Markdown tree before replacing any pages. Never write the archive.
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { games, locations, read, digest, pageName, anchorPattern, cells } from './files.mjs';

const linesOf = text => text.trimEnd().split('\n');
const clean = lines => lines.map(line => line.trim()).filter(Boolean);
const count = (pages, name) => pages.reduce((n, p) => n + p.sections.reduce((m, s) => m + s[name].length, 0), 0);

function inventory(site) {
  const source = read(site.source);
  const lines = linesOf(source);
  const anchors = {};
  const pages = [];
  const originals = new Map();
  for (const file of readdirSync(site.pages, { recursive: true }).filter(f => f.endsWith('.md')).sort()) {
    const route = pageName(file);
    const [, header, body] = read(path.join(site.pages, file)).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const meta = parse(header);
    const ids = [...body.matchAll(/<a id="([^"]+)"><\/a>/g)].map(m => m[1]);
    for (const id of ids) {
      assert(!Object.hasOwn(anchors, id), '重复页面锚点 ' + id);
      anchors[id] = site.guide + route + '#' + id;
    }
    const start = route === 'introduction/' ? 0 : lines.findIndex(line => line === '<a id="' + ids[0] + '"></a>');
    if (start < 0) assert(site.key === 'houses' && route === 'summary/', '页面缺少源章节 ' + route);
    originals.set(route, clean(linesOf(body)));
    pages.push({ route, meta, entry: ids[0] ?? null, line: start + 1, sections: [] });
  }
  pages.sort((a, b) => a.line - b.line);
  const found = new Set();
  for (const [index, page] of pages.entries()) {
    const body = originals.get(page.route);
    const expected = [];
    if (page.line) {
      const end = (pages[index + 1]?.line ?? lines.length + 1) - 1;
      let section, level, anchor;
      for (let i = page.line - 1; i < end; i++) {
        const raw = lines[i].trim();
        if (!raw) continue;
        const id = raw.match(anchorPattern)?.[1];
        if (id) {
          assert(!found.has(id) && anchors[id] === site.guide + page.route + '#' + id, '锚点错位 ' + id);
          found.add(id);
          anchor = id;
        }
        const heading = raw.match(/^(#+) (.+)$/);
        if (heading) {
          section = { line: i + 1, level: heading[1].length, title: heading[2], anchor: anchor ?? null,
            tables: [], links: [], sources: [], folds: [] };
          page.sections.push(section);
          anchor = undefined;
          if (!level) {
            level = section.level;
            assert.equal(section.title, page.meta.title, '页面标题 ' + page.route);
            continue;
          }
        }
        if (raw.startsWith('|') && /^\|[ :|-]+\|\s*$/.test(lines[i + 1])) {
          let through = i + 2;
          while (lines[through]?.startsWith('|')) through++;
          section.tables.push({ line: i + 1, header: cells(raw), rows: through - i - 2 });
        }
        if (raw.startsWith('<summary>')) section.folds.push({ line: i + 1, text: raw });
        for (const [, url] of raw.matchAll(/\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)\)/g)) {
          section.sources.push({ line: i + 1, url });
        }
        const mapped = raw.replace(/\]\(#([^)]+)\)/g, (_, target) => {
          const to = anchors[target];
          assert(to, site.source + ':' + (i + 1) + ' 未知引用 ' + target);
          section.links.push({ line: i + 1, target });
          return '](' + (to.startsWith(site.guide + page.route + '#') ? '#' + target : to) + ')';
        });
        expected.push(heading ? mapped.slice(level - 1) : mapped);
      }
    }
    // Only the group overviews append navigation. All remaining text must match in order.
    for (const [i, line] of expected.entries()) assert.equal(body[i], line, page.route + ' 正文第 ' + (i + 1) + ' 行');
    const extra = body.slice(expected.length);
    for (const item of extra) assert(item.startsWith('- [') && item.includes('](' + site.guide), '未识别的附加内容 ' + item);
    if (extra.length) page.directory = extra;
    page.bodyHash = digest(expected.join('\n'));
  }
  assert.equal(found.size, Object.keys(anchors).length);
  const totals = { pages: pages.length, headings: pages.flatMap(p => p.sections).length, anchors: found.size,
    links: count(pages, 'links'), tables: count(pages, 'tables'), sources: count(pages, 'sources'), folds: count(pages, 'folds') };
  console.log(site.id, totals);
  assert.equal(totals.sources, source.split('](http').length - 1);
  return { id: site.id, sha256LF: digest(source), totals, anchors, pages };
}

for (const key of Object.keys(games)) {
  const site = locations(key);
  const data = inventory(site);
  mkdirSync(site.output, { recursive: true });
  writeFileSync(path.join(site.output, 'content-inventory.json'), JSON.stringify(data, null, 2) + '\n');
}
