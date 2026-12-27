import { calendarStatus, chapterName, chapterQuery, eventLabels, finalChapters, noFreeDay, progress, schools, wars } from './houses.mjs';
import { fromChapter, type CalendarItem } from './houses-reader';

const labels:Record<string,string> = { ...schools, ...wars };
const order = ['deadline','recommended','check','blocked','starting','prepare','active','catalogue','expired','upcoming'];
function formatRanges(keys:string[], data:CalendarItem) {
  return keys.map(key => {
    const [first,last] = data.ranges[key]!;
    const prefix = key === 'all' ? '' : labels[key] + ' ';
    const end = data.verify[key] ? '（建议，' + data.verify[key] + ' 章待核）' : '';
    return prefix + '第 ' + (first === last ? first : first + '–' + last) + ' 章' + end;
  }).join(' ／ ');
}

export function setupCalendar(root:HTMLElement) {
  const q = new URLSearchParams(location.search);
  const state = progress(q);
  const back = fromChapter(root);
  const { house, route, n, paid } = state;
  const name = q.get('person')?.trim() ?? '';
  const all = q.get('scope') === 'all';
  const time = q.get('time');
  const form = root.querySelector<HTMLFormElement>('.event-form')!;
  const houseField = form.querySelector<HTMLSelectElement>('[name=house]')!;
  const routeField = form.querySelector<HTMLSelectElement>('[name=route]')!;
  const chapter = form.querySelector<HTMLSelectElement>('[name=chapter]')!;
  const range = form.querySelector<HTMLSelectElement>('[name=time]')!;
  const scope = form.querySelector<HTMLInputElement>('[name=scope]')!;
  scope.checked = all;
  form.querySelector<HTMLInputElement>('[name=dlc]')!.checked = paid;
  form.querySelector<HTMLInputElement>('[name=person]')!.value = name;
  houseField.value = house;
  routeField.value = route;
  chapter.value = n === null ? '' : String(n);
  range.value = time ?? '';
  const refresh = () => {
    const current = chapter.value === '' ? null : Number(chapter.value);
    const academy = current !== null && current <= 12;
    const branch = houseField.value === 'be' && current === 12;
    houseField.hidden = houseField.disabled = scope.checked || !academy;
    routeField.hidden = routeField.disabled = scope.checked || (academy && !branch);
    for (const option of routeField.options) option.disabled = branch && ['am','vw'].includes(option.value);
    if (routeField.selectedOptions[0]?.disabled) routeField.value = '';
    const last = finalChapters[routeField.value as keyof typeof finalChapters];
    for (const option of chapter.options) option.disabled = !routeField.disabled && !branch && !!last && +option.value > last;
    range.hidden = range.disabled = current === null;
    // Widening a query must not discard the origin of the return link.
    if (scope.checked) {
      houseField.disabled = !academy;
      routeField.disabled = academy && !branch;
    }
  };
  scope.onchange = chapter.onchange = houseField.onchange = routeField.onchange = refresh;
  refresh();
  const clear = form.querySelector<HTMLAnchorElement>('[data-clear]')!;
  if (back) {
    const reset = chapterQuery(state);
    if (n !== null && n > 12) reset.set('route', route);
    clear.search = reset.toString();
    clear.hash = location.hash;
  }
  const caption = n === null ? '全部章节' : chapterName(n);
  root.querySelector('[data-dates-label]')!.textContent = (all ? '全部路线' : labels[house] || labels[route] || '共通')
    + (house === 'be' && route && !all ? ' · ' + labels[route] : '') + ' · ' + caption;
  const help = root.querySelector('[data-dates-help]')!;
  if (!all && n !== null && n > 12 && !route) help.textContent = '请先选战争路线，或勾选「查全部路线」。';
  else if (!all && n !== null && route && n > finalChapters[route as keyof typeof finalChapters]) {
    help.textContent = labels[route] + '只到第 ' + finalChapters[route as keyof typeof finalChapters] + ' 章，请重选。';
  } else if (route && noFreeDay(route,n) && !all) help.textContent = '本章没有自由出击日。这里只列跨期条件，下一章再排。';
  else if (!house && !route && !all) help.textContent = '只列学院共通事项。选定章节与学级，或选路线后，可查专属外传。';
  let hits = 0, events = 0, battles = 0;
  for (const person of root.querySelectorAll<HTMLElement>('[data-person]')) {
    person.hidden = !person.dataset.person!.includes(name) || (!paid && person.hasAttribute('data-paid'));
    if (person.hidden) continue;
    hits++;
    if (route && !all && (n === null || n >= 12)) {
      person.querySelector<HTMLElement>('[data-current-state="' + route + '"]')!.hidden = false;
    }
    if (!back && route) person.querySelector('a')!.search = '?route=' + route;
  }
  const list = root.querySelector<HTMLDetailsElement>('[data-event-list]')!;
  for (const el of list.querySelectorAll<HTMLElement>('[data-event]')) {
    const data = JSON.parse(el.dataset.date!) as CalendarItem;
    const date = calendarStatus(data, state, all);
    if (!date || (name && ![el.dataset.title,el.dataset.actors,...Array.from(el.querySelectorAll('p'), p => p.textContent)]
      .some(text => text?.includes(name)))) continue;
    if (time === 'expired' ? date.status !== 'expired'
      : time !== 'all' && !name && ['upcoming','expired'].includes(date.status)) continue;
    el.hidden = false;
    events++;
    if (el.dataset.kind === '外传') battles++;
    el.dataset.status = date.status;
    el.style.order = String(order.indexOf(date.status) * 2 + Number(el.dataset.kind === '外传'));
    const when = eventLabels[date.status as keyof typeof eventLabels];
    el.querySelector('[data-time-label]')!.textContent = when + ' · ' + el.dataset.kind + '　' + formatRanges(date.keys, data);
    const silver = el.querySelector<HTMLElement>('[data-silver]');
    if (silver) silver.hidden = !all && route !== 'ss';
    const related = el.querySelector<HTMLAnchorElement>('[data-calendar-link]');
    if (related) {
      const params = new URLSearchParams(q);
      params.delete('time');
      params.set('person', related.dataset.relatedTitle!);
      // A pre-split, common reminder can refer to a later route-specific
      // battle. Make that explicit before expanding the search scope.
      if (!route && el.dataset.kind === '前置' && !all) {
        params.set('scope','all');
        related.textContent += '（查看各路线）';
      }
      related.search = params.toString();
    }
  }
  const results = list.querySelector('.calendar-results')!;
  const visible = [...results.querySelectorAll<HTMLElement>('[data-event]:not([hidden])')];
  // Keyboard and screen-reader traversal should follow the displayed order.
  results.append(...visible.sort((a,b) => Number(a.style.order) - Number(b.style.order)));
  root.querySelector<HTMLElement>('[data-extra]')!.hidden = !all;
  root.querySelector<HTMLElement>('[data-no-events]')!.hidden = !!events;
  root.querySelector('[data-calendar-count]')!.textContent = ' · ' + battles + ' 场外传，' + (events - battles) + ' 项提醒';
  root.querySelector('[data-people-count]')!.textContent = hits + ' 名角色 · ' + events + ' 个日历事项';
  const show = () => {
    list.open = location.hash === '#events' || (!['#support','#recruit','#trial'].includes(location.hash) && (!!name || n !== null));
    const gate = root.querySelector<HTMLDetailsElement>('#trial')!;
    if (location.hash === '#trial' || location.hash.startsWith('#gate-')) gate.open = true;
    for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href^="#gate-"]')) link.onclick = () => { gate.open = true; };
  };
  show();
  root.closest('.guide-reader')?.addEventListener('locate', show);
}
