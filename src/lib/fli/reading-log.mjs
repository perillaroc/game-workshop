import { createJourney, empty } from './journey.mjs';

// No automatic page-view history. A reader can explicitly mark a chapter or
// set a bookmark without fetching the 91 ledgers or the item catalogue.
export function readingLog(element) {
  if (!element) return;
  let store;
  const sid = element.dataset.sid;
  const name = element.querySelector('[data-slot-name]');
  const resume = element.querySelector('[data-resume]');
  const read = element.querySelector('[data-read]');
  const remember = element.querySelector('[data-bookmark]');
  const tag = 'sections/' + sid;
  function refresh() {
    store = createJourney();
    const { mode, place, items } = store.current;
    const active = store.enabled && mode === 'saved';
    name.textContent = '旅程 ' + store.slot + ' · 随身册';
    if (resume) {
      const anchor = /^S\d{4}$/.test(place) && document.querySelector('[data-chapter="' + place + '"]');
      resume.hidden = !(active && anchor);
      if (anchor && active) {
        resume.href = anchor.href;
        resume.textContent = '继续阅读 ' + anchor.querySelector('.fli-number').textContent + ' →';
      }
      document
        .querySelectorAll('[data-chapter]')
        .forEach((a) =>
          a.toggleAttribute('data-finished', !!(active && items['sections/' + a.dataset.chapter]?.d))
        );
    }
    if (!sid) return;
    remember.hidden = read.hidden = !active;
    if (!active) return;
    read.setAttribute('aria-pressed', String(!!items[tag]?.d));
    read.textContent = items[tag]?.d ? '✓ 已读' : '标记已读';
    remember.setAttribute('aria-pressed', String(place === sid));
    remember.textContent = place === sid ? '书签在本节' : '下次从这里读';
  }
  if (sid) {
    const change = (which) => {
      const old = store.current.items[tag] || empty();
      if (which === 'read') store.note(tag, { ...old, d: !old.d });
      else store.remember(sid);
      if (store.current.mode !== 'saved') {
        element.querySelector('[role=status]').textContent = '未能保存，请到随身册检查存储并备份。';
        return;
      }
      refresh();
    };
    read.onclick = () => change('read');
    remember.onclick = () => change('place');
  }
  refresh();
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refresh();
  });
  window.addEventListener('storage', refresh);
}
