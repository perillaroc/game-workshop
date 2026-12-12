import { brief } from './house-text.mjs';
export const labels = { be: '黑鹫', bl: '青狮子', gd: '金鹿' };
export const war = { cf: '红花', ss: '银雪', am: '苍月', vw: '翠风' };
export function academy(book, people) {
  const classRow = book.pages['summary/teams/'].sections.find(s => s.title.startsWith('9.1.1'));
  const branches = book.index['black-eagles'];
  const periods = book.index.academy.tables[0].rows.map(({ line, cells }) => {
    const numbers = cells[0].match(/\d+/g).map(Number);
    const start = cells[0].includes('序章') ? 0 : numbers[0];
    return { line, start, end: numbers.at(-1), cells: cells.map(brief) };
  });
  const groups = Object.entries(labels).map(([id, name]) => {
    const row = classRow.tables[0].rows.find(r => r.cells[0] === name);
    if (!row) book.fail(classRow.line, '缺少学级 ' + name);
    const members = people.filter(a => a.group === name + '学级').map(a => ({ name: a.name, url: a.url }));
    return { id, name, members, suggestion: row.cells.slice(1).map(brief), line: row.line };
  });
  const events = book.pages['reference/recruitment/'].sections.find(s => s.title.startsWith('11.3.1')).tables[0].rows;
  const schedule = events.filter(r => r.cells[0].startsWith('第')).map(({ line, cells }) => {
    const [, first, last] = cells[0].match(/^第 (\d+)(?:～(\d+))? 章/) ?? [];
    if (!first) book.fail(line, '未识别的学院时间 ' + cells[0]);
    const type = cells[0].includes('白鹭杯') ? '散步 · 选代表' : cells[0].includes('课题') ? '主线' : '出击';
    return { line, first: +first, last: +(last ?? first), type, title: cells[0], text: brief(cells[1]),
      house: cells[0].includes('苍月') ? 'bl' : '' };
  });
  const alois = people.find(a => a.id === 'alois');
  if (!alois.recruit.cells[1].includes('仅 11')) book.fail(alois.recruit.line, '阿罗伊斯招募时间变化');
  schedule.push({ line: alois.recruit.line, first: 11, last: 11, type: '散步 · 邀请', title: '仅第 11 章',
    text: '阿罗伊斯 · ' + brief(alois.recruit.cells[5]).split('，')[0] + '。', house: '', url: alois.url });
  const chapters = Array.from({ length: 13 }, (_, n) => {
    const range = periods.filter(p => n >= p.start && n <= p.end);
    if (range.length !== 1) book.fail(book.index.academy.line, '学院进度缺失或重叠 ' + n);
    return { n, title: n ? '第 ' + n + ' 章' : '序章', period: range[0].line,
      events: schedule.filter(e => e.first <= n && n <= e.last).sort((a, b) => a.last - b.last || b.first - a.first) };
  });
  const condition = branches.lines.find(l => l.raw.startsWith('要进入红花'));
  if (!condition || !branches.lines[0].raw.includes('存档')) book.fail(branches.line, '缺少分线准备');
  return { periods, groups, chapters, save: branches.lines[0].raw.split('。')[0] + '。', condition: brief(condition.raw),
    events: book.anchors.events, guide: book.site.guide };
}
