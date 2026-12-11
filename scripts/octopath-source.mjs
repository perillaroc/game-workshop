import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const guide = '/games/octopath-traveler-0/guide/';
export const sectionId = id => 'section-' + id.replaceAll('.', '-');
export const cells = row => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim());
export const numberedLinks = text => Array.from(text.matchAll(/\[\[#(\d+(?:\.\d+)+)\s+([^\]|\n]+?)(?:\\?\|([^\]\n]+))?\]\]/g),
  ([, section, title, alias]) => ({ section, label: alias ?? title }));

export function headingParts(text) {
  const match = text.match(/^((?:附表\s+\d+(?:\.\d+)*|(?:\d+|A)(?:\.\d+)+|第[一二三四五六]+篇|卷末))\s+(.+)$/);
  return { id: match?.[1] ?? text, title: match?.[2] ?? text };
}

export function progressTable(lines, diff) {
  const marker = lines.findIndex(line => /\^party-progress\s*$/.test(line));
  if (marker < 0) {
    diff.missing.push('卷首 ^party-progress');
    return [];
  }
  let i = marker + 1;
  while (i < lines.length && !lines[i].trim()) i++;
  const progress = [];
  for (; i < lines.length && lines[i].startsWith('|'); i++) {
    const [period, entries] = cells(lines[i]);
    for (const link of numberedLinks(entries ?? '')) progress.push({ ...link, period, line: i + 1 });
  }
  return progress;
}

export function entryGroups(stage, body, headingLine) {
  const groups = new Map();
  let label = '阶段入口';
  body.forEach((line, i) => {
    label = line.match(/^(?:-\s+)?\*\*([^*]+)\*\*/)?.[1] ?? label;
    const links = numberedLinks(line).filter(link => link.section.startsWith(stage + '.') && link.section.split('.').length === 3);
    if (!links.length) return;
    const entries = groups.get(label) ?? [];
    for (const link of links) entries.push({ ...link, line: headingLine + i + 1 });
    groups.set(label, entries);
  });
  return Array.from(groups, ([label, entries]) => ({ label, entries }));
}

const wiki = /\[\[#([^\]|\n]+?)(?:\\?\|([^\]\n]+))?\]\]/g;

// Address ownership comes from the reviewed migration inventory. Always read the current text and line numbers.
export function indexBook(source, filename, inventory, baseline, directory) {
  const lines = source.split('\n');
  const manifest = new Map(inventory.sections.map(item => [item.id, item]));
  const sections = new Map();
  const intro = { id: '卷首', line: 0, href: guide + 'introduction/#party-progress', lines: [] };
  const parents = [];
  const liveAnchors = new Map();
  const generated = new Set(inventory.sections.filter(s => s.type === 'stage' || s.type === 'companion').map(s => s.href.split('#')[0]));
  const blocks = new Map();
  const publishedBlocks = new Map();
  for (const [page, data] of Object.entries(baseline.pages)) {
    for (const anchor of data.contentAnchors) {
      const routes = publishedBlocks.get(anchor) ?? [];
      routes.push(page);
      publishedBlocks.set(anchor, routes);
    }
  }
  function fail(part, message, line = part.line) {
    throw new Error(filename + ':' + Math.max(line, 1) + ' [' + part.id + '] ' + message);
  }
  function checkTarget(page, anchor, part, line, context = '') {
    if (!baseline.pages[page] || !page.startsWith(guide)) fail(part, context + '未登记的目标页面 ' + page, line);
    if (generated.has(page)) return;
    if (!liveAnchors.has(page)) {
      const target = path.join(directory, page.slice(guide.length).replace(/\/$/, ''));
      const file = ['.md', '.mdx', '/index.md', '/index.mdx'].map(s => target + s).find(f => existsSync(f));
      if (!file) fail(part, context + '目标页面不存在 ' + page, line);
      const anchors = new Set();
      for (const m of readFileSync(file, 'utf8').matchAll(/<a (?:id|name)="([^"]+)"|^\s*anchor:\s*([^\s]+)\s*$/gm)) anchors.add(m[1] ?? m[2]);
      liveAnchors.set(page, anchors);
    }
    if (!liveAnchors.get(page).has(anchor)) fail(part, context + '目标锚点不存在 ' + page + '#' + anchor, line);
  }
  let part = intro;
  lines.forEach((line, i) => {
    const heading = line.match(/^(#{2,6})[ \t]+(.+?)\s*$/);
    if (heading) {
      const { id, title } = headingParts(heading[2]);
      const level = heading[1].length;
      const old = manifest.get(id);
      part = { id, title, level, line: i + 1, lines: [] };
      if (sections.has(id)) fail(part, '重复编号，第一次出现在第 ' + sections.get(id).line + ' 行');
      if (!old) fail(part, '未登记的源章节，请核对覆盖清单和目标地址');
      if (old.parent !== parents[level - 1]) fail(part, '章节层级与清单不符，预期上级 ' + old.parent);
      Object.assign(part, { parent: old.parent, stage: old.stage, type: old.type, identity: old.identity, href: old.href });
      const [page, anchor] = part.href.split('#');
      if (!publishedBlocks.get(anchor)?.includes(page)) fail(part, '目标锚点未登记 ' + part.href);
      parents.length = level;
      parents[level] = id;
      sections.set(id, part);
    } else {
      part.lines.push(line);
    }
    const block = line.match(/(?:^|\s)\^([\w-]+)\s*$/)?.[1];
    if (block) {
      const pages = publishedBlocks.get(block);
      if (blocks.has(block) || pages?.length !== 1) fail(part, '重复或未登记的命名锚点 ^' + block, i + 1);
      blocks.set(block, { id: block, path: pages[0], section: part.id, line: i + 1 });
    }
  });
  function resolve(target, part, line, context = '') {
    const named = target.startsWith('^');
    if (named && blocks.has(target.slice(1))) return blocks.get(target.slice(1));
    const key = headingParts(target.trim()).id;
    const found = !named && sections.get(key);
    if (!found) fail(part, context + '未知 Wiki 目标 [[' + '#' + target + ']]' + (manifest.has(key) ? '，原地址 ' + manifest.get(key).href : ''), line);
    const [page, id] = found.href.split('#');
    return { id, path: page, section: key };
  }
  function links(text, part) {
    return Array.from(text.matchAll(wiki), ([, target, alias]) => ({
      ...resolve(target, part), label: alias ?? target, target,
    }));
  }
  function markdown(text, part, line = part.line) {
    const result = text.replace(wiki, (_, target, alias, offset) => {
      const rank = text.match(/^\|\s*(前排|后排)\s*\|/);
      const context = rank ? '开战表' + rank[1] + '第' + (text.slice(0, offset).split(/(?<!\\)\|/).length - 2) + '列，' : '';
      const entry = resolve(target, part, line, context);
      return '[' + (alias ?? target) + '](' + entry.path + '#' + encodeURIComponent(entry.id) + ')';
    });
    if (result.includes('[[') || result.includes(']]')) fail(part, '无法识别 Wiki 链接 ' + result, line);
    return result.replace(/(?:^|[ \t　])\^([\w-]+)[ \t]*$/gm, (_, id) => ' <a id="' + id + '"></a>');
  }
  // Report a broken actor link at its opening seat, even when the same page is also cited in earlier prose.
  for (const part of sections.values()) {
    if (part.type !== 'formation') continue;
    part.lines.forEach((text, i) => {
      if (!/^\|\s*(前排|后排)\s*\|/.test(text)) return;
      const [rank, ...slots] = cells(text);
      slots.forEach((slot, col) => {
        for (const [, target] of slot.matchAll(wiki)) {
          const where = '开战表' + rank + '第 ' + (col + 1) + ' 列，';
          const link = resolve(target, part, part.line + i + 1, where);
          checkTarget(link.path, link.id, part, part.line + i + 1, where);
        }
      });
    });
  }
  for (const old of manifest.values()) {
    if (!sections.has(old.id)) fail(old, '清单中的章节已缺失，原地址 ' + old.href + '。请核对删除或迁移映射');
  }
  for (const part of sections.values()) checkTarget(...part.href.split('#'), part, part.line);
  for (const block of blocks.values()) checkTarget(block.path, block.id, sections.get(block.section) ?? intro);
  for (const section of [intro, ...sections.values()]) {
    section.body = section.lines.join('\n').trim();
    section.markdown = section.lines.map((line, i) => markdown(line, section, section.line + i + 1)).join('\n').trim();
  }
  const anchors = Object.fromEntries([...blocks].map(([id, block]) => [id, {
    section: block.section, line: block.line, href: block.path + '#' + id,
  }]));
  return { sections, intro, anchors, lines, links, markdown, fail };
}
