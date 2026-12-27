import { normalizeTerm, shard, bucketCount } from '../../src/lib/azuma/terms.mjs';
import { isSpoiler, tableUrl, tableCode, home } from '../../src/lib/fli/shared.mjs';

const target = (index) => 'public/guides/fli/find/' + index + '.json';
export const searchFiles = Array.from({ length: bucketCount }, (_, i) => target(i));

// Pagefind handles prose. Only short public names / identifiers enter these
// buckets. Never expose the full text of a protected scene or a late identity.
export function exactIndex(input, anchors, result) {
  const db = input.book.tables;
  const groups = Array.from({ length: bucketCount }, () => Object.create(null));
  const restricted = new Set(
    [
      'B50',
      '人292',
      'N034',
      '黑暗巨龙',
      '破坏时间齿轮',
      ...db[319].rows.find((r) => r[0] === 'B50').slice(27, 32),
      ...db[327].rows.find((r) => r[0] === 'N034').slice(21, 26),
    ]
      .filter((x) => x && x !== '—')
      .map(normalizeTerm)
  );
  function add(terms, href, title, note) {
    if (!href || /尤利娅|黑暗巨龙|破坏时间齿轮/.test(title + note)) return;
    const path = href.slice(home.length);
    for (const candidate of terms) {
      if (!candidate || candidate === '—' || candidate.length > 84 || /^http/.test(candidate)) continue;
      const name = normalizeTerm(candidate);
      if (!name || restricted.has(name) || /尤利娅|黑暗巨龙|破坏时间齿轮|^e1(?:3\d|4\d|5[01])$/.test(name))
        continue;
      const list = (groups[shard(name)][name] ??= []);
      if (!list.some((hit) => hit[0] === path)) list.push([path, title, note]);
    }
  }
  for (const row of db[319].rows) {
    if (isSpoiler(row)) continue;
    add(
      [row[0], row[1], ...row.slice(27, 32)],
      anchors[row[0]],
      row[0] + '　' + row[1],
      row[2] + ' · ' + row[3] + ' 人物篇'
    );
  }
  const recipes = new Map(db[50].rows.map((r) => [r[0], r[1]]));
  for (const [i, r] of db[301].rows.entries()) {
    const [code, name, type] = r;
    if (isSpoiler(r)) continue;
    const trades = [...new Set((r[11].match(/R\d\d-\d{3}/g) ?? []).map((k) => recipes.get(k)).filter(Boolean))];
    add(
      [code, name, ...r.slice(14, 20)],
      anchors[code] || tableUrl('F01', '', -1, undefined, i),
      code + '　' + name,
      [type, ...trades, r[4]].join(' · ')
    );
  }
  for (const [i, r] of db[123].rows.entries()) {
    const [code, chapter] = r;
    const section = anchors['s' + chapter.replace('.', '')];
    const href =
      section &&
      result.get('src/content/docs' + section.split('#')[0].slice(0, -1) + '.md')?.includes('id="' + code + '"')
        ? section.split('#')[0] + '#' + code
        : tableUrl('D23', '', -1, undefined, i);
    add([code, r[7]], href, code + '　' + r[7], chapter + ' · ' + r[4] + ' · ' + r[11]);
  }
  for (const [number, start, end] of [
    [313, 25, 30],
    [315, 14, 19],
    [318, 13, 19],
    [327, 21, 26],
    [328, 15, 17],
    [340, 4, 9],
    [306, 0, 0],
  ]) {
    db[number].rows.forEach((r, i) => {
      if (isSpoiler(r) || r[4] === 'B50' || restricted.has(normalizeTerm(r[0]))) return;
      const href =
        number === 318 && /^B\d\d$/.test(r[4])
          ? anchors[r[4]]
          : [313, 340].includes(number)
            ? anchors['s' + r[3].replace('.', '')]
            : tableUrl(tableCode(number), '', -1, undefined, i);
      add([r[0], r[1], ...r.slice(start, end)], href, r[0] + '　' + r[1], db[number].name);
    });
  }
  for (const p of db[350].rows) add([p[0], p[1]], anchors[p[0].toLowerCase()], p[1] + '　' + p[3], p[5]);
  groups.forEach((data, n) => result.set(target(n), JSON.stringify(data) + '\n'));
}
