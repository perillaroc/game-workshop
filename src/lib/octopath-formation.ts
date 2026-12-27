import handbook from '../data/octopath-handbook.json';
import { buildBook, masteryName } from './octopath-builds';

export const builds = buildBook(handbook);
const items = Object.values(handbook.sections).filter(s => s.href.includes('/appendix/equipment/') && s.title === s.number);
const paths = new Map(items.map(s => [s.number, s.href]));
const names = [...paths.keys()].sort((a, b) => b.length - a.length).map(name => name.replace(/[.*+?^${}|[\]\\]/g, '\\$&'));
export const gearLinks = { paths, pattern: new RegExp('(' + names.join('|') + ')', 'g') };

// Keep the appendix in sync with conditional equipment and the two kinds of extra slots.
interface Example { href: string; label: string }
export const examples = new Map<string, Example[]>();
function reference(item: string, example: Example) {
  if (!examples.has(item)) examples.set(item, []);
  examples.get(item)!.push(example);
}
for (const team of builds.teams.values()) {
  for (const seat of team.members) {
    const gear = [...(seat.gear + '。' + seat.change).matchAll(gearLinks.pattern)].map(m => m[0]);
    for (const item of new Set([...gear, ...seat.active.map(masteryName), ...seat.passive.map(masteryName)])) {
      reference(item, { href: seat.href, label: team.formation.number + ' ' + '①②③④'[seat.column - 1] + ' ' + seat.name });
    }
  }
}
for (const actor of [...handbook.companions, ...handbook.jobs]) {
  const route = builds.profiles.get(actor.identity);
  if (!route) continue;
  const path = actor.href.split('#')[0];
  for (const step of [...route.active, ...route.passive]) {
    reference(step.name, { href: path + '#mastery-' + actor.identity, label: actor.name + ' · 换槽' });
  }
  const gear = route.equipment.flatMap(step => [...step.why.matchAll(gearLinks.pattern)].map(m => m[0]));
  for (const item of new Set(gear)) reference(item, { href: path + '#gear-' + actor.identity, label: actor.name + ' · 换装' });
}

export const columnLabels = ['第一列', '第二列', '第三列', '第四列'];
const formations = new Map(handbook.formations.map(f => [f.id, f]));
const companions = new Set(handbook.companions.map(actor => actor.identity));

export function memberHref(member: { identity: string; href: string }, formationId: string) {
  if (!companions.has(member.identity)) return member.href;
  return trainingHref(member.href, formationId);
}

export function trainingHref(href: string, formationId: string, target?: string) {
  const [path, anchor] = href.split('#');
  return path + '?formation=' + encodeURIComponent(formationId) + '#' + (target ?? anchor);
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
