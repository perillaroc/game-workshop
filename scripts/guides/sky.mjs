import { pageModel, snapshot } from './pages.mjs';
import { itinerary } from './itinerary.mjs';
import { trainingPages } from './training.mjs';
import { artsPage } from './arts.mjs';
import { collectionPage } from './collect.mjs';

export const plain = text => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('**', '');
export function shieldPlans(book) {
  const section = book.index['party-now-2'];
  const olivier = book.index['c6-1-1'];
  const { rows } = section.tables[1];
  const plan = (id, label, condition) => {
    const row = rows.find(r => r.cells[0].includes(condition));
    if (!row) book.fail(section.line, '缺少分配方案 ' + condition);
    return { id, label, line: row.line, cells: row.cells.map(plain) };
  };
  const plans = [plan('early', '未开箱／孔位不足', '未开箱'), plan('shield-olivier', '给奥利维尔', '高阶地系'),
    plan('shield-scherazard', '给雪拉扎德', '雪拉防护')];
  const loss = olivier.lines.find(l => l.raw.startsWith('**黄玉之盾缺失'));
  const caution = section.lines.find(l => l.raw.startsWith('两位法师一起'));
  if (!loss || !caution || rows.length !== plans.length) book.fail(section.line, '请核对黄玉之盾的替代与资源说明');
  return { plans, loss: plain(loss.raw), caution: plain(caution.raw).split('。')[0] + '。',
    guide: book.site.guide, row: section.tables[0].rows[3].cells[1], slots: olivier.tables[1].rows.map(r => r.cells[1]) };
}

export function progressPages(book, index) {
  const text = value => plain(value.replace(/\[[^\]]+\]\([^)]+\)/g, '').replace(/[\s·]+$/, ''));
  return index.stops.map(stop => {
    const { n, times } = stop;
    const party = book.index['party-now-' + n];
    const [first, second] = party.tables;
    const notes = party.lines.filter(l => !l.raw.startsWith('|') && !l.raw.startsWith('**本章') && !l.raw.startsWith('**本阶段'));
    const cards = rows => rows.map(row => row.cells.map(plain));
    const moments = times.map((time, i) => {
      const row = first.rows[i];
      let items = [], advice = [];
      if (n === 1) items = time.members.map((name, j) => [name, row.cells[j + 1]]);
      if (n === 2) {
        items = cards(first.rows.slice(0, time.members.length));
        advice = [text(notes[0].raw)];
      }
      if (n === 3 || n === 4) items = [row.cells.map(plain)];
      if (n === 5) {
        items = i === 3 ? cards(second.rows) : cards(first.rows.filter(r => time.members.includes(r.cells[0])));
        advice = i === 3 ? notes.slice(1).map(l => text(l.raw)) : [text(notes[0].raw)];
      }
      if (n === 6) {
        items = i === 0 ? cards(first.rows).map(([name, core]) => [name, core])
          : cards(i === 1 ? second.rows : book.index['progress-6-loadouts-timing'].tables[0].rows);
        advice = [text(notes[i === 1 ? 2 : 0].raw)];
      }
      return { ...time, items, advice };
    });
    const away = Object.values(index.nodes).filter(node => node.away.includes(party.anchor));
    return pageModel(book, 'progress-' + n, 'Progress', '地区行程', {
      ...stop, moments, away, notes: notes.map(l => text(l.raw)), guide: book.site.guide,
      shield: n === 2 ? { ...shieldPlans(book), actor: false } : null,
      nearby: [...party.lines.find(l => l.raw.startsWith('**本阶段')).raw.matchAll(/\[([^\]]+)\]\(#([^)]+)\)/g)]
        .map(([, label, id]) => ({ label, href: book.anchors[id] })),
    });
  });
}

export function skySnapshot(book) {
  const index = itinerary(book);
  const data = snapshot(book, [...progressPages(book, index), ...trainingPages(book, index, shieldPlans(book)),
    artsPage(book), collectionPage(book, index)]);
  const intro = book.pages['introduction/'].sections.flatMap(s => s.tables)[0].rows;
  data.hub = { actors: index.actors, stops: index.stops.map(s => {
    const row = intro.find(r => r.cells[0].includes('(#party-now-' + s.n + ')'));
    if (!row) book.fail(1, '行程入口缺失 ' + s.key);
    const title = plain(row.cells[0]) + (s.n === 6 ? ' · 封印区域' : '');
    return { title, url: s.url, name: s.name, question: row.cells[1], key: s.key,
      timing: book.anchors['progress-' + s.n + '-loadouts-timing'], quick: s.quick };
  }) };
  return data;
}
