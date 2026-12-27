function setupViewer(reader: HTMLElement, viewer: HTMLDialogElement) {
  if (!viewer.showModal) return;
  const viewport = viewer.querySelector<HTMLElement>('.fli-canvas')!;
  const caption = viewer.querySelector<HTMLElement>('.fli-caption')!;
  const source = viewer.querySelector<HTMLAnchorElement>('[data-original]')!;
  const smaller = viewer.querySelector<HTMLButtonElement>('[data-change=out]')!;
  const larger = viewer.querySelector<HTMLButtonElement>('[data-change=in]')!;
  let level = 0;
  let image: HTMLImageElement | undefined;
  function resize(next: number) {
    if (!image || !viewer.open) return;
    const { clientWidth: w, clientHeight: h } = viewport;
    const x = (viewport.scrollLeft + w / 2) / viewport.scrollWidth;
    const y = (viewport.scrollTop + h / 2) / viewport.scrollHeight;
    const ratio = Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
    level = Math.max(0, Math.min(6, next));
    image.style.width = Math.floor(Math.min(w, h * ratio) * 1.5 ** level) + 'px';
    viewport.scrollLeft = x * viewport.scrollWidth - w / 2;
    viewport.scrollTop = y * viewport.scrollHeight - h / 2;
    smaller.disabled = level === 0;
    larger.disabled = level === 6;
  }

  for (const link of reader.querySelectorAll<HTMLAnchorElement>('a.fli-art')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      const original = link.querySelector('img')!;
      event.preventDefault();
      image = original.cloneNode() as HTMLImageElement;
      image.loading = 'eager';
      source.href = link.href;
      caption.textContent = original.alt;
      viewport.replaceChildren(image);
      viewer.showModal();
      resize(0);
    });
  }
  smaller.addEventListener('click', () => resize(level - 1));
  larger.addEventListener('click', () => resize(level + 1));
  viewer.querySelector('[data-change=fit]')!.addEventListener('click', () => resize(0));
  viewer.addEventListener('close', () => {
    viewport.replaceChildren();
    image = undefined;
  });
  window.addEventListener('resize', () => resize(level));
}

export function setupReader(reader: HTMLElement, viewer: HTMLDialogElement) {
  setupViewer(reader, viewer);
  const protectedBlocks = reader.querySelectorAll<HTMLDetailsElement>('details.fli-spoiler');
  const target = () => document.getElementById(location.hash.slice(1));
  function arrive() {
    const point = target();
    if (!point || !reader.contains(point)) return;
    if (point.matches('.fli-item') && point instanceof HTMLDetailsElement) {
      point.open = true;
      point.scrollIntoView({ block: 'start' });
      return;
    }
    if (!point.matches('.fli-gate')) return;
    const warning = point.closest('.fli-warning')!;
    const details = warning.querySelector('details')!;
    details.open = false;
    warning.scrollIntoView({ block: 'start' });
    details.querySelector('summary')!.focus({ preventScroll: true });
  }

  for (const details of protectedBlocks) {
    details.addEventListener('toggle', () => {
      const gate = target();
      if (!details.open || !gate?.matches('.fli-gate') || !details.parentElement?.contains(gate)) return;
      const destination = details.querySelector<HTMLElement>('[data-landing="' + CSS.escape(gate.id) + '"]');
      destination?.focus({ preventScroll: true });
      destination?.scrollIntoView({ block: 'start' });
    });
  }
  // Close revealed scenes before a history entry is stored in the back/forward
  // cache. The browser can restore an open details even without a new load.
  const closeSpoilers = () => { for (const details of protectedBlocks) details.open = false; };
  window.addEventListener('pagehide', closeSpoilers);
  window.addEventListener('pageshow', event => {
    if (event.persisted) closeSpoilers();
    // Fragment navigation during document load can override earlier focus.
    requestAnimationFrame(arrive);
  });
  window.addEventListener('hashchange', arrive);
  closeSpoilers();
  if (document.readyState === 'complete') requestAnimationFrame(arrive);
}
