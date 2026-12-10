import { cells, entryGroups, progressTable } from './octopath-source.mjs';

const headers = ['开战站位', '第一列', '第二列', '第三列', '第四列'];
const markers = ['适用情况与开战站位', '技能、装备与精粹', '回合安排与破防', '替补与拆列'];
const stripNumber = label => label.replace(/^\d+(?:\.\d+)+\s*/, '');

function board(book, part, actors) {
  const at = part.lines.findIndex(line => /^\|\s*开战站位\s*\|/.test(line));
  const error = (message, offset = 0) => book.fail(part, '开战表' + message, part.line + at + offset + 1);
  if (at < 0) error('缺失');
  if (part.lines.slice(at + 1).some(line => /^\|\s*开战站位\s*\|/.test(line))) error('重复');
  const rows = [];
  for (let i = at; part.lines[i]?.trimStart().startsWith('|'); i++) rows.push(cells(part.lines[i]));
  if (rows.length !== 4) error('需要表头、分隔线、前排和后排，实际 ' + rows.length + ' 行');
  const occupied = new Map();
  for (let row = 0; row < 4; row++) {
    const values = rows[row];
    if (values.length !== 5) error('第 ' + (row + 1) + ' 行的第 ' + Math.min(values.length, 5) + ' 列缺失或多出（应有四个站位）', row);
    if (row === 0 || row === 1) {
      values.forEach((v, col) => {
        if (row === 0 ? v !== headers[col] : !/^:?-{3,}:?$/.test(v)) error('第 ' + col + ' 列的表头或分隔线有误', row);
      });
    }
  }
  const ranks = rows.slice(2).map(([rank, ...slots], row) => {
    if (rank !== ['前排', '后排'][row]) error('排位名称错误 ' + rank, row + 2);
    return slots.map((slot, col) => {
      if (['空', '空位'].includes(slot)) return null;
      const where = rank + '第 ' + (col + 1) + ' 列';
      const [link] = book.links(slot, part);
      if (!/^\[\[#[^\]\n]+\]\]$/.test(slot) || !link || !actors.has(link.section)) error(where + ' 需要一个有效同伴或主角职业 ' + slot, row + 2);
      const actor = actors.get(link.section);
      if (link.path + '#' + link.id !== actor.href) error(where + ' 未指向队员的角色或职业入口 ' + slot, row + 2);
      if (occupied.has(actor.identity)) error(where + ' 与' + occupied.get(actor.identity) + '重复占位 ' + actor.name, row + 2);
      occupied.set(actor.identity, where);
      return { identity: actor.identity, name: stripNumber(link.label), href: actor.href };
    });
  });
  return ranks[0].map((front, i) => [front, ranks[1][i]]);
}

function formationText(book, part) {
  const blocks = [...part.markdown.matchAll(/^\*\*（(\d)）([^*]+)\*\*[ \t　]*(.*)$/gm)];
  if (blocks.length !== 4 || blocks.some((b, i) => +b[1] !== i + 1 || b[2] !== markers[i] || !b[3].trim())) {
    book.fail(part, '无法识别阵容的条件、装备、回合打法或替补段落');
  }
  const body = i => (blocks[i][3] + part.markdown.slice(blocks[i].index + blocks[i][0].length, blocks[i + 1]?.index)).trim();
  return { condition: blocks[0][3].trim(), equipment: body(1), inBattle: body(2), adjustments: body(3) };
}

export function importParties(book, inventory, actors) {
  const { sections, fail } = book;
  const errors = { missing: [] };
  const progress = progressTable(book.lines, errors);
  const expectedStages = inventory.coverage.map(row => row.section);
  if (errors.missing.length || progress.length !== expectedStages.length ||
      expectedStages.some(id => progress.filter(p => p.section === id).length !== 1)) {
    fail(book.intro, '卷首进度表与阶段覆盖清单不一致');
  }
  const stages = progress.map(({ section, label, period, line }) => {
    const part = sections.get(section);
    const groups = entryGroups(part.id, part.lines, part.line);
    for (const group of groups) {
      group.entries = group.entries.map(({ section, label, line }) => {
        const target = sections.get(section);
        return { number: section, label: stripNumber(label), href: target.href, line };
      });
    }
    const entries = groups.flatMap(g => g.entries);
    for (const child of sections.values()) {
      if (child.parent === part.id && !entries.some(e => e.number === child.id)) fail(child, '阶段选队入口缺失');
    }
    return { number: section, name: stripNumber(label), title: part.title, href: part.href.split('#')[0], anchor: part.href.split('#')[1], period, line, groups };
  });
  const byName = new Map();
  const byIdentity = new Map();
  for (const old of inventory.sections) {
    if (old.identity) byName.set(old.title, old.identity);
    if (old.type === 'protagonist-job') byName.set(old.title.replace(/^主角(.+)$/, '$1主角'), old.identity);
  }
  for (const actor of actors.values()) {
    byIdentity.set(actor.identity, actor);
    byName.set(actor.name, actor.identity);
    if (actor.type === 'protagonist-job') byName.set(actor.name.replace(/^主角(.+)$/, '$1主角'), actor.identity);
  }
  function pair(names, part) {
    const members = names.split('／').map(name => byName.get(name));
    if (members.length !== 2 || members.some(id => !id)) fail(part, '无法识别搭档身份 ' + names);
    return members;
  }
  const detailPairs = new Map();
  for (const part of sections.values()) {
    if (part.type !== 'pair-guide') continue;
    const names = part.title.match(/^搭档详解\s+(.+?)[：:]/)?.[1];
    if (!names) fail(part, '无法识别搭档详解标题');
    detailPairs.set(part.id, pair(names, part));
  }
  const formations = [];
  for (const stage of stages) {
    const expected = inventory.coverage.find(row => row.section === stage.number).formations;
    const entries = stage.groups.flatMap(g => g.entries);
    const parts = [...sections.values()].filter(p => p.stage === stage.number && p.type === 'formation');
    if (parts.length !== expected.length || parts.some(p => !expected.includes(p.id))) fail(sections.get(stage.number), '开战阵容与覆盖清单不一致');
    for (const part of parts) {
      const columns = board(book, part, actors);
      const related = new Set([...sections.values()].filter(s => s.parent === part.id).map(s => s.id));
      for (const link of book.links(part.body, part)) related.add(link.section);
      const details = [...related].filter(n => detailPairs.has(n));
      const pairGuides = columns.map(column => {
        const n = details.find(n => detailPairs.get(n).every(id => column.some(actor => actor?.identity === id)));
        return n ? sections.get(n).href : null;
      });
      const id = part.href.split('#')[1];
      const loadouts = [...related].filter(n => sections.get(n)?.type === 'loadout').map(n => sections.get(n).href);
      const result = { id, number: part.id, stage: stage.number, href: part.href, label: entries.find(e => e.number === part.id).label,
        ...formationText(book, part), columns, pairGuides, details: details.map(n => sections.get(n).href), loadouts, variants: [] };
      formations.push(result);
      columns.forEach((column, i) => column.forEach((member, row) => {
        if (!member) return;
        const actor = byIdentity.get(member.identity);
        actor.openingPositions.push({ formation: id, href: part.href, column: i + 1, rank: row ? '后排' : '前排', partner: column[1 - row]?.identity ?? null });
      }));
    }
  }
  const appendix = sections.get('附表 1.4');
  const variants = [];
  for (const [offset, line] of appendix.lines.entries()) {
    if (!line.startsWith('|')) continue;
    const [names, refs, condition] = cells(line);
    if (names === '前排／后排' || /^:?-{3,}/.test(names)) continue;
    const members = pair(names, appendix);
    const links = book.links(refs ?? '', appendix);
    if (!condition || !links.length || cells(line).length !== 3) fail(appendix, '无法识别变阵表行', appendix.line + offset + 1);
    const index = variants.length;
    const targets = links.map(link => {
      const target = sections.get(link.section);
      const formation = formations.find(f => f.number === target.id || f.number === target.parent);
      if (!formation) fail(appendix, '变阵未指向阵容或所属详解 ' + target.id);
      if (!formation.variants.includes(index)) formation.variants.push(index);
      return { formation: formation.id, href: target.href, label: link.label };
    });
    variants.push({ members, targets, condition: book.markdown(condition, appendix), href: appendix.href, line: appendix.line + offset + 1 });
    for (const actor of actors.values()) if (members.includes(actor.identity)) actor.prebattleVariants.push(index);
  }
  if (variants.length !== inventory.sections.find(s => s.type === 'prebattle-variants').variants.length) fail(appendix, '战前变阵行数与清单不符');
  for (const part of sections.values()) {
    if (part.type !== 'formation' && part.lines.some(l => /^\|\s*开战站位\s*\|/.test(l))) fail(part, '未登记的开战站位表');
  }
  return { stages, formations, variants };
}
