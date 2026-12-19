import { brief } from './house-text.mjs';
import { pageModel } from './pages.mjs';

export function learnsets(book, actors) {
  const names = book.index.names.tables[0].rows;
  const translations = {};
  for (const row of names) {
    for (const pair of row.cells[1].split(' · ')) {
      const [cn, ...en] = pair.split(' ');
      translations[cn] = en.join(' ');
    }
  }
  const caveat = book.index.extra.lines.find(l => l.raw.startsWith('**几处容易混读'));
  const levels = caveat && brief(caveat.raw).match(/巴鲁塔札尔的天使、休息[^。]+。Triangle Attack[^。]+。若当章[^。]+。/)?.[0];
  if (!levels) book.fail(book.index.extra.line, '请复核信仰等级分歧');
  const people = actors.map(({ id, name, url, learn }) => {
    const groups = ['个人战技','理学','信仰'].map((category, i) => {
      const cell = learn.cells[i + 1];
      const empty = cell === '无个人额外战技';
      const skills = empty ? [] : cell.split('、').map(label => {
        const match = label.match(/^(?:(\S+) )?([A-E]\+?|才能开花) (.+)$/);
        if (!match || !!match[1] !== (i === 0)) book.fail(learn.line, '未识别的习得门槛 ' + label);
        const [, weapon, level, skill] = match;
        return { name:skill, label, level, subject:weapon ?? category, english:translations[skill] ?? '' };
      });
      return { category, empty:empty ? cell : '', skills };
    });
    return { id, name, url, line:learn.line, source:learn.url, groups, caveat:id === 'balthus' ? levels : '' };
  });
  return { people, names, scope: brief(book.index.learnsets.lines.find(l => l.raw.startsWith('**怎么查')).raw),
    system:book.anchors.certification };
}

export const learnsetsPage = (book, data) => pageModel(book, 'learnsets', 'Learnsets', '查表与实战', data);
