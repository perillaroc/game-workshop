import { brief } from './house-text.mjs';
import { academy, war } from './academy.mjs';
import { pageModel } from './pages.mjs';

function limits(book, row) {
  // A row can mix several single chapters, ranges with a common limit,
  // and a sequence of individual limits. Only consume explicit patterns.
  const chunks = row.cells[0].replace(/章，/g, '章').split('，');
  return chunks.flatMap(chunk => {
    const [, a, b, kind, raw] = chunk.match(/^(\d+)(?:–(\d+))? 章(每章|各|依次)?\s*([\d、]+)$/) ?? [];
    if (!a) book.fail(row.line, '无法识别出击人数 ' + chunk);
    const values = raw.split('、').map(Number);
    const count = Number(b ?? a) - Number(a) + 1;
    if (values.length !== (kind === '依次' ? count : 1)) book.fail(row.line, '部署上限错位 ' + chunk);
    return Array.from({ length: count }, (_, i) => ({ chapter: +a + i, limit: kind === '依次' ? values[i] : values[0] }));
  });
}

export function ordersPage(book, people, arrivals) {
  const resources = book.pages['summary/teams/'].sections.find(s => s.title.startsWith('9.5.1')).tables[0];
  const routes = Object.entries(war).map(([id, name]) => {
    const source = book.index[id];
    const end = Number(source.title.match(/13–(\d+)/)?.[1]);
    const fixed = id === 'cf' ? [] : arrivals[id];
    const rows = source.tables.at(-1).rows.map(row => ({
      line: row.line, range: row.cells[0], text: brief(row.cells[1]), limits: limits(book, row),
    }));
    const chapters = rows.flatMap(r => r.limits);
    const first = fixed.length ? 14 : 13;
    if (!end || chapters.length !== end - first + 1 || chapters.some((c, i) => c.chapter !== first + i)) {
      book.fail(source.line, '章节覆盖不完整 ' + name);
    }
    const resource = resources.rows.find(r => r.cells[0] === name);
    if (!resource || !book.index['case-' + id]) book.fail(source.line, '缺少路线物资或战例 ' + name);
    const notes = source.lines.filter(l => l.raw.startsWith('**')).map(l => brief(l.raw));
    const links = people.filter(a => a.recruit.cells[Object.keys(war).indexOf(id) + 1] !== '—' &&
      (a.id === 'byleth' || source.lines.some(l => l.raw.includes(a.name)))).map(a => ({ name: a.name, url: a.url, id: a.id }));
    return { id, name, end, rows, fixed, notes, links, resource: brief(resource.cells[1]), line: resource.line };
  });
  return pageModel(book, 'routes', 'Orders', '整备与出击', { academy: academy(book, people), routes, guide: book.site.guide });
}
