import { dataRoot } from './paths';

export function showHub() {
  const stops = document.querySelectorAll<HTMLAnchorElement>('[data-step-link]');
  const panels = document.querySelectorAll<HTMLElement>('[data-step]');
  function activate(key: string) {
    for (const stop of stops) {
      if (stop.dataset.stepLink === key) stop.setAttribute('aria-current', 'step');
      else stop.removeAttribute('aria-current');
    }
    for (const panel of panels) panel.hidden = panel.dataset.step !== key;
  }
  for (const stop of stops) {
    stop.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      activate(stop.dataset.stepLink!);
      history.replaceState(null, '', '#' + stop.id);
    });
  }
  async function follow() {
    const hash = location.hash.slice(1);
    if (!hash) return;
    const current = document.getElementById(hash);
    if (current?.dataset.stepLink) activate(current.dataset.stepLink);
    if (current instanceof HTMLDetailsElement) current.open = true;
    if (!current && /^[a-zA-Z0-9-]+$/.test(hash)) {
      try {
        const { items, lookup } = await (await fetch(dataRoot + 'targets.json')).json();
        if (Object.hasOwn(lookup, hash)) location.replace(items[lookup[hash]][1] + '#' + hash);
      } catch { /* The static directory remains usable offline. */ }
    }
  }
  addEventListener('hashchange', follow);
  void follow();
}
