import handbook from '../data/octopath-handbook.json';

export const columnLabels = ['第一列', '第二列', '第三列', '第四列'];
const formations = new Map(handbook.formations.map(f => [f.id, f]));
const companions = new Set(handbook.companions.map(actor => actor.identity));

export function memberHref(member: { identity: string; href: string }, formationId: string) {
  if (!companions.has(member.identity)) return member.href;
  const [path, anchor] = member.href.split('#');
  return path + '?formation=' + encodeURIComponent(formationId) + '#' + anchor;
}

export function formationsFor(memberId: string) {
  const actor = [...handbook.companions, ...handbook.jobs].find(a => a.identity === memberId || a.href.endsWith('#' + memberId));
  return (actor?.openingPositions ?? []).map(seat => {
    const formation = formations.get(seat.formation)!;
    const pair = formation.columns[seat.column - 1];
    return {
      id: formation.id,
      stage: formation.stage,
      href: seat.href,
      label: formation.label,
      position: columnLabels[seat.column - 1] + ' · ' + seat.rank,
      partner: pair[seat.rank === '前排' ? 1 : 0],
      detail: formation.pairGuides[seat.column - 1],
    };
  });
}
