import { brief } from './house-text.mjs';
import { war } from './academy.mjs';
import { pageModel } from './pages.mjs';

// A date is inclusive. Preserve the source labels for the combined windows and
// check the event name before attaching the few route-specific exceptions.
function windows(book, { cells, line }) {
  const [period, text] = cells;
  const range = period.match(/^第 (\d+)(?:～(\d+))? 章/);
  if (range) return { [period.includes('苍月') ? 'am' : 'all']: [+range[1], +(range[2] ?? range[1])] };
  if (period === '苍月、翠风第 10 章起，银雪第 12 章起，三线均在第 18 章截止' && text.includes('分隔世界的墙壁')) {
    return { am:[10,18], vw:[10,18], ss:[12,18] };
  }
  if (period === '苍月／翠风第 9～11 章。红花第 13～17 章' && text.includes('秘密商人')) {
    return { am:[9,11], vw:[9,11], cf:[13,17] };
  }
  const ranges = {};
  const start = period.match(/(\d+) 起，截止/);
  for (const [route, label] of Object.entries(war)) {
    const match = start ? period.match(new RegExp(label[0] + ' (\\d+)'))
      : period.match(new RegExp(label + '(?:两场)? (\\d+)～(\\d+)'));
    if (match) ranges[route] = start ? [+start[1], +match[1]] : [+match[1], +match[2]];
  }
  if (!Object.keys(ranges).length) book.fail(line, '外传时间未识别 ' + period);
  return ranges;
}

function eventsFor(book, row, category) {
  const [period, action, result] = row.cells.map(brief);
  const ranges = windows(book, row);
  const event = { line: row.line, category, period, action, result, ranges };
  if (action.includes('金鹿的守护之地')) {
    if (!action.includes('招洛廉兹') || !action.includes('莉丝缇亚无需在场')) book.fail(row.line, '请核对魔杖获得条件');
    event.roles = '必要成员 · 洛廉兹　/　可受益但无需在场 · 莉丝缇亚';
  }
  if (action.includes('弱者之战')) event.roles = '归队条件与兵团奖励分别判定';
  if (period.startsWith('红花两场') && action.includes('于地底扩散的黑暗')) {
    const [first, second] = result.split('后者');
    return action.replace(/。$/, '').split('、').map((item, i) => ({
      ...event, action: item, result: i ? second : first.replace('前者',''),
    }));
  }
  if (period.startsWith('苍月 19') && action.includes('白银的少女')) {
    return action.split('，').map((item, i) => {
      const id = i ? 'vw' : 'am';
      if (!item.startsWith(war[id]) || !ranges[id]) book.fail(row.line, '战例与路线不符');
      return { ...event, action:item, result: result.split('，')[i].replace(/^(前者|后者)/, ''), ranges:{ [id]:ranges[id] } };
    });
  }
  return [event];
}

export function recruitmentPage(book, actors) {
  const sections = book.pages['reference/recruitment/'].sections;
  const part = id => sections.find(s => s.title.startsWith(id));
  const calendar = [['11.3.1','学院'],['11.3.3','战争'],['11.3.4','扩展票']].flatMap(([id, label], i) => {
    const table = part(id).tables[0];
    if (table.rows.length !== [13,9,3][i]) book.fail(table.line, '日历行数有变化');
    return table.rows.flatMap(row => eventsFor(book, row, label));
  });
  const extra = part('11.3.2').lines.map(l => ({ line:l.line, text:brief(l.raw) }));
  if (extra.filter(x => /^\d\. /.test(x.text)).length !== 3) book.fail(part('11.3.2').line, '分线补充事项变化');
  const rows = actors.map(({ id, name, url, recruit }) => ({
    id, name, url, line: recruit.line, exception:brief(recruit.cells[5]),
    states: Object.entries(war).map(([route, label], i) => ({ route, label, value: recruit.cells[i + 1] })),
  }));
  return pageModel(book, 'recruitment', 'Recruitment', '查表与实战', { rows, calendar, extra,
    support:book.index.support.tables[0], rule:brief(book.index.events.lines[0].raw), war });
}
