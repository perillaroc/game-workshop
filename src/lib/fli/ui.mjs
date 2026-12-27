import catalog from '../../data/fli/tables.json';
import { asTsv, resources, tableCode, tableUrl, home } from './shared.mjs';

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === false || value === undefined || value === null) continue;
    if (name.startsWith('on') && typeof value === 'function') node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? '' : String(value));
  }
  for (const v of children.flat(Infinity)) if (v !== null && v !== undefined && v !== false) node.append(v);
  return node;
}
export const chapterUrl = (key) => {
  const anchor = /^S\d{4}$/.test(key)
    ? key.toLowerCase()
    : /^\d\d\.\d\d$/.test(key)
      ? 's' + key.replace('.', '')
      : key;
  if (!Object.hasOwn(catalog.anchors, anchor)) throw new Error('无对应章节 ' + key);
  return catalog.anchors[anchor];
};
export const chapterLink = (key, name) => link(chapterUrl(key), name);
export const stats = (pairs) =>
  el(
    'dl',
    { class: 'folio-stats' },
    pairs.map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value)))
  );
export const block = (name, ...children) => el('div', { class: name }, children);
export const p = (...text) => el('p', {}, text);
export const strong = (text) => el('strong', {}, text);
export const link = (href, title, cls) => el('a', { href, class: cls }, title);
export const btn = (text, click, attrs = {}) => el('button', { type: 'button', onclick: click, ...attrs }, text);
export const field = (text, node) => block('folio-field', el('label', { for: node.id }, text), node);
export function options(items, selected) {
  return items.map((v) => {
    const [key, text] = Array.isArray(v) ? v : [v, v];
    return new Option(text, key, String(key) === String(selected), String(key) === String(selected));
  });
}
export const select = (id, items, selected) => el('select', { id }, options(items, selected));
export const check = (id, text, checked = false, change) =>
  block(
    'folio-check',
    el('input', { type: 'checkbox', id, checked, onchange: change }),
    el('label', { for: id }, text)
  );
export const total = (n) => n.toLocaleString('zh-CN');
export const num = (value, min = 0, max = 99999) => Math.max(min, Math.min(max, Math.floor(+value || 0)));
export const integerField = (id, value = 0, min = 0, max = 99999) =>
  el('input', { id, type: 'number', inputmode: 'numeric', step: 1, value, min, max });
export const facts = (pairs) =>
  el(
    'dl',
    { class: 'folio-facts' },
    pairs.map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value)))
  );
export const group = (label, ...content) => el('fieldset', {}, el('legend', {}, label), content);

export function grid(title, headings, rows) {
  return el(
    'div',
    { class: 'folio-grid', role: 'region', 'aria-label': title, tabindex: 0 },
    el(
      'table',
      {},
      el('caption', {}, title),
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          headings.map((h) => el('th', { scope: 'col' }, h))
        )
      ),
      el(
        'tbody',
        {},
        rows.map((row) =>
          el(
            'tr',
            {},
            row.map((v, i) => (i === 0 ? el('th', { scope: 'row' }, v) : el('td', {}, v)))
          )
        )
      )
    )
  );
}

const cache = new Map();
export async function data(part) {
  if (!/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(part)) throw new Error('资料编号无效');
  if (!cache.has(part)) {
    const url = resources + 'data/' + part + '.json';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const task = fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('资料暂不可用');
        return res.json();
      })
      .catch((error) => {
        cache.delete(part);
        throw error;
      })
      .finally(() => clearTimeout(timer));
    cache.set(part, task);
  }
  return await cache.get(part);
}
export const sheet = (n) => data(tableCode(n));
export const tables = (...ids) =>
  Promise.all(ids.map(sheet)).then((results) => Object.fromEntries(ids.map((id, i) => [id, results[i].rows])));
export function retry(root, run, text = '暂时无法读取资料，请检查网络后重试。') {
  root.replaceChildren(
    block(
      'folio-alert',
      el('p', { role: 'alert' }, text),
      btn('重试', run),
      link(home + '#guide-index', '返回全书目录')
    )
  );
}

export function mount(root, run) {
  if (!root) return;
  const from = new URL(location.href).searchParams.get('from');
  if (root.id !== 'library' && /^S\d{4}$/.test(from) && Object.hasOwn(catalog.anchors, from.toLowerCase())) {
    root.before(
      block('folio-actions', chapterLink(from, '← 回到 ' + from.slice(1, 3) + '.' + from.slice(3) + ' 正文'))
    );
  }
  let revision = 0;
  async function begin() {
    const now = ++revision;
    root.setAttribute('aria-busy', 'true');
    root.replaceChildren(el('p', { role: 'status' }, '正在读取本页资料…'));
    try {
      const paint = await run(new URL(location.href).searchParams);
      if (now === revision) paint(root);
    } catch (error) {
      if (now === revision) {
        console.error(error);
        retry(root, begin);
      }
    } finally {
      if (now === revision) root.removeAttribute('aria-busy');
    }
  }
  begin();
}

export function saveFile(name, text, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export const saveTsv = (name, rows) => saveFile(name + '.tsv', asTsv(rows), 'text/tab-separated-values');
export const tableLink = (code, title, query = '', mode = -1) => link(tableUrl(code, query, mode), title);
export const content = (text) =>
  text.split(/(https?:\/\/[^\s]+)/gu).map((s) => {
    if (s.startsWith('/games/') && s.startsWith(home + 'guide/')) return link(s, '打开对应章节 →');
    if (!/^https?:\/\//.test(s)) return s;
    try {
      const url = new URL(s);
      return el('a', { href: url.href, rel: 'noreferrer', target: '_blank' }, url.hostname + ' ↗');
    } catch {
      return s;
    }
  });
