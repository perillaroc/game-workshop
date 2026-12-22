import { nextMission } from './houses-archers.mjs';
import { deployment, enlistment } from './houses-enlist.mjs';

// Keep the full book on the build side. A comparison requests only its own two records.
export function dossier(panels, profile) {
  const { id, name, url, windows, side, fixed, paid } = profile;
  const { mode, direction, train, trait, stats, notes, learned } = panels[id];
  const skills = learned.groups.map(({ category, empty, skills }) => ({
    category, empty,
    skills:skills.map(({ name, label, subject, level, caveat }) => ({ name, label, subject, level, caveat })),
  }));
  const builds = panels.characters.rows.find(r=>r.id===id)?.builds;
  return { id, name, url, windows, side, fixed, paid, mode, direction, train, trait, stats, notes, skills, ...(builds ? {builds} : {}) };
}

export function pairSelection(query, known) {
  let invalid = false;
  const [left, right] = ['left','right'].map(key => {
    const id = query.get(key);
    if (!query.has(key)) return '';
    if (query.getAll(key).length === 1 && known.includes(id)) return id;
    invalid = true;
    return '';
  });
  const repeated = !!left && left === right;
  return { left, right:repeated ? '' : right, invalid:invalid || repeated };
}

export function comparePeople(people, state, move) {
  const next = nextMission(state);
  return people.map(p => {
    const entry = enlistment(p,state);
    const field = deployment(p,state,entry);
    const learned = p.skills.flatMap(group => group.skills).find(s => s.name === move);
    const requirement = learned ? learned.subject + ' ' + learned.level : '';
    return { id:p.id, field, entry, requirement, next:next && deployment(p,next) };
  });
}
