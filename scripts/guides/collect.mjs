import { pageModel } from './pages.mjs';

export function collectionPage(book, index) {
  const page = book.pages['appendix/collectibles-and-clear-save/'];
  const limits = page.sections.find(s => s.title.includes('封路'))?.tables[0];
  const checks = [['威尔特桥'], ['废坑','古罗尼'], ['艾尔·雷登'], ['蔡斯起降场','圣海姆门'], ['人质','地下水道北区'], ['最下层']];
  let total = 0;
  const regions = book.index['collect-by-region'].tables[0].rows.map(({ cells, line }, i) => {
    const [name, list, count, running] = cells;
    const areas = list.split('、');
    const sum = areas.reduce((s, a) => s + Number(a.match(/ (\d+)$/)?.[1]), 0);
    const stop = index.stops[i];
    total += sum;
    if (!name.startsWith(stop.name) || sum !== Number(count) || total !== Number(running)) book.fail(line, '宝箱小计或累计不符');
    const warnings = checks[i].map(term => {
      const match = limits?.rows.find(r => r.cells[0].includes(term));
      if (!match) book.fail(line, '未匹配封路时点 ' + term);
      return match.cells.map(s => s.replaceAll('**', ''));
    });
    return { name, key: stop.key, areas, line, count, total, warnings, href: stop.url };
  });
  const audit = book.index['quest-audit'].lines[0].raw.split('[')[0].replaceAll('**', '').split('庆典开始后');
  if (regions.length !== 6 || total !== 212 || !audit[1]) book.fail(page.line, '请复核宝箱与委托');
  return pageModel(book, 'appendix-f', 'Collections', '附录', { regions, audit,
    cooking: book.anchors['cooking-by-stage'], books: book.anchors['e-3'] });
}
