// Server-only. Do not import the manuscripts into interactive components' client scripts.
import library from '../../data/fortunes/library.json';
export const facts = library.facts;
export const { people, vocabulary, weapons, recruitment, sources } = facts;
type Encounter = { limit?: number; map: string | null; fixed: string[]; freeSlots: number | null; guests: string[] | null; allies?: string[] };
type Stage = Omit<typeof facts.progress[number], 'encounters'> & { encounters: Encounter[] };
export const progress: Stage[] = facts.progress;
export const labels: Record<string, string> = { ...Object.fromEntries(people.map(p => [p.id, p.name])), ...vocabulary.guests };
export const groupLabels: Record<string, string> = vocabulary.groupLabels;
export const routeNames: Record<string, string> = vocabulary.routes;
export const routeStarts = [
  {id:'cai', focus:'邀请同伴、捕获坐骑', chapter:7, moment:'保住四名客将'},
  {id:'dietrich', focus:'刃鸣探索、强化战技', chapter:8, moment:'海上搜索与撤离'},
  {id:'theodora', focus:'招募和派遣军团兵', chapter:10, moment:'宝珠争夺与持有数'},
  {id:'leda', focus:'巡回演出与舞者转职', chapter:9, moment:'舞者与招募委托'},
] as const;
export const roleName = (id: string) => people.find(p => p.id === id)?.name ?? '';
export const namesFor = (ids: string[] | null) => ids?.length ? ids.map(id => labels[id]).join('、') : ids === null ? '待核' : '未列';
export const stepName = (x: typeof progress[number]) => (x.part === 0 ? '序幕' : x.part === 3 ? '救世篇' :
  (x.part === 2 ? '战争篇 · ' : '') + routeNames[x.route]) + ' 第 ' + x.no + (x.part === 3 ? ' 区分' : ' 章');
export const taskName = (id: string) => facts.quests.find(q => q.id === id)?.name ?? '';
export const material = (pair: (string | number)[] | null) => pair ? pair.join(' ×') : '—';

export const manuscripts = library.pages;
export const chapterFor = (id: string) => manuscripts.find(p => 'stage' in p && p.stage === id);
export const roleById = new Map(people.map(p => [p.id, p]));
export const profiles = new Map(facts.profiles.map(p => [p.id, p]));
export const study = new Map(facts.training.map(p => [p.id, p]));
export const jobs = new Map(facts.classes.map(j => [j.name,j]));
export const actionByName = new Map(facts.actions.map(s => [s.name,s]));
export const labelsFor: Record<string, string> = vocabulary.terms;
export const roleLabel = (code: string) => labelsFor[code] ?? code;
export const condition = (rows: string[][], join: string) => rows.map(([key, rank]) => roleLabel(key) + ' ' + rank).join(join);
export function examText(job: typeof facts.classes[number]) {
  return [condition(job.all, ' ＋ '),job.any.length ? '任选一项（' + condition(job.any,' / ') + '）' : ''].filter(Boolean).join(' ＋ ') || '按初始身份';
}
export const abilityStats = (name: string) => {
  const a = actionByName.get(name);
  if (!a) return '';
  const pair = (label:string,value:string|null) => value !== null ? label + ' ' + value : '';
  return [pair('射程',a.range),pair(a.kind === '战技'?'耗耐久':'基础次数',a.uses),pair('威力',a.pow),
    pair('命中',a.hit),pair('必杀',a.crit),pair('重量',a.weight)].filter(Boolean).join(' · ');
};
export const levelsFor = (person: string, skill: string) => study.get(person)?.lines.find(row => row.skill === skill);
export const milestone = (id: string,name: string) => {
  const subject = study.get(id)?.lines.find(l => l.learned.some(([,value]) => value === name));
  const rank = subject?.learned.find(([,value]) => value === name)?.[0];
  return subject && rank ? roleLabel(subject.skill) + ' ' + rank : id === 'anna' && name === '猛攻' ? '战象兵' : '见个人记录';
};
export const sourceById = new Map(sources.map(x => [x.id,x]));
export const inspectors = facts.profiles.filter(x => x.access !== 'deity').map(p => {
  const base = Object.fromEntries((study.get(p.id)?.lines ?? []).map(l => [l.skill,l.base]));
  return { id:p.id, name:roleName(p.id), job:p.job, access:p.access, sex:p.sex, base, level:p.level };
});
export const byTerm = (url: string, term: string, anchor = 'records') => url + '?find=' + encodeURIComponent(term) + '#' + anchor;

export const deployment = new Map(facts.sorties.map(row=>[row.id,row]));
export const battleByKey = new Map(facts.battles.map(row=>[row.id,row]));
export const battleFor = (id: string) => battleByKey.get(deployment.get(id)!.battle)!;
export const storyLink = (id:string) => chapterFor(id)!.id;
export const displayStage = (n: Stage) => n.part >= 2 ? battleFor(n.id).tag : n.title;

// Retain the exact in-game spelling in the body and index, but keep editorial headings declarative.
const taskCaptions: Record<string,string> = {
  'ever-employed-a-blacksmith':'拜访打铁铺',
  'missing-master':'寻找老爷',
};
export const taskCaption = (q: {id:string;name:string}) => taskCaptions[q.id] ?? q.name;
