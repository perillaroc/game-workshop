import { brief, extractLinks } from './house-text.mjs';
import { academy, war } from './academy.mjs';
import { pageModel } from './pages.mjs';
import { finalChapters } from '../../src/lib/houses.mjs';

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
    const schedule = source.tables.find(t=>t.header[0]==='章节、人数');
    if (!schedule) book.fail(source.line, '缺少逐章人数 ' + name);
    const rows = schedule.rows.map(row => ({
      line: row.line, range: row.cells[0], text: brief(row.cells[1]), limits: limits(book, row),
    }));
    const chapters = rows.flatMap(r => r.limits);
    // Later rows refer to the same eight regulars. Resolve the names once
    // so a deep link to the finale never starts with an unexplained “上述”.
    const firstLine = rows[0].text.split('。')[0];
    const core = firstLine.replace(/^8 人(?:核心为|以)/, '').replace(/为(?: 8 人)?(?:核心|底盘)$/, '').split('、');
    if (new Set(core).size !== 8 || core.length !== 8 || core.some(name => name !== '主角' && !people.some(p => p.name === name))) {
      book.fail(rows[0].line, '请核对本线八人核心 ' + name);
    }
    rows[0].text = rows[0].text.slice(firstLine.length + 1);
    const first = fixed.length ? 14 : 13;
    if (end !== finalChapters[id] || chapters.length !== end - first + 1 || chapters.some((c, i) => c.chapter !== first + i)) {
      book.fail(source.line, '章节覆盖不完整 ' + name);
    }
    const resource = resources.rows.find(r => r.cells[0] === name);
    if (!resource || !book.index['case-' + id]) book.fail(source.line, '缺少路线物资或战例 ' + name);
    const noteParts = source.lines.filter(l => l.raw.startsWith('**')).map(l => extractLinks(book, l.raw));
    const notes = noteParts.map(p => p.text);
    const setup = source.lines.find(l => l.raw.includes('**第 12 章出击前**'));
    const prep = setup?.raw.match(/\*\*第 12 章出击前\*\*(.+?)\*\*下章变化\*\*/)?.[1];
    if (!prep || !brief(prep).endsWith('。')) book.fail(source.line, '请单列第 12 章备装 ' + name);
    const guide = source.lines.find(l => l.raw.startsWith('常规战必上：'));
    const [, required, substitutes, rest] = guide?.raw.match(/^常规战必上：([^。]+)。候补：(.+?)。轮休：(.+?)\[/) ?? [];
    if (!required || !substitutes || !rest) book.fail(source.line, '缺少常规战出击分工 ' + name);
    const deployment = { required, substitutes, rest, line:guide.line };
    const links = people.filter(a => a.recruit.cells[Object.keys(war).indexOf(id) + 1] !== '—' &&
      (a.id === 'byleth' || source.lines.some(l => l.raw.includes(a.name)))).map(a => ({ name: a.name, url: a.url, id: a.id }));
    return { id, name, end, rows, fixed, notes, prep:brief(prep), references:noteParts[0].links, links, deployment, core,
      resource:brief(resource.cells[1]), line:resource.line };
  });
  return pageModel(book, 'routes', 'Orders', '整备与出击', { academy: academy(book, people), routes, guide: book.site.guide });
}
