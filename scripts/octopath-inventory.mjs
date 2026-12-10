import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gamePath, inspectPublished } from './octopath-published-urls.mjs';

// The reviewed third-edition checklist. 1.4.5 and 1.7.5 are story notes.
const stagePlan = {
  '1.1': ['prologue', [1, 2]], '1.2': ['six-to-eight', [1, 2, 3]],
  '1.3': ['opening-stories', [1, 2, 3, 4, 5]], '1.4': ['master-of-all', [1, 2, 3, 4]],
  '1.5': ['bestower-stories', [1, 2, 3, 4, 5, 6, 7, 8, 9]], '1.6': ['bestower-of-all-early', [1, 2, 3, 4]],
  '1.7': ['finale', [1, 2, 3, 4, 6]], '1.8': ['postgame', [1, 2, 3, 4]],
};
const read = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const cells = row => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim());
const numberedLinks = text => Array.from(text.matchAll(/\[\[#(\d+(?:\.\d+)+)\s+([^\]|\n]+?)(?:\\?\|([^\]\n]+))?\]\]/g),
  ([, section, title, alias]) => ({ section, label: alias ?? title }));

function compare(scope, expected, actual, diff) {
  const seen = new Set();
  for (const id of actual) {
    if (seen.has(id)) diff.duplicate.push(scope + ' ' + id);
    if (!expected.includes(id)) diff.added.push(scope + ' ' + id);
    seen.add(id);
  }
  for (const id of expected) if (!seen.has(id)) diff.missing.push(scope + ' ' + id);
}

function progressTable(lines, diff) {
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

function entryGroups(stage, body, headingLine) {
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

function sectionType(id, title, depth, stage, tables) {
  if (depth === 2) return 'part';
  if (id.startsWith('附表 ')) return id === '附表 1.4' ? 'prebattle-variants' : 'pair-index';
  if (stage) {
    if (depth === 3) return 'stage';
    if (tables.length) return 'formation';
    if (depth === 4) return 'note';
    if (title.startsWith('搭档详解')) return 'pair-guide';
    if (title.startsWith('逐人配装')) return 'loadout';
  }
  if (id === '5.0') return 'companion-index';
  if (/^5\.\d+$/.test(id)) return 'companion';
  if (/^5\.\d+\.\d+$/.test(id)) return 'training-section';
  if (/^4\.\d+$/.test(id) && id !== '4.1') return 'protagonist-job';
  return depth === 3 ? 'chapter' : 'reference-section';
}

function recordOpeningRows(body, i, heading, id, starts, diff) {
  for (const [offset, rank] of [[2, '前排'], [3, '后排']]) {
    const [label, ...slots] = cells(body[i + offset] ?? '');
    const location = id + ' 第 ' + (heading + i + offset + 1) + ' 行';
    if (label !== rank || slots.length !== 4) {
      diff.changed.push(location + ' 缺少' + rank + '四列');
      continue;
    }
    for (const slot of slots) {
      if (slot === '空' || slot === '空位') continue;
      const links = numberedLinks(slot);
      if (links.length !== 1 || !/^[45]\.\d+$/.test(links[0].section)) {
        diff.changed.push(location + ' 无法识别队员 ' + slot);
        continue;
      }
      const member = links[0].section;
      const formations = starts.get(member) ?? new Set();
      if (formations.has(id)) diff.duplicate.push(location + ' 队员 ' + member);
      formations.add(id);
      starts.set(member, formations);
    }
  }
}

function scanSections(lines, site, diff) {
  const headings = [];
  lines.forEach((line, i) => {
    const heading = line.match(/^(#{2,6})[ \t]+(.+?)\s*$/);
    if (heading) headings.push({ depth: heading[1].length, text: heading[2], line: i + 1 });
  });
  const seen = new Map();
  const starts = new Map(); // Only occupants of the two opening rows count as deployed.
  const parents = [];
  const sections = headings.map((h, index) => {
    const parsed = h.text.match(/^((?:附表\s+\d+(?:\.\d+)*|(?:\d+|A)(?:\.\d+)+|第[一二三四五六]+篇|卷末))\s+(.+)$/);
    const id = parsed?.[1] ?? h.text;
    const title = parsed?.[2] ?? h.text;
    const stage = id.match(/^(1\.[1-9]\d*)(?:\.|$)/)?.[1];
    const body = lines.slice(h.line, (headings[index + 1]?.line ?? lines.length + 1) - 1);
    const tables = [];
    body.forEach((line, i) => { if (/^\|\s*开战站位\s*\|/.test(line)) tables.push(i); });
    const slug = /^(?:\d+|A)\./.test(id) ? id : h.text;
    const anchor = 'section-' + slug.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    const routes = site.routesByAnchor.get(anchor) ?? [];
    if (!routes.length) diff.missing.push(h.line + ' 行 ' + id + ' 对应的公开锚点 #' + anchor);
    if (routes.length > 1) diff.duplicate.push(h.line + ' 行 ' + id + ' 的锚点位于 ' + routes.join('、'));
    if (seen.has(id)) diff.duplicate.push('原稿 ' + id + ' 位于 ' + seen.get(id) + '、' + h.line + ' 行');
    seen.set(id, h.line);
    parents.length = h.depth;
    const type = sectionType(id, title, h.depth, stage, tables);
    if (stage && type === 'reference-section') diff.changed.push('未识别的配队小节 ' + id + ' 位于第 ' + h.line + ' 行');
    const record = { id, title, type, parent: parents[h.depth - 1], stage, line: h.line, href: routes.length === 1 ? routes[0] + '#' + anchor : null };
    parents[h.depth] = id;
    if (type === 'stage') record.entryGroups = entryGroups(id, body, h.line);
    if (type === 'companion' || type === 'protagonist-job') record.identity = routes[0]?.split('/').at(-2);

    if (tables.length) {
      record.tableLines = tables.map(i => h.line + i + 1);
      for (const i of tables) recordOpeningRows(body, i, h.line, id, starts, diff);
    }
    if (type === 'training-section' && id.endsWith('.3')) {
      const kinds = [];
      if (body.some(line => /^-\s+\*\*/.test(line))) kinds.push('list');
      if (body.some(line => /^\|\s*:?-{3,}/.test(line))) kinds.push('table');
      record.skillFormat = kinds.join('+');
      if (kinds.length !== 1) diff.changed.push(id + ' 第 ' + h.line + ' 行，战技格式为 ' + (record.skillFormat || '未知'));
    }
    if (type === 'prebattle-variants') {
      record.variants = [];
      body.forEach((line, i) => {
        if (!line.startsWith('|') || !numberedLinks(line).length) return;
        const [pair, references, condition] = cells(line);
        record.variants.push({ pair, references: numberedLinks(references), condition, line: h.line + i + 1 });
      });
    }
    return record;
  });
  return { sections, starts };
}

function scanBook(text, site, diff) {
  const lines = text.split('\n');
  const progress = progressTable(lines, diff);
  const { sections, starts } = scanSections(lines, site, diff);
  const byType = type => sections.filter(entry => entry.type === type);
  const stages = byType('stage');
  const companions = byType('companion');
  const jobs = byType('protagonist-job');
  const actors = [...companions, ...jobs];
  for (const member of starts.keys()) if (!actors.some(actor => actor.id === member)) diff.missing.push('站位引用的角色或职业 ' + member);
  for (const actor of actors) {
    actor.openingFormations = [...(starts.get(actor.id) ?? [])];
    if (!actor.href) continue;
    const page = actor.href.split('#')[0];
    const dir = actor.type === 'companion' ? 'characters/' : 'protagonist/';
    const title = site.baseline.pages[page].title.replace(/^\d+(?:\.\d+)+\s+/, '');
    if (!page.startsWith(gamePath + 'guide/' + dir) || title !== actor.title) diff.changed.push(actor.id + ' ' + actor.title + ' → ' + page + ' ' + title);
  }
  compare('卷首进度', Object.keys(stagePlan), progress.map(p => p.section), diff);
  compare('阶段章节', Object.keys(stagePlan), stages.map(s => s.id), diff);
  compare('同伴', Array.from({ length: 35 }, (_, i) => '5.' + (i + 1)), companions.map(s => s.id), diff);
  compare('主角职业', Array.from({ length: 8 }, (_, i) => '4.' + (i + 2)), jobs.map(s => s.id), diff);
  compare('同伴目录', ['5.0'], byType('companion-index').map(s => s.id), diff);
  compare('搭档索引', ['附表 1', '附表 1.1', '附表 1.2', '附表 1.3'], byType('pair-index').map(s => s.id), diff);
  compare('战前变阵', ['附表 1.4'], byType('prebattle-variants').map(s => s.id), diff);
  for (const entries of [stages, companions, jobs]) {
    const pages = entries.filter(e => e.href).map(e => e.href.split('#')[0]);
    compare('目标页', [...new Set(pages)], pages, diff);
  }
  for (const actor of companions) {
    compare('培养小节', Array.from({ length: 6 }, (_, i) => actor.id + '.' + (i + 1)), sections.filter(s => s.parent === actor.id).map(s => s.id), diff);
  }
  const coverage = Object.entries(stagePlan).map(([id, [slug, suffixes]]) => {
    const chapter = stages.find(s => s.id === id);
    const expected = suffixes.map(n => id + '.' + n);
    const inStage = sections.filter(s => s.stage === id);
    const actual = inStage.flatMap(s => (s.tableLines ?? []).map(() => s.id));
    compare('开战表', expected, actual, diff);
    const linked = (chapter?.entryGroups ?? []).flatMap(group => group.entries.map(e => e.section));
    compare('选队入口', inStage.filter(s => s.parent === id).map(s => s.id), [...new Set(linked)], diff);
    const page = gamePath + 'guide/teams/' + slug + '/';
    if (chapter && chapter.href?.split('#')[0] !== page) diff.changed.push(id + ' 应指向 ' + page + '，实际为 ' + chapter.href);
    return { section: id, expected: expected.length, counted: actual.length, formations: actual };
  });
  compare('说明小节', ['1.4.5', '1.7.5'], byType('note').map(s => s.id), diff);
  const counts = {
    stages: stages.length, formations: sections.reduce((sum, s) => sum + (s.tableLines?.length ?? 0), 0),
    pairGuides: byType('pair-guide').length, loadouts: byType('loadout').length, jobs: jobs.length,
    companions: companions.length, deployedCompanions: companions.filter(s => s.openingFormations.length).length,
    skillLists: sections.filter(s => s.skillFormat === 'list').length, skillTables: sections.filter(s => s.skillFormat === 'table').length,
  };
  for (const [key, expected] of Object.entries({ pairGuides: 19, loadouts: 7, deployedCompanions: 30, skillLists: 15, skillTables: 20 })) {
    if (counts[key] !== expected) diff.changed.push(key + ' 预期 ' + expected + '，实际 ' + counts[key]);
  }
  return { counts, coverage, progress, sections, referenceLinks: site.referenceLinks, differences: diff };
}

function run() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const manuscript = process.env.OCTOPATH_GUIDE_SOURCE ?? path.resolve(root, '../../games/Octopath Traveler 0/歧路旅人0 角色培养与队伍攻略.md');
  const output = path.resolve(root, process.argv[2] ?? '.workshop-demo/octopath-inventory');
  const text = read(manuscript);
  const source = { file: path.basename(manuscript), edition: text.split('\n').find(line => /版\s*·/.test(line))?.trim(),
    sha256LF: createHash('sha256').update(text).digest('hex') };
  const differences = { missing: [], duplicate: [], added: [], changed: [] };
  const legacy = JSON.parse(read(path.join(root, 'docs/migrations/octopath-traveler-0-anchors.json')));
  const site = inspectPublished(path.join(root, 'dist'), legacy, differences);
  const inventory = { source, ...scanBook(text, site, differences) };
  for (const row of inventory.coverage) console.log(row.section + ' 开战表 ' + row.counted + ' / ' + row.expected);
  if (Object.values(differences).some(list => list.length)) {
    console.error(JSON.stringify(differences, null, 2));
    process.exitCode = 1;
    return;
  }
  mkdirSync(output, { recursive: true });
  for (const [file, data] of [['content-inventory.json', inventory], ['url-baseline.json', site.baseline]]) {
    writeFileSync(path.join(output, file), JSON.stringify(data, null, 2) + '\n');
  }
  console.log(inventory.sections.length + ' 个源标题，' + Object.keys(site.baseline.pages).length + ' 个公开页面，' +
    Object.keys(site.baseline.redirects).length + ' 个旧跳转。清单已写入 ' + output);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) run();
