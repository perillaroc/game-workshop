// The manuscript presents a different table shape at every stop. Validate the
// identifying phrase before using a curated interpretation of who can fight.
const duo = ['艾丝蒂尔', '约书亚'];
const profiles = [
  [
    ['刚救出孩子', '刚救出孩子', []],
    ['雪拉加入', '雪拉正式加入', ['雪拉扎德']],
    ['序章收尾', '序章收尾', ['雪拉扎德']],
  ],
  [
    ['三人进城', '前三人可从进城', ['雪拉扎德']],
    ['哈肯大门回程', '短暂同行', ['雪拉扎德'], { guest: ['奥利维尔'] }],
    ['正式合流', '奥利维尔正式入队后', ['雪拉扎德', '奥利维尔']],
  ],
  [
    ['山道关所', '克萝赛最初仅为同行客人', [], { guest: ['克萝赛'], temporary: ['阿加特'] }],
    ['救克拉姆', '克萝赛正式加入', ['克萝赛']],
    ['学园祭后', '三人加阿加特', ['克萝赛', '阿加特']],
  ],
  [
    ['穿越隧道', '缇妲初次参战', ['缇妲']],
    ['工房与红莲之塔', '阿加特参战时', [], { temporary: ['阿加特', '缇妲'] }],
    ['钟乳洞', '阵替阿加特进队', ['阵', '缇妲']],
    ['要塞行动', '要塞行动与章末', ['阿加特', '缇妲']],
  ],
  [
    ['王都开场', '开场双主角', []],
    ['武术大会', '大会正式战的四人', ['阵', '奥利维尔']],
    ['离宫突入', '离宫突入时只有双主角与阵', ['阵']],
    ['王城两组', '王城两组在连续战斗中不能互换装备', []],
  ],
  [
    ['入口四人', '入场即可用的四人队', []],
    ['据点换人', '回到据点找拉赛尔博士', [], { reserve: ['雪拉扎德', '阿加特', '阵', '缇妲'] }],
    ['逐层换装', '封印区域装备分层', []],
  ],
];
const left = new Set(['c5-1-3', 'c5-2-3', 'c6-1-2', 'c6-2-2', 'c7-1-3', 'c7-2-2']);

function moments(book, n, party) {
  const [primary, secondary] = party.tables;
  return profiles[n - 1].map(([label, phrase, companions, status = {}], i) => {
    const source = party.lines.find(l => l.raw.includes(phrase));
    if (!source) book.fail(party.line, '找不到在队时点 ' + phrase);
    const groups = n === 5 && i === 3 ? secondary.rows.map(r => r.cells[0].split('、')) : [];
    let members = [...duo, ...companions];
    if (groups.length) members = groups.flat();
    if (n === 6) members = primary.rows.map(r => r.cells[0]);
    return { label, line: source.line, members, groups, ...status };
  });
}

export function itinerary(book) {
  const records = Object.values(book.pages).filter(p => /^c\d+$/.test(p.entry));
  const actors = records.map(p => ({ key: p.entry, name: p.meta.sidebar.label, url: p.url }));
  const nodes = {};
  for (const p of records) {
    for (const s of p.sections.filter(s => /^c\d+-\d+-\d+$/.test(s.anchor))) {
      const id = s.anchor;
      const leave = left.has(id);
      const away = leave ? s.links.map(l => l.target).filter(t => t.startsWith('party-now-')) : [];
      if (leave && (s.tables.length || !away.length)) book.fail(s.line, '离队说明变化 ' + id);
      nodes[id] = { id, line: s.line, title: s.title, url: s.url, leave, away, origins: [] };
    }
  }
  const stops = profiles.map((_, i) => {
    const n = i + 1;
    const party = book.index['party-now-' + n];
    const stage = book.index['progress-' + n];
    const key = party.url.split('/').at(-2);
    const name = stage.title.split('：').at(-1);
    const fast = party.lines.find(l => l.raw.startsWith('**本章逐孔配装**'));
    const all = book.index['progress-' + n + '-loadouts'];
    if (!fast) book.fail(party.line, '快捷入口缺失');
    const parse = (line, quick) => {
      const entries = [];
      for (const [, label, id] of line.raw.matchAll(/\[([^\]]+)\]\(#(c\d+-[^)]+)\)/g)) {
        const person = actors.find(a => a.key === id.split('-')[0]);
        const node = nodes[id];
        if (!person || !node || node.leave || !(quick ? label.startsWith(person.name) : line.raw.startsWith('**' + person.name + '**'))) {
          book.fail(line.line, '错链或离队 ' + id);
        }
        entries.push({ id, label, name: person.name, href: node.url, line: line.line });
      }
      return entries;
    };
    const quick = parse(fast, true);
    const options = all.lines.flatMap(l => parse(l, false));
    if (quick.length !== [3,4,4,5,6,8][i] || options.length !== [7,9,10,15,18,17][i] ||
      new Set(options.map(o => o.id)).size !== options.length || quick.some(q => !options.some(o => o.id === q.id))) {
      book.fail(fast.line, '请核对快捷与备选链接 ' + name);
    }
    for (const { id } of options) nodes[id].origins.push({ key, name, url: party.url, quick: quick.some(q => q.id === id) });
    const times = moments(book, n, party);
    for (const t of times) {
      for (const member of [...t.members, ...t.guest ?? [], ...t.temporary ?? [], ...t.reserve ?? []]) {
        if (!actors.some(a => a.name === member)) book.fail(t.line, '未知队员 ' + member);
      }
    }
    return { n, key, name, title: stage.title, url: party.url, quick, options, times };
  });
  for (const node of Object.values(nodes)) {
    if (node.leave !== !node.origins.length) book.fail(node.line, '未归类配装 ' + node.id);
  }
  return { actors, nodes, stops };
}
