import { chapterQuery, finalChapters, progress, validChapter } from './houses.mjs';
import { progressLabel } from './houses-enlist.mjs';

export const planState = () => progress(new URLSearchParams(location.search));

export function bindProgress(root: HTMLElement, anchor: string, extra?: () => URLSearchParams) {
  const state = planState();
  const area = root.querySelector<HTMLElement>('[data-progress-picker]')!;
  const toggle = area.querySelector<HTMLButtonElement>('[data-edit-progress]')!;
  const form = area.querySelector<HTMLFormElement>('[data-pick-progress]')!;
  const house = form.querySelector<HTMLSelectElement>('[data-pick-house]')!;
  const chapter = form.querySelector<HTMLSelectElement>('[data-pick-chapter]')!;
  const route = form.querySelector<HTMLSelectElement>('[data-pick-route]')!;
  const paid = root.querySelector<HTMLInputElement>('[data-pick-paid]')!;
  const separatePass = !area.contains(paid);
  const valid = validChapter(state);
  const complete = valid && state.n !== null && (state.n === 0 || (state.n <= 12 && state.house && !(state.n === 12 && state.house === 'be' && !state.route))
    || (state.n > 12 && state.route));
  const summary = valid ? progressLabel(state) + (state.paid && !separatePass ? ' · 含扩展票' : '') :
    separatePass ? '按章节核对出击' : '选择查阅章节';
  area.querySelector('[data-progress-label]')!.textContent = summary;
  chapter.value = valid ? String(state.n) : '';
  route.value = state.route;
  house.value = state.house;
  paid.checked = state.paid;
  const reveal = (open:boolean) => {
    form.hidden = !open;
    toggle.textContent = open ? '收起' : valid ? '改章节' : '选章节';
    toggle.setAttribute('aria-expanded',String(open));
  };
  toggle.onclick = () => { reveal(form.hidden); if (!form.hidden) chapter.focus(); };
  function refresh() {
    const n = Number(chapter.value);
    const split = n === 12 && house.value === 'be';
    house.parentElement!.hidden = house.disabled = n > 12 || chapter.value === '0';
    route.parentElement!.hidden = route.disabled = n <= 12 && !split;
    house.required = !house.disabled;
    route.required = !route.disabled;
    for (const option of route.options) {
      option.hidden = option.disabled = split && ['am','vw'].includes(option.value);
    }
    if (route.selectedOptions[0]?.disabled) route.value = '';
    const last = !route.disabled && !split && finalChapters[route.value as keyof typeof finalChapters];
    for (const option of chapter.options) option.disabled = !!last && Number(option.value) > last;
    if (last && n > last) chapter.value = '13';
  }
  chapter.onchange = house.onchange = route.onchange = refresh;
  refresh();
  reveal(!complete && !separatePass);
  form.onsubmit = e => {
    e.preventDefault();
    const q = new URLSearchParams({ chapter:chapter.value });
    if (!house.disabled) q.set('house',house.value);
    if (!route.disabled) q.set('route',route.value);
    if (paid.checked) q.set('dlc','1');
    const next = progress(q);
    if (next.n === null || !validChapter(next)) return;
    const detail = anchor !== 'trial';
    const out = chapterQuery(next,detail);
    if (!detail && next.n > 12) out.set('route',next.route);
    for (const [key,value] of extra?.() ?? []) out.set(key,value);
    location.assign('?' + out.toString() + '#' + anchor);
  };
  return state;
}
