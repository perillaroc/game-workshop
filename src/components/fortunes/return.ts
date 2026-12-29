import { pages } from '../../lib/fortunes/catalog';
import { home } from '../../lib/fortunes/paths';

const header = document.querySelector<HTMLElement>('[data-fw-id]');
if (header) {
  const here = header.dataset.fwId!;
  const params = new URLSearchParams(location.search);
  const from = params.get('from');
  const term = params.get('q')?.trim().slice(0, 100);
  const source = pages.find(p => p.id === from && from !== here);
  const isSearch = from === 'quick' && !!term;
  const via = pages.find(p => p.id === params.get('via') && p.id !== here && p.id !== from);
  const route = header.querySelector<HTMLAnchorElement>('#fw-origin')!;
  const sub = header.querySelector<HTMLAnchorElement>('#fw-via')!;
  const recipient = (id: string) => ['aurora', 'smyrnos', 'jurah', 'anna'].includes(id);
  const origin = source?.id ?? (isSearch ? 'quick' : here);
  const chain = recipient(here) && origin !== here ? here : via?.id;
  const chapter = pages.find(p => p.id === here && p.group === 'story');

  // Keep the selected reference row and filters when following a chapter, person or task.
  // Only data keys are passed back. All return paths still come from the catalogue.
  const reference = pages.find(p => p.id === origin && p.group === 'reference');
  const safeId = (value?: string | null) => value && /^[a-z0-9-]{1,96}$/.test(value) ? value : '';
  const safeLine = (s:string|null) => s && /^[\p{Script=Han}]{1,8}$/u.test(s) ? s : safeId(s);
  function filters(row?: string) {
    if (origin !== here) return {
      row: safeId(params.get('ref')), line: safeLine(params.get('view')), find: params.get('term')?.slice(0, 80),
    };
    const now = new URLSearchParams(location.search);
    return { row: safeId(row), line: safeLine(now.get('line')), find: now.get('find')?.slice(0, 80) };
  }
  const picks = ['left','right'] as const;
  function copyPicks(url: URL, restore=false) {
    const now = new URLSearchParams(location.search);
    if (reference && ['quests','paralogues'].includes(reference.id)) {
      for (const key of ['day','when']) {
        const value = now.get(origin === here ? key : 'back-' + key);
        if (value) url.searchParams.set(restore ? key : 'back-' + key,value.slice(0,12));
      }
    }
    if (reference?.id !== 'compare') return;
    for (const side of picks) {
      const value = safeId(now.get(origin === here ? side : 'pick-'+side));
      if (value && pages.some(p=>p.group==='builds' && p.id===value)) url.searchParams.set(restore ? side : 'pick-'+side,value);
    }
  }
  function restoreReference(url: URL) {
    copyPicks(url,true);
    const f = filters();
    if (f.row) url.hash = f.row;
    if (f.line) url.searchParams.set('line', f.line);
    if (f.find) url.searchParams.set('find', f.find);
    return url;
  }
  function carry(url: URL, target: string, row?: string) {
    if (origin !== target) {
      url.searchParams.set('from', origin);
      if (isSearch) url.searchParams.set('q', term!);
      if (reference) {
        copyPicks(url);
        const f = filters(row);
        if (f.row) url.searchParams.set('ref', f.row);
        if (f.line) url.searchParams.set('view', f.line);
        if (f.find) url.searchParams.set('term', f.find);
      }
    }
    if (chain && chain !== target && origin !== target) url.searchParams.set('via', chain);
    const prep = new URLSearchParams(location.search).get('prep');
    if (origin === 'temples' && prep && /^[a-z.-]{1,160}$/.test(prep)) url.searchParams.set('prep', prep);
    const checked = new URLSearchParams(location.search).get('done');
    if (checked && (recipient(here) || chain || recipient(origin))) url.searchParams.set('done', checked.slice(0, 96));
    return url;
  }

  if (isSearch || source) {
    const parent = new URL(source?.url ?? home, location.origin);
    if (isSearch) { parent.searchParams.set('q', term!); parent.hash = 'quick'; }
    if (source && recipient(source.id) && params.has('done')) parent.searchParams.set('done', params.get('done')!.slice(0, 96));
    if (source?.id === 'temples' && params.has('prep')) parent.searchParams.set('prep', params.get('prep')!.slice(0,160));
    if (reference) restoreReference(parent);
    route.href = parent.href;
    route.textContent = '← 返回' + (source?.title ?? '快查结果');
    route.hidden = false;
  }
  if (via) {
    sub.href = carry(new URL(via.url, location.origin), via.id).href;
    sub.textContent = '← 返回' + via.title;
    sub.hidden = false;
  }
  function update() {
    document.querySelectorAll<HTMLAnchorElement>('.sl-markdown-content a[href], .pagination-links a[href]').forEach(anchor => {
      if (anchor.closest('.fw-nav')) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || !url.pathname.startsWith(home + 'guide/')) return;
      const target = pages.find(p => p.url === url.pathname);
      if (!target || target.id === here) return;
      // Adjacent chapter links start a new reading context. A build keeps the original chapter.
      if (chapter && target.group === 'story') return;
      for (const k of ['from','q','via','done','term','ref','view','pick-left','pick-right','back-day','back-when','prep']) url.searchParams.delete(k);
      if (recipient(here) && recipient(target.id)) {
        anchor.href = url.href;
        return;
      }
      if (reference && target.id === origin) {
        anchor.href = restoreReference(url).href;
        return;
      }
      anchor.href = carry(url, target.id, anchor.closest<HTMLElement>('[data-entry]')?.dataset.entry).href;
    });
  }
  // Narrative Markdown can contain wide tables. Make these scroll areas usable by keyboard as well.
  for (const table of document.querySelectorAll<HTMLTableElement>('.sl-markdown-content > table')) {
    for (const cell of table.querySelectorAll('thead th')) cell.setAttribute('scope', 'col');
    const heading = table.previousElementSibling?.querySelector('h2,h3')?.textContent;
    if (heading && !table.caption) table.setAttribute('aria-label', heading);
    if (table.scrollWidth > table.clientWidth) table.tabIndex = 0;
  }
  // Mirror the section being read when switching between two plans for one unit.
  const switches = Array.from(header.querySelectorAll<HTMLAnchorElement>('[data-switch]'));
  if (switches.length > 1) {
    const heads = Array.from(document.querySelectorAll<HTMLElement>('.sl-markdown-content h2[id]'));
    function sectionLinks() {
      const current = heads.filter(h=>h.getBoundingClientRect().top < innerHeight*.45).at(-1);
      for (const a of switches) a.hash = current?.id ?? 'plan';
    }
    window.addEventListener('scroll',sectionLinks,{passive:true});
    sectionLinks();
  }
  update();
  document.addEventListener('fortunes-change', update);
}
