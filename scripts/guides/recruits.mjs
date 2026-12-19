import { schools, wars, finalChapters } from '../../src/lib/houses.mjs';

// Only the importer interprets the manuscript's shorthand. An unknown cell must
// fail with its original line instead of looking like an unobtainable unit.
function windowFor(book, row, route, text, normal) {
  const fail = () => book.fail(row.line, '无法识别招募时段 ' + wars[route] + ' · ' + text);
  if (text === '—') return { kind:'none' };
  if (text === '序章') return { kind:'hero' };
  const home = /^本班(?:，(\d+) 章末离队|，条件归队)?$/.exec(text);
  if (home) return { kind:'home', leave:+home[1] || 0, conditional:text.includes('条件归队') };
  const story = /^(\d+) (条件|战中)?自动(?:，(\d+) 章末离队)?$/.exec(text);
  if (story) return { kind:'story', auto:+story[1], conditional:story[2] === '条件', reinforcement:story[2] === '战中', leave:+story[3] || 0 };

  const regular = /^挖(?:，(\d+) 章回收|，或 (\d+) 章首次说服)?$/.exec(text);
  const only = /^仅 (\d+) 章?挖$/.exec(text);
  const span = /^(\d+)～(\d+) 挖$/.exec(text);
  const from = /^(\d+) 起挖(?:或 (\d+) 自动)?$/.exec(text);
  if (!regular && !only && !span && !from) fail();
  const first = Number(only?.[1] ?? span?.[1] ?? from?.[1] ?? normal.first);
  const auto = Number(from?.[2] ?? 0);
  const last = Number(only?.[1] ?? span?.[2] ?? (auto ? auto-1 : from ? finalChapters[route] : normal[route]));
  if (first < 1 || first > last || last > finalChapters[route]) fail();
  return { kind:'invite', first, last, auto, recall:Number(regular?.[1] ?? 0), persuade:Number(regular?.[2] ?? 0) };
}

function supportRows(book) {
  const table = book.index.support.tables[0];
  const grades = ['无','C','C+','B','B+','A'];
  const ranks = table.header.slice(2).map(label => label.replace('原需 ', ''));
  if (table.rows.length !== grades.length || ranks.join() !== 'D,C,B,B+') book.fail(table.line, '请核对支援折算列');
  return table.rows.map(({line,cells},i) => {
    const [label,value,...levels] = cells;
    const free = i === grades.length - 1;
    const percent = free ? 0 : Number(value.replace('%',''));
    if (label.split('（')[0] !== grades[i] || (free ? value !== '免数值' : !/^\d+%$/.test(value) || !percent || percent > 100)
      || levels.some(level => free ? level !== '免' : !/^[A-E]\+?$/.test(level))) {
      book.fail(line, '请核对支援折算 ' + label);
    }
    return { grade:grades[i], percent, ranks:Object.fromEntries(ranks.map((rank,j) => [rank, free ? '' : levels[j]])) };
  });
}

export function recruitmentProfiles(book, actors, routes) {
  const overview = book.index.recruit.lines.find(l => l.raw.startsWith('普通跨班学生'));
  const dates = overview?.raw.match(/从第 (\d+) 章开放挖角.+红花最迟在第 (\d+) 章.+银雪、苍月、翠风最迟在第 (\d+) 章/);
  if (!dates) book.fail(book.index.recruit.line, '请核对普通跨班招募起止章');
  const normal = { first:+dates[1], cf:+dates[2], ss:+dates[3], am:+dates[3], vw:+dates[3] };
  const support = supportRows(book);
  return actors.map(({ id, name, group, paid, url, recruit:row }) => {
    const windows = Object.fromEntries(Object.keys(wars).map((route,i) => [route, windowFor(book,row,route,row.cells[i+1],normal)]));
    const school = Object.entries(schools).find(([,label]) => group === label + '学级')?.[0] ?? '';
    const note = row.cells[5];
    const student = note.match(/(魅力|技巧|魔力|力量|速度) (\d+)、(\S+?) ([BC]\+?|D)。/);
    const faculty = note.match(/主角(?:基础)?等级(?:要求为)? (\d+)/);
    const side = Number(note.match(/扩展票，通关支线第 (\d+) 章/)?.[1] ?? 0);
    const attribute = student?.[1] ?? (faculty ? '等级' : '');
    const subject = student?.[3] ?? '';
    const base = Number(student?.[2] ?? faculty?.[1] ?? 0);
    const female = note.includes('女主角直接邀请');
    const inheritedB = note.includes('第一部') && note.includes('隐藏 C+');
    const canInvite = Object.values(windows).some(w => w.kind === 'invite');
    if (canInvite !== Boolean(attribute || side || id === 'anna') || (side && !paid)
      || (student && !school) || (faculty && school) || female !== (id === 'sylvain')
      || inheritedB !== ['ferdinand','caspar'].includes(id)) book.fail(row.line, '请核对招募条件与例外 ' + name);
    const limits = !base ? [] : support.map(({ grade, percent, ranks }) => {
      const rank = subject ? ranks[student[4]] : '';
      const need = base * percent / 100;
      if (!Number.isInteger(need) || rank === undefined) book.fail(row.line, '无法折算招募门槛 ' + name);
      return { grade, need, rank };
    });
    const fixed = {};
    for (const route of routes) {
      const wave = route.fixed.find(w => w.members.includes(id === 'byleth' ? '主角' : name));
      if (wave) fixed[route.id] = wave.trigger;
    }
    return { id, name, school, paid, url, line:row.line, windows, fixed, side, attribute, subject, female, inheritedB, limits };
  });
}
