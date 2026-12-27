export const ranks = ['初来乍到', '心灵手巧', '得心应手', '独当一面', '炉火纯青', '职业大师', '绝世英雄'];

export function skillList(rows, profession) {
  return rows
    .filter((row) => row[2] === profession)
    .map((r) => ({
      code: r[0],
      chapter: r[1],
      name: r[4],
      cell: r[3],
      kind: r[5],
      text: r[6],
      cost: +r[7],
      gate: r[8],
      parent: r[9],
      x: +r[10],
      y: +r[11],
      step: +r[12],
      minLevel: +r[14],
      routeRank: ranks.indexOf(r[15]),
      note: r[16],
    }))
    .sort((a, b) => a.step - b.step);
}

export function points(route, budget, rank, order = null) {
  const learned = new Set(),
    result = [],
    skipped = [];
  const automatic = order === null;
  const byName = new Map(route.map((s) => [s.cell, s]));
  let used = 0;
  function why(s, example = false) {
    if (learned.has(s.cell)) return '已选';
    if (s.parent !== '起点' && !learned.has(s.parent)) return '先选 ' + s.parent;
    const required = example ? s.routeRank : ranks.indexOf(s.gate);
    if (rank < required) return '至少达到' + ranks[required];
    if (/^已学\d+$/.test(s.gate) && learned.size < Number(s.gate.slice(2)))
      return '需要先学 ' + s.gate.slice(2) + ' 格';
    if (used + s.cost > budget) return '还差 ' + (used + s.cost - budget) + ' 点';
    return '';
  }
  for (const s of automatic ? route : order.map((cell) => byName.get(cell)).filter(Boolean)) {
    const reason = why(s, automatic);
    if (reason) {
      skipped.push({ s, reason });
      if (automatic) break;
      continue;
    }
    learned.add(s.cell);
    used += s.cost;
    result.push({ ...s, spent: used });
  }
  return { result, learned, used, left: budget - used, why, skipped };
}
