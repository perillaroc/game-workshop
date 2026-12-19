import { chapterQuery } from './houses.mjs';
import { guide, type Progress } from './houses-reader';

export function node<K extends keyof HTMLElementTagNameMap>(tag:K, text = '', cls = '') {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}

export function link(label:string, href:string) {
  const a = node('a',label);
  a.href = href;
  return a;
}

export function teamButton(p:{id:string;name:string}) {
  const b = node('button','加入编队');
  b.dataset.teamAdd = p.id;
  b.setAttribute('aria-label','加入编队 · '+p.name);
  return b;
}

export function disclosure(title:string, ...body:HTMLElement[]) {
  const box = node('details');
  box.append(node('summary',title),...body);
  return box;
}

// A planner can carry a chapter, including the selected expansion, but never
// an arbitrary return URL. Keep public filters and unrelated forms separate.
export function toolURL(path:string, state:Progress, extra = new URLSearchParams()) {
  const url = new URL(path,location.origin);
  const q = chapterQuery(state,true);
  if (state.paid) q.set('dlc','1');
  for (const [k,v] of extra) q.set(k,v);
  url.search = q.toString();
  return url.pathname + url.search + url.hash;
}

export function pickParams(q:URLSearchParams, keys:string[]) {
  const result = new URLSearchParams();
  for (const key of keys) {
    if (q.getAll(key).length === 1 && q.get(key)) result.set(key,q.get(key)!);
  }
  return result;
}

export const roster = guide + 'characters/';
export const lookup = guide + 'reference/learnsets/';
export const lookupKeys = ['skill','category','learner','available'];
export const roleKeys = ['job','focus','pickA','pickB'];
export const pairKeys = ['left','right','leftStage','rightStage','leftPath','rightPath',...lookupKeys,...roleKeys];
export function pairURL(state:Progress, q:URLSearchParams) {
  return toolURL(roster + '#compare',state,pickParams(q,pairKeys));
}

// A drawer may be opened from a URL or its summary. Keep inactive controls
// out of the DOM and avoid work for readers just browsing the roster.
export function mountDrawer(drawer:HTMLDetailsElement, init:(area:HTMLElement)=>void) {
  const template = drawer.querySelector('template')!;
  const open = () => {
    if (!drawer.open || !template.isConnected) return;
    const content = template.content.cloneNode(true) as DocumentFragment;
    const area = content.firstElementChild as HTMLElement;
    template.replaceWith(content);
    init(area);
  };
  drawer.addEventListener('toggle',open);
  if (location.hash === '#' + drawer.id) drawer.open = true;
  open();
}
