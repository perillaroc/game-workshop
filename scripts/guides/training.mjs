import { pageModel } from './pages.mjs';

function lines(table) {
  if (table.header[0] !== '位置' || table.rows[0].cells[0] !== '中央槽') return [];
  return ['长线','短线'].map(label => ({
    label, centre: table.rows[0].cells[1],
    slots: table.rows.filter(r => r.cells[0].startsWith(label + '第')).map(r => r.cells[1]),
    sum: table.rows.find(r => r.cells[0] === label + '合计')?.cells[1],
  }));
}

const clean = text => text.replaceAll('**', '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^> /, '');
export function trainingPages(book, index, shield) {
  return index.actors.map(actor => {
    const page = book.pages[actor.url.slice(book.site.guide.length)];
    const paths = page.sections.filter(s => /^c\d+-\d+$/.test(s.anchor)).map(route => {
      const steps = Object.values(index.nodes).filter(n => n.id.startsWith(route.anchor + '-')).map(node => {
        const parts = page.sections.filter(s => s.url === node.url);
        const tables = parts.flatMap(s => s.tables);
        const prose = parts.flatMap(s => s.lines).filter(l => !/^(\||同章整队)/.test(l.raw)).map(l => clean(l.raw));
        const circuits = tables.flatMap(lines);
        const cards = tables.filter(t => !lines(t).length).map(t => ({ title: t.header.join(' · '), line: t.line,
          rows: t.rows.map(r => r.cells.map(clean)), equipment: /部位|装备位置/.test(t.header[0]) }));
        const origins = node.leave ? index.stops.filter(stop => node.away.includes('party-now-' + stop.n))
          .map(s => ({ key: s.key, name: s.name, url: s.url, quick: false })) : node.origins;
        const from = origins.map(o => ({ ...o, count: index.stops.find(s => s.key === o.key).times.length }));
        if (!from.length || node.leave && tables.length) book.fail(node.line, '配装归属或离队说明异常 ' + node.id);
        return { ...node, from, prose, cards, circuits };
      });
      return { id: route.anchor, title: route.title, steps };
    });
    const role = book.index[actor.key + '-role'];
    const intro = role.lines.find(l => !l.raw.startsWith('|'));
    return pageModel(book, actor.key, 'Training', '人物培养', {
      actor, paths, role: clean(intro.raw), craft: book.anchors[actor.key + '-craft'],
      magic: book.anchors['arts-by-goal'], shield: actor.key === 'c6' ? { ...shield, actor: true } : null,
    });
  });
}
