// Only use changes described in the book. A three-person fallback makes no
// promise about who can fill the reserve slots.
const trios = {
  T01: [['缺村雨，优先输出','伊吕波 丽日 拓弥'],['缺村雨，补回复','伊吕波 丽日 铃']],
  T02: [['缺草津','伊吕波 丽日 玛罗']],
  T03: [['冬村之前','伊吕波 玛罗 飞燕']],
  T04: [['缺吹雪','丽日 翡翠 伊吕波']],
  T05: [['缺皮莉卡','渡濑 丽日 村雨']],
  T06: [['只有两格','追岚 玛罗']],
  T07: [['缺皮莉卡','村雨 祭 妃那']],
  T08: [['妃那缺席或未到 30 级','伊吕波 玛罗 小太郎']],
  T09: [['缺草津','萨扎 八千代 追岚']],
  T10: [['缺草津','追岚 八千代 小太郎']],
  T11: [['村雨未到 20 级','祭 八千代 拓弥']],
  T12: [['缺妃那','伊吕波 八千代 翡翠']],
  T13: [['皮莉卡固定同行','伊吕波 玛罗 皮莉卡']],
  T14: [['频繁回村','飞燕 玛罗 伊吕波']],
  T15: [['练铃','伊吕波 玛罗 铃'],['练拓弥','伊吕波 玛罗 拓弥'],['练草津','伊吕波 玛罗 草津']],
  T16: [['推进太慢','伊吕波 丽日 拓弥']],
  T17: [['缺水牛','伊吕波 玛罗 村雨']],
  T18: [['只有陆','伊吕波 陆 村雨'],['只有露','伊吕波 玛罗 露']],
  T19: [['未装联动','伊吕波 玛罗 村雨']],
};

export function formations(data, key) {
  const { slots, alt } = data.teams[key];
  const slot = name => slots.find(s => s[0] === name) ?? [name, data.roles[name].role, data.roles[name].first];
  const list = [];
  function add(id, label, people, note) {
    if (people.length !== new Set(people).size) throw new Error(key + ' 人员重复');
    list.push({ id, label, members: people.map(slot), note });
  }
  const members = slots.map(s => s[0]);
  add('base', '原队 · 六人轮换', members, '');
  add('trio', '候补未开放 · 只看前三人', members.slice(0, 3), '');
  for (const [i, [label, names]] of (trios[key] ?? []).entries()) {
    add('alt' + (i + 1), label, names.split(' '), alt[1] + '。' + alt[2]);
  }
  if (key === 'T20') {
    add('murasame', '村雨缺席', ['伊吕波','玛罗','妃那','萨扎','草津','拓弥'], '妃那提前到 3 号，拓弥补上 6 号。');
    add('maru', '玛罗缺席', ['伊吕波','八千代','村雨','萨扎','草津','妃那'], '八千代补回复，失去玛罗的削弱。');
  }
  for (const [name, role] of Object.entries(data.roles)) {
    if (role.switch?.[0] !== key) continue;
    const [, pos, outgoing, note] = role.switch;
    if (members[pos - 1] !== outgoing) throw new Error(key + ' 替补位置有误');
    const next = [...members];
    next[pos - 1] = name;
    add('sub-' + role.key.replace('.', '-'), name + ' 换下' + outgoing, next, note);
  }
  return list;
}

export function lineup(variants, mode, step) {
  const selected = variants.find(v => v.id === (mode || 'base'));
  const plan = selected ?? variants[0];
  const full = plan.members.length === 6;
  const n = selected && full && /^[0-6]$/.test(String(step)) ? Number(step) : 0;
  const order = plan.members.map((member, i) => ({ name: member[0], role: member[1], hint: member[2], pos: i + 1 }));
  const current = [...order.slice(n), ...order.slice(0, n)];
  const change = n ? order[n - 1].name + ' → ' + current[2].name : '出村';
  return { plan, step: n, full, front: current.slice(0, 3), bench: current.slice(3), change };
}

export function nextMilestone(growth, kind, value) {
  const rows = growth.filter(entry => entry[0] === kind).sort((a,b) => a[1] - b[1]);
  const next = rows.find(entry => entry[1] > value);
  return { count: rows.length, reached: rows.filter(r => r[1] <= value).length,
    next: next ? rows.filter(r => r[1] === next[1]) : [] };
}

export function choices(data, { member = '', stage = '', style = '', element = '', battle = '' } = {}) {
  const progress = data.stages.find(s => s.title === stage);
  const cells = [data.styles.find(r => r[0] === style), data.elements.find(r => r[0] === element),
    data.battles.find(r => r[0] === battle)].filter(Boolean);
  const keys = cells.map(row => new Set(row.slice(1).join(' ').match(/T\d\d/g) ?? []));
  return Object.keys(data.teams).filter(k => {
    const team = data.teams[k];
    if (member && !team.slots.some(s => s[0] === member) && data.roles[member]?.switch?.[0] !== k) return false;
    if (progress) {
      const i = data.stages.indexOf(progress);
      if (i < 4) {
        const first = ['春村', '夏村', '秋村', '冬村'].findIndex(p => team.pick.startsWith(p));
        if (first < 0 || first > i || k === 'T20') return false;
      } else if (i !== 4 && !progress.teams.includes(k)) return false;
    }
    return keys.every(set => set.has(k));
  });
}
