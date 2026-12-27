import { chapterBack, chapterQuery, progress, validChapter } from './houses.mjs';

export type Progress = ReturnType<typeof progress>;
export interface RecruitProfile {
  id:string; name:string; url:string; line:number; school:string; paid:boolean;
  windows:Record<string,{kind:string;first?:number;last?:number;recall?:number;persuade?:number;auto?:number;leave?:number;conditional?:boolean;reinforcement?:boolean}>;
  fixed:Record<string,string>; attribute:string; subject:string; side:number; female:boolean; inheritedB:boolean;
  limits:{grade:string;need:number;rank:string}[];
}
export interface CalendarItem {
  id:string; line:number; title:string; category:string; kind:string; group:string; paid:boolean;
  actors:string; related:string; period:string; action:string; result:string; roles?:string; story?:string; silver?:string;
  ranges:Record<string,number[] | undefined>; verify:Record<string,number | undefined>;
}
type Dates = Pick<CalendarItem,'kind' | 'paid' | 'ranges' | 'verify'>;
export function dateData({ kind, paid, ranges, verify }:Dates) {
  return JSON.stringify({ kind, paid, ranges, verify });
}
export const guide = '/games/fire-emblem-three-houses/guide/';
const teams = guide + 'summary/teams/';

export function queryTerms(text:string) {
  return text.toLowerCase().trim().split(/\s+/).filter(Boolean);
}

export function matchesTerms(terms:string[], keywords:string) {
  const text = keywords.toLowerCase();
  return terms.every(term => text.includes(term));
}

export function setChapterLink(a: HTMLAnchorElement, state: Progress) {
  const url = new URL(a.dataset.originalLink ??= a.href);
  if (url.origin !== location.origin || !url.pathname.startsWith(guide)) return;
  if (url.pathname === teams) {
    if (url.hash === '#black-eagles') {
      url.search = chapterQuery({ ...state, n:11, house:'be', route:'' }).toString();
    } else if (url.hash === '#academy' && state.n !== null) {
      const school = state.route === 'am' ? 'bl' : state.route === 'vw' ? 'gd' : 'be';
      url.search = chapterQuery(state.n <= 12 ? state : { ...state, n:12, house:school }).toString();
    } else if (!url.hash || (state.n !== null && state.n > 12 && url.hash === '#' + state.route)) {
      const back = chapterBack(teams, state);
      a.href = back.href;
      return;
    } else if (state.paid) url.searchParams.set('dlc','1');
  } else {
    const detail = !url.pathname.endsWith('/reference/recruitment/');
    const q = chapterQuery(state, detail);
    if (!detail && state.n !== null && state.n > 12) q.set('route', state.route);
    for (const [key,value] of url.searchParams) if (!q.has(key)) q.set(key,value);
    url.search = q.toString();
  }
  a.href = url.href;
}

export function updateLinks(root: ParentNode, state: Progress) {
  for (const a of root.querySelectorAll<HTMLAnchorElement>('a[data-related]')) setChapterLink(a, state);
  // Only touch handbook shortcuts and directory links, never the article,
  // canonical URLs, external destinations or another game's navigation.
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.sidebar-content a, .pagination-links a')) {
    if (!a.pathname.startsWith(guide)) continue;
    if (a.pathname === teams || /\/(?:characters|reference\/(?:learnsets|recruitment))\/$/.test(a.pathname)
      || /\/(?:blue-lions|black-eagles|golden-deer|ashen-wolves|church)\/[^/]+\/$/.test(a.pathname)) {
      setChapterLink(a, state);
    }
  }
}

export function readChapter(q:URLSearchParams, detail = false) {
  const state = progress(q);
  const { n, house, route } = state;
  if (n === null || !validChapter(state)) return;
  const academy = n <= 12;
  if (['from','route','house','dlc'].some(key=>q.getAll(key).length>1)) return;
  if ((detail || q.has('from')) && q.get('from') !== (academy ? 'academy' : 'teams')) return;
  if (q.get('house') && (!house || !academy)) return;
  if (q.get('route') && route !== q.get('route')) return;
  if (q.get('dlc') && !['0','1'].includes(q.get('dlc')!)) return;
  return state;
}

export function fromChapter(panel: HTMLElement, crossReference=false) {
  const q = new URLSearchParams(location.search);
  const detail = panel.matches('[data-officer], .build-page');
  if (detail && (q.has('battle') || q.has('step'))) return;
  const state = readChapter(q,detail);
  if (!state) return;
  // Direct mission links only refer to characters available on that route.
  // Search results and equipment lists also include cross-route references.
  const routes = panel.dataset.availableRoutes?.split(' ');
  if (!crossReference && routes && state.n !== null && state.n > 12 && !routes.includes(state.route)) return;
  const back = panel.querySelector<HTMLAnchorElement>('[data-back]')!;
  const link = chapterBack(teams, state);
  back.href = link.href;
  back.textContent = link.text;
  back.hidden = false;
  updateLinks(panel, state);
  return state;
}

// A query form edits its own filters while preserving chapter context. Do not
// re-add a route when the user has chosen to clear it.
export function keepChapter(form: HTMLFormElement, state: Progress) {
  const context = chapterQuery(state, true);
  form.addEventListener('formdata', event => {
    for (const [key,value] of context) if (!event.formData.has(key)) event.formData.set(key,value);
  });
  for (const a of form.querySelectorAll<HTMLAnchorElement>('a[href="?"]')) a.search = context.toString();
}

export function bindBranch(form: HTMLFormElement) {
  const house = form.querySelector<HTMLSelectElement>('[name=house]')!;
  const chapter = form.querySelector<HTMLSelectElement>('[name=chapter]')!;
  const route = form.querySelector<HTMLSelectElement>('[name=route]')!;
  const refresh = () => {
    const show = house.value === 'be' && chapter.value === '12';
    route.hidden = route.disabled = !show;
    if (!show) route.value = '';
  };
  house.addEventListener('change', refresh);
  chapter.addEventListener('change', refresh);
  refresh();
  return refresh;
}
