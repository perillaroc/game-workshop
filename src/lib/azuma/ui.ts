import { dataRoot } from './paths';
export function node<K extends keyof HTMLElementTagNameMap>(tag: K, classes = '', text?: string | number) {
  const el = document.createElement(tag);
  if (classes) el.className = classes;
  if (text !== undefined) el.textContent = String(text);
  return el;
}
export function link(href: string, text: string, classes = 'az-tag') {
  const el = node('a', classes, text);
  el.href = href;
  return el;
}
export function button(text: string, onClick: () => void, classes = '') {
  const el = node('button', classes, text);
  el.type = 'button';
  el.addEventListener('click', onClick);
  return el;
}
export function select(label: string, name: string, options: Array<string | [string, string]>, value: string) {
  const container = node('label', 'az-field', label);
  const el = node('select');
  el.name = name;
  for (const o of options) {
    const [key, text] = typeof o === 'string' ? [o,o] : o;
    el.add(new Option(text, key, false, key === value));
  }
  container.append(el);
  return { container, el };
}
export function numeric(label: string, value: number, max = 9999, min = 0) {
  const container = node('label', 'az-field', label);
  const el = node('input');
  el.type = 'number';
  el.inputMode = 'numeric';
  el.min = String(min);
  el.max = String(max);
  el.step = '1';
  el.value = String(value);
  const current = () => Math.min(max, Math.max(min, Math.floor(Number(el.value) || 0)));
  el.addEventListener('change', () => { el.value = String(current()); });
  container.append(el);
  return { container, el, current };
}
export function group(...items: Array<string | Node>) {
  const el = node('div','az-row');
  el.append(...items);
  return el;
}
export function card(title: string, text: string, className='') {
  const el = node('div','az-card ' + className);
  el.append(node('strong','',title),node('p','',text));
  return el;
}
export function editUrl(params: Record<string, string>, replace = true) {
  const url = new URL(location.href);
  for (const [k,v] of Object.entries(params)) {
    if (!v) url.searchParams.delete(k);
    else url.searchParams.set(k,v);
  }
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
}
export function toUrl(path: string, params: Record<string, string>) {
  const url = new URL(path, location.origin);
  for (const [k,v] of Object.entries(params)) if (v) url.searchParams.set(k,v);
  return url.pathname + url.search + url.hash;
}
const requests = new Map<string, Promise<unknown>>();
export function dataset<T>(name: string): Promise<T> {
  if (!requests.has(name)) requests.set(name, fetch(dataRoot + name + '.json').then(r => {
    if (!r.ok) throw new Error('未读取到 ' + name);
    return r.json();
  }).catch(e => { requests.delete(name); throw e; }));
  return requests.get(name) as Promise<T>;
}
