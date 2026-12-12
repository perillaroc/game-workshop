import { pageModel } from './pages.mjs';

export function artsPage(book) {
  const s = book.index['arts-by-goal'];
  const when = {
    '回复术': [1,'序章'], '回复术·复': [2,'柏斯'], '中回复术·复': [3,'卢安'], '复苏术': [3,'同一位克萝赛'],
    '大地防护': [2,'第一章'], '大地之墙': [4,'第三章'], '时间加速改': [2,'柏斯'], '魔力封锁': [2,'柏斯'],
  };
  const arts = s.tables[0].rows.map(({ cells, line }) => {
    const [label, values, method, loss] = cells;
    const [goal, name] = label.replaceAll('**', '').split('，');
    const [rule, cost] = values.split('／');
    const match = when[name];
    if (!match || !method.includes(match[1]) || !/^\d+$/.test(cost)) book.fail(line, '请核对魔法与获取时点 ' + label);
    return { goal, name, rule, cost, method, loss, line, href: book.anchors['party-now-' + match[0]] };
  });
  if (new Set(arts.map(a => a.name)).size !== 8) book.fail(s.line, '魔法目标缺失或重复');
  const note = s.lines[0].raw.split('[')[0].replaceAll('**', '');
  return pageModel(book, 'chapter-1', 'Arts', '基础知识', { arts, note });
}
