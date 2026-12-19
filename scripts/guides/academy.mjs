import { extractLinks } from './house-text.mjs';
import { schools as labels, wars as war, chapterName } from '../../src/lib/houses.mjs';
export { labels, war };

export function academy(book, people) {
  const classRow = book.pages['summary/teams/'].sections.find(s => s.title.startsWith('9.1.1'));
  const branches = book.index['black-eagles'];
  const periods = book.index.academy.tables[0].rows.map(({ line, cells }) => {
    const numbers = cells[0].match(/\d+/g).map(Number);
    const start = cells[0].includes('序章') ? 0 : numbers[0];
    const parts = cells.slice(1).map(cell => extractLinks(book, cell));
    return { line, start, end:numbers.at(-1), cells:[cells[0], ...parts.map(p => p.text)], links:parts.flatMap(p => p.links) };
  });
  const groups = Object.entries(labels).map(([id, name]) => {
    const row = classRow.tables[0].rows.find(r => r.cells[0] === name);
    if (!row) book.fail(classRow.line, '缺少学级 ' + name);
    const members = people.filter(a => a.group === name + '学级').map(a => ({ name:a.name, url:a.url }));
    const first = periods[0].cells[2].split('。').find(part => part.startsWith(name + '用'));
    const team = first?.slice(name.length + 1).split('、');
    const opener = classRow.lines.find(l => l.raw.startsWith('**' + name + '第一战。**'));
    const [duty, next] = opener?.raw.split('** ')[1]?.split('第 2 章带齐本班，') ?? [];
    if (!team || team.length !== 5 || team[0] !== '主角' || !duty || !next ||
        team.slice(1).some(person => !members.some(m => m.name === person))) book.fail(row.line, '请核对五人模拟战与指导 ' + name);
    const parts = row.cells.slice(1).map(cell => extractLinks(book, cell));
    return { id, name, members, team, duty, next, suggestion:parts.map(p => p.text), links:parts.flatMap(p => p.links), line:row.line };
  });
  // Do not copy calendar rows into chapters. The browser uses the exact
  // recruitment snapshot for both views, including paid and cross-part dates.
  const chapters = Array.from({ length:13 }, (_, n) => {
    const range = periods.filter(p => n >= p.start && n <= p.end);
    if (range.length !== 1) book.fail(book.index.academy.line, '学院进度缺失或重叠 ' + n);
    return { n, title:chapterName(n), period:range[0].line };
  });
  const condition = branches.lines.find(l => l.raw.startsWith('要进入红花'));
  if (!condition || !branches.lines[0].raw.includes('存档')) book.fail(branches.line, '缺少分线准备');
  const branch = extractLinks(book, condition.raw);
  return { periods, groups, chapters, save:branches.lines[0].raw.split('。')[0] + '。', condition:branch.text, links:branch.links,
    events:book.anchors.events, guide:book.site.guide };
}
