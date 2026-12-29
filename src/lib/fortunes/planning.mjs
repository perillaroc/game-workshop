// Rules shared by validation, the static reader and the offline edition.
export const ranks = ['E','E+','D','D+','C','C+','B','B+','A','A+','S','S+'];
export const subjects = ['sword','lance','axe','bow','fist','magic','faith','authority','foot','horse','armor','flight'];
export const profileId = id => id === 'centurio' ? 'profile-centurio' : id;
export const stageId = ({ part, route, no }) => ['prologue',route,'war-' + route,'salvation'][part] + '-' + no;
export const blocked = (person, job) => {
  if (person.access === 'deity') return '神祇保持固定战力，不安排资格考试。';
  if (person.access === 'locked') return '固定为' + person.job + '，不安排转职。';
  if (person.access === 'ground' && /骑兵|飞行/.test(job.type)) return '个人能力限制骑兵和飞行兵种。';
  if (job.female && person.sex === '男') return '该兵种限女性。';
  if (job.stage === '基础') return '基础身份不通过考试取得。';
  return '';
};
export const atRank = (has, want) => ranks.includes(want) && ranks.indexOf(has) >= ranks.indexOf(want);
export function qualification(job, state) {
  const need = ([skill, rank]) => !atRank(state[skill], rank);
  const all = job.all.filter(need);
  const any = job.any.length && job.any.every(need) ? job.any : [];
  return { all, any, enough: !all.length && !any.length };
}
export function examFacts(person, job, state) {
  const stop = blocked(person, job);
  const requirements = qualification(job, state.levels);
  const levelOK = !job.level || Number.isInteger(state.level) && state.level >= job.level;
  const renownOK = !job.renown || Number.isInteger(state.renown) && state.renown >= job.renown;
  const sexKnown = !job.female || person.sex === '女';
  const ready = !stop && state.open && state.hasTicket && renownOK && sexKnown;
  const pass = Number.isInteger(state.rate) && state.rate > 0 && state.rate <= 100;
  const special = job.stage === '神将' || job.name === '舞者';
  return { stop, requirements, levelOK, renownOK, sexKnown, recommended: requirements.enough && levelOK,
    // Only a confirmed, positive in-game rate permits an attempt. A special item needs full eligibility.
    canTry: !!(ready && pass && (!special || state.rate === 100 && requirements.enough && levelOK)) };
}
export function usable(person, job, skill) {
  if (!person || !job || person.access === 'deity') return false;
  if (job.name !== person.job && blocked(person, job)) return false;
  if (job.female && person.sex !== '女' && person.job !== job.name) return false;
  return skill === 'authority' || job.use.includes(skill);
}
export function verifyUse(person, job, skill, rank, state) {
  const reached = atRank(state.rank, rank);
  const permission = usable(person, job, skill);
  const learned = !!state.learned;
  const equipped = !!state.equipped;
  const deployed = !!state.deployed;
  // A rank is a lookup point. The save's confirmed learned list takes precedence after changes of route.
  return { reached, permission, learned, equipped, deployed, available: permission && learned && equipped && deployed };
}
export function splitCost(weapons, chosen) {
  const held = new Set();
  const total = { gold: 0, materials: {}, conflicts: [] };
  for (const pick of chosen) {
    const weapon = weapons.find(w => w.id === pick.id);
    if (!weapon || !pick.owner || !pick.owned) continue;
    if (held.has(pick.id)) { total.conflicts.push(pick.id); continue; }
    const { current, target } = pick;
    if (![current,target].every(x => Number.isInteger(x) && x >= 0 && x < weapon.tiers.length) || current > target) {
      total.conflicts.push(pick.id); continue;
    }
    held.add(pick.id);
    for (const t of weapon.tiers.slice(current + 1, target + 1)) {
      total.gold += t.gold;
      if (t.material) {
        const [key, qty] = t.material;
        total.materials[key] = (total.materials[key] || 0) + qty;
      }
    }
  }
  return total;
}
