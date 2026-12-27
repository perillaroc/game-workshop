import { pageModel, snapshot } from './pages.mjs';
import { attachBuilds, buildCards } from './builds.mjs';
import { people } from './roster.mjs';
import { ordersPage } from './orders.mjs';
import { attachVerdant } from './verdant.mjs';
import { accessories, attachAccessories } from './accessories.mjs';
import { recruitmentPage } from './calendar.mjs';
import { recruitmentProfiles } from './recruits.mjs';
import { learnsets, learnsetsPage } from './learnsets.mjs';
import { personPages } from './person.mjs';
import { war } from './academy.mjs';

import { brief, tablesFor } from './house-text.mjs';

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

export function houseOrders(book, actors) {
  return ordersPage(book, actors, {
    am: moon(book),
    ss: arrivals(book, 'ss', [['主角', '西提司'], ['多洛缇雅', '卡斯帕尔', '佩托拉'], ['菲尔迪南特', '贝尔娜提塔', '林哈尔特']]),
    vw: arrivals(book, 'vw', [['主角', '库罗德'], ['洛廉兹', '伊古纳兹', '希尔妲', '雷欧妮'], ['莉丝缇亚', '玛莉安奴', '拉斐尔']]),
  });
}

export function housesSnapshot(book) {
  const rows = people(book);
  attachBuilds(book, rows);
  for (const {id} of rows) {
    if (!book.builds?.[id]?.routes.length) book.fail(book.index[id].line, '人物缺少培养路线 '+id);
  }
  const skills = learnsets(book, rows);
  const roster = rows.map(({ id, name, group, paid, url, direction, recruit }) => ({
    id, name, group, paid, url, direction, pick:book.builds[id].pick, builds:buildCards(book.builds[id]), states: recruit.cells.slice(1, 5), note: brief(recruit.cells[5]),
  }));
  const orders = houseOrders(book, rows);
  const enlist = recruitmentPage(book, rows);
  enlist.data.profiles = recruitmentProfiles(book, rows, orders.data.routes);
  orders.data.gear = accessories(book,enlist.data.calendar);
  attachVerdant(book,orders.data.routes.find(r=>r.id==='vw'),enlist.data);
  attachAccessories(book,rows,orders.data.gear);
  return snapshot(book, [orders, enlist, learnsetsPage(book, skills),
    pageModel(book, 'characters', 'Roster', '人物名册', { rows:roster, routes:Object.entries(war) }),
    ...personPages(book, rows, skills, dedueFacts(book))]);
}
