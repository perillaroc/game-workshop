// Run after the selected panel becomes visible so a nested bookmark can be opened and scrolled into view.
export function watchHandbookFragment(signal: AbortSignal, select?: (target: HTMLElement | null) => HTMLElement | void) {
  function update(scroll = true) {
    let target: HTMLElement | null = null;
    try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { /* Invalid incoming escape. */ }
    target = select?.(target) || target;
    if (!target) return;
    for (let node: HTMLElement | null = target; node; node = node.parentElement) {
      if (node instanceof HTMLDetailsElement) node.open = true;
    }
    if (scroll) target.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', () => update(), { signal });
  window.addEventListener('pageshow', event => { if (event.persisted) update(false); }, { signal });
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname || link.search !== location.search) return;
    link.closest<HTMLElement>('#starlight__sidebar:popover-open')?.hidePopover();
    // Following the very same fragment does not emit hashchange, even if its details were closed again.
    if (link.hash && link.hash === location.hash) requestAnimationFrame(() => update());
  }, { signal });
  update();
  return update;
}
