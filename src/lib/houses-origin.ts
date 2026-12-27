import { chapterQuery, wars } from './houses.mjs';
import { guide, fromChapter, type Progress } from './houses-reader';
import { battleOrigin } from './houses-walkthrough';

const hub = '/games/fire-emblem-three-houses/';
const roster = guide + 'characters/';

// Reconstruct return addresses from known fields, never a referrer or a supplied URL.
// "story" is a display filter. "route" belongs to the chapter, even when filters change.
export function filterOrigin(query:URLSearchParams, state?:Progress) {
  const get = (key:string) => query.getAll(key).length === 1 ? query.get(key)!.trim() : '';
  const via = get('via');
  if (via !== 'roster' && via !== 'quick') return;
  const quick = via === 'quick';
  const q = state ? chapterQuery(state, true) : new URLSearchParams();
  if (quick) {
    const term = get('q');
    if (!term) return;
    q.set('q',term);
    if (get('scope') === 'all') q.set('scope','all');
    if (get('dlc') === '1') q.set('dlc','1');
  } else {
    const edition = get('edition'), story = get('story');
    if (get('name')) q.set('name',get('name'));
    const group = get('group');
    if (['黑鹫学级','青狮子学级','金鹿学级','主角、教会与骑士团','免费更新','扩展票'].includes(group)) q.set('group',group);
    if (['base','paid'].includes(edition)) q.set('edition',edition);
    if (Object.hasOwn(wars,story)) q.set('story',story);
    if (!['name','group','edition','story'].some(key => q.has(key))) return;
  }
  const href = (quick ? hub : roster) + '?' + q + (quick ? '#school-search' : '#journal');
  q.set('via',via);
  return { via, href, q, text:quick ? '← 返回专区快查' : '← 返回名册筛选' };
}

export function setReadingLink(link:HTMLAnchorElement, params:URLSearchParams) {
  const url = new URL(link.dataset.originalLink ??= link.href);
  if (url.origin !== location.origin || !url.pathname.startsWith(guide)) return;
  for (const [key,value] of params) url.searchParams.set(key,value);
  link.href = url.href;
}

export function connectReading(panel:HTMLElement) {
  const params = new URLSearchParams(location.search);
  const item = params.getAll('item');
  const fromGear = item.length===1 && [...panel.querySelectorAll<HTMLElement>('[data-item-return]')]
    .some(link=>link.dataset.itemReturn===item[0]);
  const state = fromChapter(panel,fromGear || !!filterOrigin(params));
  const target = panel.querySelector<HTMLElement>('[data-battle-return]')!;
  const battle = battleOrigin(params,JSON.parse(target.dataset.battleReturn!));
  if (!battle && !state && ['battle','step','from','chapter'].some(key=>params.has(key))) return;
  const results = !battle && filterOrigin(params,state);
  let q = state ? chapterQuery(state,true) : new URLSearchParams();
  if (battle) {
    q = new URL(battle.href,location.origin).searchParams;
    q.set('from','academy');
    q.set('battle',battle.id);
    q.set('step',battle.step);
  } else if (results) {
    q = results.q;
    const back = panel.querySelector<HTMLAnchorElement>('[data-results-back]')!;
    back.href = results.href;
    back.textContent = results.text;
    back.hidden = false;
  }
  if (!q.size) return state;
  for (const next of panel.querySelectorAll<HTMLAnchorElement>('[data-build-card],.build-tabs a,.build-path a,article nav a,[data-gear-link],[data-used-by]')) {
    if (next.getAttribute('href')?.startsWith('#')) continue;
    if (next.pathname === hub) {
      if (results && results.via==='quick') next.href=results.href;
    } else if (next.pathname === roster) {
      if (results && results.via==='roster') next.href=results.href;
      else if (state) setReadingLink(next,chapterQuery(state,true));
    } else setReadingLink(next,q);
  }
  return state;
}
