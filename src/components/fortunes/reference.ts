import { normalize } from '../../lib/fortunes/paths';
import { agenda, day, includeDate } from '../../lib/fortunes/schedule.mjs';
const filter = document.querySelector<HTMLElement>('.fw-filter');
if (filter) {
  const search = filter.querySelector('input')!;
  const select = filter.querySelector('select');
  const date = filter.querySelector<HTMLInputElement>('#fw-day');
  const scope = filter.querySelector<HTMLSelectElement>('#fw-when');
  const count = filter.querySelector('output')!;
  const rows = Array.from(document.querySelectorAll<HTMLElement>('.fw-ref [data-entry]'));
  const current = new URL(location.href);
  filter.hidden = false;
  search.value = (current.searchParams.get('find') || '').slice(0, 80);
  if (select) select.value = current.searchParams.get('line') || '';
  if (select && select.selectedIndex < 0) select.value = '';
  if (date) date.value = current.searchParams.get('day')?.slice(0,8) || '';
  if (scope) scope.value = current.searchParams.get('when') || '';
  if (scope && scope.selectedIndex < 0) scope.value = '';
  const timing = new Map(rows.map(row => [row,
    Array.from(row.querySelectorAll<HTMLElement>('[data-slot]'), el => ({
      el, terms:normalize(el.textContent || ''), label:el.querySelector('b,a')?.textContent || '',
      dates: JSON.parse(el.dataset.windows!),
    }))
  ]));
  function update() {
    const value = date?.value.trim() || '';
    const valid = day(value) !== null;
    const when = valid ? scope?.value || '' : '';
    const warning = value && !valid ? '请输入有效月日，如 9/17。' : !value && scope?.value ? '请先填写月日。' : '';
    date?.setAttribute('aria-invalid', String(!!warning));
    const words = search.value.trim().split(/\s+/).map(normalize);
    const view = select?.value || '';
    let matches = 0;
    rows.forEach(row => {
      const haystack = normalize(row.dataset.terms!);
      row.hidden = (!!view && !row.dataset.line?.split(' ').includes(view)) || !words.every(w => haystack.includes(w));
      const options = row.querySelectorAll<HTMLElement>('[data-scout]');
      if (options.length) {
        for (const item of options) item.hidden = !!view && item.dataset.scout !== view;
        // Keep a material search tied to the chosen route, even if another row uses that material.
        if (view && !row.hidden) {
          const selected = Array.from(options).find(item => item.dataset.scout === view);
          const context = normalize([row.querySelector('summary')?.textContent, selected?.textContent].join(' '));
          row.hidden = !words.every(w => context.includes(w));
        }
      }
      const spots = Array.from(row.querySelectorAll<HTMLElement>('[data-spot]'));
      if (spots.length) {
        for (const spot of spots) spot.hidden = !!view && !(spot.dataset.spot === 'all' && view !== 'shared') && !spot.dataset.spot?.split(' ').includes(view);
        const subset = normalize([row.querySelector('summary b')?.textContent, ...spots.filter(s=>!s.hidden).map(s=>s.textContent)].join(' '));
        row.hidden = !spots.some(s=>!s.hidden) || !words.every(w=>subset.includes(w));
      }
      const slots = timing.get(row)!;
      if (slots.length) {
        const notes = [];
        let shown = false, urgent = false;
        for (const {el,label,terms,dates} of slots) {
          const result = agenda(value, dates, el.dataset.finish || null, el.dataset.check || null);
          const wrong = !!view && el.dataset.slot !== view;
          el.hidden = wrong || !includeDate(result, when) || !words.every(w => haystack.includes(w) || terms.includes(w));
          if (!el.hidden) {
            shown = true;
            if (result.hint) notes.push(label + '　' + result.hint);
            urgent ||= result.urgent;
          }
        }
        row.hidden = !shown;
        row.toggleAttribute('data-urgent',urgent);
        row.querySelector<HTMLElement>('[data-agenda-hint]')!.textContent = notes.join('  /  ');
      }
      if (!row.hidden) matches++;
    });
    const only = matches===1 && search.value.trim() && rows.find(row=>!row.hidden);
    if (only instanceof HTMLDetailsElement) only.open=true;
    count.textContent = warning + (matches ? '显示 ' + matches + ' / ' + rows.length + ' 条' : '暂无匹配，清空或更换关键词。');
    const url = new URL(location.href);
    for (const [key, v] of [['find', search.value.trim()], ['line', view], ['day', valid ? value : ''], ['when',when]]) {
      if (v) url.searchParams.set(key, v);
      else url.searchParams.delete(key);
    }
    if (rows.some(row => row.hidden && row.id === url.hash.slice(1))) url.hash = '';
    history.replaceState(history.state, '', url);
    document.dispatchEvent(new Event('fortunes-change'));
  }
  date?.addEventListener('input', update);
  scope?.addEventListener('change', update);
  search.addEventListener('input', update);
  select?.addEventListener('change', update);
  filter.querySelector('button')!.addEventListener('click', () => {
    search.value = '';
    if (date) date.value = '';
    if (scope) scope.value = '';
    if (select) select.value = '';
    update(); search.focus();
  });
  update();
  const target = rows.find(row => row.dataset.entry === location.hash.slice(1));
  if (target && !target.hidden) {
    if (target instanceof HTMLDetailsElement) target.open = true;
    target.scrollIntoView({ block: 'start' });
  }
}
