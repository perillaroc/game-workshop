import { cells } from './octopath-source.mjs';

const trainingKeys = ['joining', 'equipmentPartners', 'battleSkills', 'supportUltimate', 'loadout', 'practice'];
const sources = text => Array.from(text.matchAll(/\[([^\][\n]+)\]\((https?:\/\/[^\s)]+)\)/g), ([, label, href]) => ({ label, href }));
const plain = text => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

function mastery(cell, description, notes, name) {
  if (cell) {
    if (['否', '不可', '本人不可制'].includes(cell)) return { canCreate: false, evidence: cell };
    if (['是', '可'].includes(cell)) return { canCreate: true, evidence: cell };
    return null;
  }
  const sentences = plain(description).split(/[。；]/);
  for (const evidence of sentences) {
    if (/不能(?:从.{0,10})?生成精粹|不可(?:从.{0,10})?制作/.test(evidence)) return { canCreate: false, evidence };
    if (/可生成精粹|可转移|可制作/.test(evidence)) return { canCreate: true, evidence };
  }
  for (const evidence of plain(notes).split(/[。\n]/)) {
    if (/全部(?:列出的)?(?:自有)?战斗技能(?:全部不可|均不能)|自有战斗技能全部不可/.test(evidence)) return { canCreate: false, evidence };
    const except = evidence.match(/除(.+?)外，(?:其余)?六项战斗技能.*(?:能|资格)/);
    if (except) return { canCreate: name !== except[1], evidence };
    const only = evidence.match(/六项攻击魔法可以从本人制作精粹，(.+?)不能/);
    if (only) return { canCreate: name !== only[1], evidence };
  }
  return null;
}

function importSkills(book, part) {
  const notes = part.lines.filter(l => !l.startsWith('|') && !l.startsWith('- **')).join('\n').trim();
  const commonSources = sources(notes);
  const skills = [];
  const lines = part.lines;
  const tableAt = lines.findIndex(l => l.startsWith('|'));
  const hasList = lines.some(l => l.startsWith('- **'));
  if (hasList === (tableAt >= 0)) book.fail(part, '战技小节需要一种可识别的列表或表格格式');
  const format = hasList ? 'list' : 'table';
  const header = tableAt < 0 ? [] : cells(lines[tableAt]);
  if (format === 'table' && (header[0] !== '技能' || ![3, 4].includes(header.length) || !/耗|^SP$/.test(header[1]) ||
      !/建议|场景|学习|重点|作用/.test(header[2]) || (header.length === 4 && !/精粹|可制作/.test(header[3])) ||
      !lines[tableAt + 1] || cells(lines[tableAt + 1]).length !== header.length || !cells(lines[tableAt + 1]).every(c => /^:?-{3,}:?$/.test(c)))) {
    book.fail(part, '无法识别战技表格的列', part.line + tableAt + 1);
  }
  for (const [i, raw] of lines.entries()) {
    let name, cost, effect, advice, craft;
    const line = part.line + i + 1;
    if (format === 'list' && raw.startsWith('- ')) {
      const match = raw.match(/^- \*\*(.+?)\*\*[。.]?\s*(.+)$/);
      if (!match) book.fail(part, '无法识别列表战技', line);
      const label = match[1].match(/^(.+?)(?:[，：:]\s*(\d+\s*SP))?$/i);
      name = plain(book.markdown(label[1], part));
      effect = book.markdown(match[2], part);
      cost = label[2] ?? plain(effect).match(/[^。]*剩余\s*SP[^。]*/i)?.[0];
      advice = plain(effect).split('。').filter(s => /优先|先学|后学|学习|晚学|常用|后补/.test(s)).join('。');
    } else if (format === 'table' && raw.startsWith('|') && i > tableAt + 1) {
      const row = cells(raw);
      if (row.length !== header.length || row.some(c => !c)) book.fail(part, '战技表格列数或内容有误', line);
      name = plain(book.markdown(row[0], part));
      if (header[1] === 'SP' && !/^\d+$/.test(row[1])) book.fail(part, '基础 SP 需要非负整数 ' + row[1], line);
      const fixed = row[1].match(/^(\d+)\s*SP[，。；、：:\s]*/i);
      cost = header[1] === 'SP' ? row[1] + ' SP' : fixed ? fixed[1] + ' SP' : row[1].match(/^[^。]*按当前\s*SP[^。]*/i)?.[0];
      effect = book.markdown(header[1] === 'SP' ? row[2] : row[1].slice(fixed?.[0].length ?? 0), part);
      advice = book.markdown(row[2], part);
      craft = row[3];
    } else continue;
    if (!name || !cost || !effect || skills.some(s => s.name === name)) book.fail(part, '战技名称、消耗或效果有误 ' + name, line);
    const eligibility = mastery(craft, effect, notes, name);
    if (!eligibility) book.fail(part, '缺少可核实的本人精粹资格 ' + name, line);
    const fixed = cost.match(/^(\d+)\s*SP$/i);
    const refs = sources(raw);
    skills.push({ name, sp: fixed ? Number(fixed[1]) : null, cost, effect, advice, mastery: eligibility,
      line, sources: refs.length ? refs : commonSources });
  }
  if (!skills.length) book.fail(part, '战技小节缺少技能条目');
  return { format, notes: book.markdown(notes, part), skills };
}

export function importTraining(book, actor, formations) {
  const chapter = book.sections.get(actor.number);
  const parts = trainingKeys.map((_, i) => book.sections.get(actor.number + '.' + (i + 1)));
  if (parts.some(part => !part || part.type !== 'training-section' || !part.body)) {
    book.fail(chapter, '无法识别完整的六个培养小节');
  }
  const [joining, , battleSkills, support] = parts;
  function decision(label) {
    const line = joining.lines.find(l => l.startsWith('- **' + label + '**'));
    if (!line) book.fail(joining, '缺少培养建议 ' + label);
    return book.markdown(line.slice(line.indexOf('**', 4) + 2).trim(), joining);
  }
  const recruitment = joining.markdown.split(/\n\s*\n/, 1)[0];
  const available = joining.markdown.match(/^\*\*可用队伍\*\*\s*(.+)$/m)?.[1];
  if (!recruitment || !available) book.fail(joining, '缺少入队条件或可用队伍');
  const prerequisites = [];
  for (const part of parts) {
    for (const [offset, line] of part.lines.entries()) {
      for (const sentence of line.split(/[。；]/)) {
        const words = sentence.replace(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g, '');
        if (/解锁|训练所|学全|初始已学|入队即会|剧情.{0,10}开放/.test(words)) {
          prerequisites.push({ section: part.id, line: part.line + offset + 1, text: book.markdown(sentence.trim(), part) });
        }
      }
    }
  }
  // Supplement the character chapter with an explicitly attributed unlock/position example from an opening formation.
  const supportConditions = [];
  const labels = [...support.body.matchAll(/\*\*([^*]+)\*\*/g)].flatMap(m => m[1].split('、'));
  for (const name of new Set(labels)) {
    for (const formation of formations) {
      if (!actor.openingPositions.some(p => p.formation === formation.id)) continue;
      const part = book.sections.get(formation.number);
      const index = part.lines.findIndex(l => l.includes(name) && l.includes(actor.name) && /已开|已学|解锁|学会/.test(l) && /后排|留后|在后/.test(l));
      if (index < 0) continue;
      supportConditions.push({ name, text: book.markdown(part.lines[index], part), href: part.href, line: part.line + index + 1 });
      break;
    }
  }
  return { ...actor, training: Object.fromEntries(trainingKeys.map((key, i) => [key, parts[i].id])),
    recruitment, available, when: decision('上场时机'), firstJP: decision('第一笔 JP'), prerequisites, supportConditions,
    ...importSkills(book, battleSkills) };
}
