// A slot in a worked example can be replaced once. It cannot increase the battle limit.
export function lateParty(example, options, chosen, battle) {
  if (![0,1].includes(battle) || !example?.roles?.length ||
      example.limit !== example.roles.length + example.crew.length || new Set(example.crew).size !== example.crew.length) return null;
  const selected = new Set(chosen);
  const slots = [...example.roles], swaps = [], occupied = new Set(example.crew);
  for (const entry of options) {
    if (!selected.has(entry.id)) continue;
    const role = entry.seats[battle];
    const i = slots.indexOf(role);
    if (i === -1 || occupied.has(entry.id) || slots.lastIndexOf(role) !== i) return null;
    slots[i] = null;
    occupied.add(entry.id);
    swaps.push({id:entry.id,role});
  }
  if (swaps.length !== selected.size) return null;
  return {swaps,open:slots.filter(Boolean),occupied:[...occupied],limit:example.limit};
}
