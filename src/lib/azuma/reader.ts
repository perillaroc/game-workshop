import {guide} from './paths';

function budgetLinks(article:HTMLElement) {
  const types=[
    ['dish-', 'reference/cooking/batch/', '加入备料'],
    ['med-', 'production/crafting/medicine/', '加入药单'],
    ['build-', 'reference/buildings/budget/', '加入建设'],
    ['sp-', 'hero/skills/', '单格试算'],
  ] as const;
  for(const [prefix,url,label] of types){
    for(const a of article.querySelectorAll<HTMLAnchorElement>(`td a[id^="${prefix}"]`)){
      if(!/^(?:(?:dish|med|build)-\d+|sp-\d+-\d+)$/.test(a.id))continue;
      const link=document.createElement('a');
      link.className='az-see';
      link.href=guide+url+(prefix==='sp-'?'?skill=':'?item=')+a.id+'#az-tool';
      link.textContent=label;
      a.parentElement?.append(link);
    }
  }
}

function zoomPictures(dialog: HTMLDialogElement) {
  const frame = dialog.querySelector<HTMLElement>('.az-image')!;
  const title = dialog.querySelector('#az-fig-title')!;
  const photo = new Image();
  let scale = 1;
  function resize(value: number) {
    scale = Math.max(0.5, Math.min(5, value));
    photo.style.width = Math.round(scale * Math.min(frame.clientWidth - 12, photo.naturalWidth || photo.width)) + 'px';
  }
  document.addEventListener('click', event => {
    const trigger = (event.target as Element).closest<HTMLElement>('[data-zoom]');
    if (!trigger) return;
    const figure = trigger.closest('figure');
    const img = figure?.querySelector('img');
    if (!img) return;
    title.textContent = figure?.querySelector('figcaption span')?.textContent || '查看大图';
    photo.alt = img.alt;
    photo.onload = () => resize(1);
    photo.src = img.src;
    frame.replaceChildren(photo);
    dialog.showModal();
    resize(1);
    frame.scrollTo(0, 0);
    frame.focus();
  });
  dialog.querySelector('[data-close]')?.addEventListener('click', () => dialog.close());
  dialog.querySelectorAll<HTMLButtonElement>('[data-scale]').forEach(btn => {
    btn.addEventListener('click', () => resize(btn.dataset.scale === 'fit' ? 1 : scale * (btn.dataset.scale === 'in' ? 1.35 : 1/1.35)));
  });
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  addEventListener('resize', () => { if (dialog.open) resize(scale); });
}

function adaptTables(article: HTMLElement) {
  for (const table of article.querySelectorAll('table')) {
    const shell = table.closest<HTMLElement>('.table-shell');
    if (!shell) continue;
    const headers = Array.from(table.querySelectorAll('thead th'), cell => cell.textContent?.trim() || '');
    const rows = Array.from(table.tBodies[0]?.rows ?? []);
    const wide = headers.length > 5;
    shell.classList.toggle('az-compare', wide);
    shell.classList.toggle('az-cards', !wide);
    if (!wide) for (const row of rows) {
      for (const cell of row.cells) cell.dataset.column = headers[cell.cellIndex] || '';
    }
    if (rows.length < 10 && !wide) continue;
    const tools = document.createElement('div');
    tools.className = 'az-table-tools';
    tools.dataset.pagefindIgnore = 'all';
    if (rows.length >= 10) {
      const input = document.createElement('input');
      input.type = 'search';
      input.placeholder = '筛选这张表';
      input.setAttribute('aria-label', '筛选表格，' + headers.slice(0, 3).join('、'));
      const total = document.createElement('small');
      total.setAttribute('role', 'status');
      const texts = rows.map(row => row.textContent?.toLowerCase() || '');
      const filter = () => {
        const term = input.value.trim().toLowerCase();
        let n = 0;
        rows.forEach((row, i) => {
          row.hidden = !texts[i]!.includes(term);
          if (!row.hidden) n++;
        });
        total.textContent = n === rows.length ? `共 ${n} 项` : `${n} / ${rows.length} 项`;
      };
      input.addEventListener('input', filter);
      tools.append(input, total);
      filter();
    }
    if (wide) {
      const tip = document.createElement('small');
      tip.textContent = '可左右滑动对照';
      tools.append(tip);
    }
    shell.prepend(tools);
  }
}

function anchor() {
  try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; }
}

function followAnchor() {
  const id = anchor();
  if (!id) return;
  const gate = document.querySelector<HTMLDetailsElement>('#az-choice-gate');
  if (gate && !gate.open) return;
  const node = gate?.querySelector<HTMLElement>(`[data-choice-target="${CSS.escape(id)}"]`) ?? document.getElementById(id);
  if (!node) return;
  const row = node.closest('tr');
  if (row?.hidden) {
    const input = row.closest('.table-shell')?.querySelector('input[type=search]') as HTMLInputElement | null;
    if (input) {
      input.value = '';
      input.dispatchEvent(new Event('input'));
      const info = row.closest('.table-shell')?.querySelector('[role=status]');
      if (info) info.textContent = '已清除筛选，显示目标行';
    }
  }
  const disclosure = node.closest('details');
  if (disclosure && !disclosure.open && !gate) disclosure.open = true;
  if (row || node.dataset.choiceTarget || (node.closest('.az-article') && !node.closest('[hidden]'))) {
    requestAnimationFrame(() => (row || node).scrollIntoView({ block: 'start', inline: 'nearest' }));
  }
}

export function enhance() {
  const article = document.querySelector<HTMLElement>('.az-article');
  const dialog = document.querySelector<HTMLDialogElement>('.az-zoom');
  if (!article || !dialog) return;
  zoomPictures(dialog);
  article.dataset.readerReady='true';
  adaptTables(article);
  budgetLinks(article);
  const gate = document.querySelector<HTMLDetailsElement>('#az-choice-gate');
  if (gate) {
    gate.open = false;
    gate.addEventListener('toggle', () => { if (gate.open) followAnchor(); });
    addEventListener('pageshow', e => { if (e.persisted) gate.open = false; });
  }
  addEventListener('hashchange', followAnchor);
  addEventListener('az:mounted', followAnchor);
  article.addEventListener('click', e => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (a && a.href === location.href) requestAnimationFrame(followAnchor);
  });
  followAnchor();
}
