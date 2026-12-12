import { pageModel, snapshot } from './pages.mjs';

export const brief = text => text.replace(/\[[^\]]*\]\(https?:\/\/[^)]+\)/g, '').replace(/[\s·]+$/, '')
  .replace(/\[([^\]]+)\]\(#[^)]+\)/g, '$1').replaceAll('**', '');
export const tablesFor = (book, route) => book.pages[route].sections.flatMap(s => s.tables);

/** @returns {{ trigger:string, members:string[], text:string, line:number }[]} */
export function arrivals(book, route, groups) {
  const section = book.index[route];
  const { rows } = section.tables[0];
  if (rows.length !== groups.length) book.fail(section.line, '出击批次变化');
  return rows.map(({ line, cells }, i) => {
    const members = groups[i];
    if (members.some(name => !cells[1].includes(name))) book.fail(line, '固定到场人员变化 ' + members);
    return { trigger: cells[0], text: brief(cells[1]), line, members };
  });
}
export const moon = book => arrivals(book, 'am', [
  ['主角', '帝弥托利'], ['吉尔伯特', '亚修', '梅尔赛德司', '雅妮特'], ['希尔凡', '菲力克斯', '英谷莉特'],
]);

export function dedueFacts(book) {
  const recruit = tablesFor(book, 'reference/recruitment/').flatMap(t => t.rows);
  const lookup = rows => rows.find(r => r.cells[0].endsWith('](#dedue)'));
  const status = lookup(recruit);
  const learn = lookup(tablesFor(book, 'reference/learnsets/').flatMap(t => t.rows));
  const event = recruit.find(r => r.cells[1].includes('杜笃的「弱者之战」'));
  const intro = book.index.dedue.lines.find(l => l.raw.includes('第 16 章'));
  if (!status || !learn || !event || !intro) book.fail(book.index.dedue.line, '杜笃的关联资料缺失');
  return { status, learn, event, intro: brief(intro.raw), anchors: {
    events: book.anchors.events, gilbert: book.anchors.gilbert, bl: book.anchors.bl, am: book.anchors.am,
  } };
}

export function housesSnapshot(book) {
  return snapshot(book, [
    pageModel(book, 'routes', 'Deployment', '整备与出击', { rows: moon(book), dedue: book.anchors.dedue }),
    pageModel(book, 'dedue', 'Dedue', '青狮子学级', dedueFacts(book)),
  ]);
}
