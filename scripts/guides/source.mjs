import { anchorPattern, cells, digest, locations, read, reviewedGuide } from './files.mjs';

import { readBuilds } from './builds.mjs';

// The reviewed catalogue identifies boundaries and supported table formats, never line offsets.
export function importBook(site, file = site.source) {
  const { pages: catalogue, anchors, files, publishedBuilds } = reviewedGuide(site);
  const source = read(file);
  const fail = (line, message) => { throw new Error(`${file}:${line} ${message}`); };
  const originalLines = source.trimEnd().split('\n');
  const { builds, lines } = site.key === 'houses' ? readBuilds(originalLines,anchors,fail) : { lines:originalLines };
  if (site.key === 'houses') {
    if (!publishedBuilds || !Object.keys(publishedBuilds).length) fail(1,'缺少已发布的培养路线清单');
    for (const [person, ids] of Object.entries(publishedBuilds)) {
      const data=builds[person];
      const missing=ids.filter(id=>!data?.routes.some(route=>route.id===id));
      if (missing.length) fail(data?.line ?? 1,'缺少已发布路线 '+person+' '+missing.join(', '));
    }
    for (const [person, data] of Object.entries(builds)) {
      for (const route of data.routes) {
        if (!publishedBuilds[person]?.includes(route.id)) fail(route.line,'未登记路线 '+person+' '+route.id);
      }
    }
  }
  const found = new Map();
  for (const [i, line] of lines.entries()) {
    const id = line.trim().match(anchorPattern)?.[1];
    if (id) {
      if (found.has(id)) fail(i + 1, '锚点重复 #' + id);
      if (!Object.hasOwn(anchors, id)) fail(i + 1, '未登记锚点 #' + id);
      found.set(id, i + 1);
    } else if (/[<{]/.test(line) && !/^<\/?details>$|^<summary>[^<]*<\/summary>$/.test(line)) {
      fail(i + 1, '无法解析的标记 ' + line.slice(0, 40));
    }
  }
  for (const section of catalogue.flatMap(p => p.sections)) {
    if (section.anchor && !found.has(section.anchor)) fail(section.line, '缺少锚点 #' + section.anchor);
  }

  const entries = catalogue.filter(p => p.line);
  const start = page => page.entry ? found.get(page.entry) : 1;
  const pages = {}, index = {};
  for (const [j, item] of entries.entries()) {
    const url = site.guide + item.route;
    const first = start(item);
    const last = entries[j + 1] ? start(entries[j + 1]) - 1 : lines.length;
    const output = files.find(f => f.route === item.route);
    if (!output || first > last) fail(first, '章节顺序异常 ' + url);
    const page = { ...output, meta: item.meta, entry: item.entry, url, line: first, sections: [] };
    pages[item.route] = page;
    let anchor, section, level, table;
    const body = [];
    for (let number = first; number <= last; number++) {
      if (!lines[number-1] && originalLines[number-1]) continue;
      const raw = lines[number - 1].trimEnd();
      const id = raw.match(anchorPattern)?.[1];
      if (id) {
        if (anchor || anchors[id] !== url + '#' + id) fail(number, '锚点位置异常 #' + id);
        anchor = id;
        if (number !== first) body.push(raw);
        continue;
      }
      const heading = raw.match(/^(#+) (.+)$/);
      if (heading) {
        const title = heading[2];
        const href = anchor ? anchors[anchor] : section?.url ?? url;
        section = { title, anchor, url: href, line: number, lines: [], tables: [], links: [], sources: [] };
        page.sections.push(section);
        if (anchor) index[anchor] = section;
        anchor = undefined;
        table = undefined;
        if (!level) {
          level = heading[1].length;
          if (title !== item.meta.title) fail(number, '页标题与目录不符 ' + title);
          continue;
        }
        if (heading[1].length <= level) fail(number, '未登记的章节 ' + title);
      }
      if (!section) {
        if (raw) fail(number, '标题缺失');
        continue;
      }
      const at = { line: number, url: section.url };
      const mapped = raw.replace(/\]\(#([^)]+)\)/g, (_, target) => {
        if (!found.has(target)) fail(number, '无效引用 #' + target);
        const href = anchors[target];
        section.links.push({ ...at, target, href });
        return '](' + (href.startsWith(url + '#') ? '#' + target : href) + ')';
      });
      for (const [, href] of raw.matchAll(/\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)\)/g)) {
        section.sources.push({ ...at, href });
      }
      body.push(heading ? mapped.slice(level - 1) : mapped);
      if (!heading && raw) section.lines.push({ ...at, raw });
      if (!raw.startsWith('|')) { table = undefined; continue; }
      const row = cells(raw);
      if (!raw.endsWith('|')) fail(number, '表格缺少结束符');
      if (!table) {
        table = { ...at, header: row, rows: [] };
        section.tables.push(table);
      } else {
        if (row.length !== table.header.length) fail(number, '表格错列 ' + raw.slice(0, 32));
        if (number === table.line + 1) {
          if (!row.every(s => /^:?-+:?$/.test(s))) fail(number, '表格分隔行无效');
        } else table.rows.push({ ...at, cells: row });
      }
    }
    const expected = item.sections.flatMap(s => s.tables);
    const tables = page.sections.flatMap(s => s.tables);
    for (const [i, t] of tables.entries()) {
      if (!t.rows.length || JSON.stringify(t.header) !== JSON.stringify(expected[i]?.header)) {
        fail(t.line, '空表或未识别的表头 ' + t.header.join(' | '));
      }
    }
    if (expected.length !== tables.length) fail(first, '表格数量变化 ' + url);
    const order = list => list.map(s => s.anchor).filter(Boolean).join('/');
    if (anchor || order(page.sections) !== order(item.sections)) fail(first, '锚点顺序变化 ' + url);
    page.body = body.join('\n').trim();
    const original = [...(item.entry ? [lines[first - 1]] : []), ...body];
    if (!page.managed && digest(original.map(x => x.trim()).filter(Boolean).join('\n')) !== item.bodyHash) {
      fail(first, '保留页有差异，需核对手写正文和迁移清单 ' + page.from);
    }
  }
  return { site, pages, anchors, index, fail, builds, sha256LF: digest(source) };
}

export const importSky = (file, base) => importBook(locations('sky', base), file);
export const importHouses = (file, base) => importBook(locations('houses', base), file);
