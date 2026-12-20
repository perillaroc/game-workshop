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
  // Each warning belongs to one learner and one move, even when several people share a move.
  const warnings = new Map();
  for (const { raw, line } of book.index.extra.lines) {
    if (!raw.startsWith('**存档核对')) continue;
    const found = raw.match(/^\*\*存档核对 · \[([^\]]+)\]\(#([a-z-]+)\) · ([^。]+)。\*\* (.+)$/);
    if (!found) book.fail(line, '无法解析习得等级提示');
    const [, name, id, move, note] = found;
    const key = id + ':' + move;
    if (warnings.has(key) || !actors.some(a => a.id === id && a.name === name)) book.fail(line, '重复或错链的等级提示 ' + key);
    warnings.set(key, { line, text:brief(note) });
  }
  const people = actors.map(({ id, name, url, learn }) => {
    const groups = ['个人战技','理学','信仰'].map((category, i) => {
      const cell = learn.cells[i + 1];
      const empty = cell === '无个人额外战技';
      const skills = empty ? [] : cell.split('、').map(label => {
        const match = label.match(/^(?:(\S+) )?([A-E]\+?|才能开花) (.+)$/);
        if (!match || !!match[1] !== (i === 0)) book.fail(learn.line, '未识别的习得门槛 ' + label);
        const [, weapon, level, skill] = match;
        const result = { name:skill, label, level, subject:weapon ?? category, english:translations[skill] ?? '' };
        const key = id + ':' + skill;
        const warning = warnings.get(key);
        if (warning) {
          result.caveat = warning.text;
          warnings.delete(key);
        }
        return result;
      });
      return { category, empty:empty ? cell : '', skills };
    });
    return { id, name, url, line:learn.line, source:learn.url, groups };
  });
  for (const [key, { line }] of warnings) book.fail(line, '等级提示没有对应招式 ' + key);
  return { people, names, scope: brief(book.index.learnsets.lines.find(l => l.raw.startsWith('**怎么查')).raw),
    system:book.anchors.certification };
}

export const learnsetsPage = (book, data) => pageModel(book, 'learnsets', 'Learnsets', '查表与实战', data);
