import { chapterBack, progress, schools, validChapter, wars } from './houses.mjs';
import { progressLabel } from './houses-enlist.mjs';
import { blankRecords,validRecords } from './houses-records.mjs';

export const journalKey='workshop.houses.journal';
export const format='workshop.houses';
const houseFor={am:'bl',vw:'gd',cf:'be',ss:'be'};
export const emptyBook=()=>({format,version:2,active:'',profiles:[]});
export const validName=s=>typeof s==='string' && s.trim().length>0 && s.length<=64;
export const validID=id=>typeof id==='string' && /^[a-zA-Z0-9-]{1,64}$/.test(id);
export const validDate=s=>typeof s==='string' && Number.isFinite(Date.parse(s)) && new Date(s).toISOString()===s;

// Keep class and branch separate from the page's chapter parameter.
// Before chapter 12 the Black Eagles do not have a selected branch.
export function position(state) {
  if (!state || !Number.isInteger(state.n) || state.n<0 || !validChapter(state) || typeof state.paid!=='boolean') return null;
  const {n,paid}=state;
  if (!n) return {n,house:'',route:'',paid};
  const route=n<12 ? '' : state.route;
  if (route && !Object.hasOwn(wars,route)) return null;
  const house=state.house || houseFor[route];
  if (!Object.hasOwn(schools,house) || (route && houseFor[route]!==house)) return null;
  if (n>12 && !route || n===12 && house==='be' && !route) return null;
  return {n,house,route:n>=12 ? route || (house==='bl'?'am':'vw') : '',paid};
}

export function readingPosition(q,fragment='',orders=false) {
  const params=new URLSearchParams(q);
  if (orders && !params.has('chapter')) {
    if (/^#(?:case-)?(am|cf|ss|vw)$/.test(fragment)) params.set('chapter','13');
    else if (fragment==='#academy' || !fragment) params.set('chapter','0');
  }
  const state=progress(params,orders ? fragment : '');
  if (orders && /^#(?:case-)?(am|cf|ss|vw)$/.test(fragment) && state.n<13) return null;
  if (orders && fragment==='#academy' && state.n>12) return null;
  return position(state);
}
export function describePosition(at) {
  return at ? (at.n ? progressLabel(at) : '序章 · 尚未选学级')+(at.paid?' · 含扩展票':' · 无扩展票') : '尚未记录进度';
}
export function resume(guide,at) {
  return at ? chapterBack(guide+'summary/teams/',at).href : guide+'summary/teams/#academy';
}

export function currentProfile(book) {
  return book.profiles.find(p=>p.id===book.active);
}
export function compatible(p,at) {
  return !!at && (!p.school || !at.house || p.school===at.house) && (!p.branch || !at.route || p.branch===at.route);
}

export function updateProfile(book,action,{id,name,at,now}) {
  const current=currentProfile(book);
  if (action==='switch') {
    if (!book.profiles.some(p=>p.id===id)) throw Error('这个周目不存在。');
    return {...book,active:id};
  }
  if (action==='create' || action==='rename') {
    if (!validName(name)) throw Error('请输入 1～64 个字符的周目名称。');
    name=name.trim();
  }
  if (action==='create') {
    if (!validID(id) || book.profiles.some(p=>p.id===id)) throw Error('周目标识冲突，请重试。');
    if (at && !position(at)) throw Error('请先选定有效的学级与章节。');
    const profile={id,name,school:at?.house||'',branch:at?.route||'',at:at??null,updated:now,records:blankRecords()};
    return {...book,active:id,profiles:[...book.profiles,profile]};
  }
  if (!current) throw Error('请先创建或切换周目。');
  const next={...current,updated:now};
  if (action==='rename') next.name=name;
  else if (action==='save') {
    if (!position(at)) throw Error('请先在章节页选定进度。');
    if (!compatible(current,at)) throw Error('学级或路线与当前周目不符。请切换或新建周目。');
    next.at=at;
    next.school ||= at.house;
    next.branch ||= at.route;
  } else throw Error('未知的周目操作。');
  return {...book,profiles:book.profiles.map(p=>p===current?next:p)};
}

export function validProfile(p) {
  if (!p || !validID(p.id) || !validName(p.name) || !validDate(p.updated) || !validRecords(p,position)) return false;
  if (!(p.school==='' || Object.hasOwn(schools,p.school)) ||
      !(p.branch==='' || (Object.hasOwn(wars,p.branch) && houseFor[p.branch]===p.school))) return false;
  if (p.at===null) return !p.school && !p.branch;
  const normalized=position(p.at);
  return !!normalized && Object.keys(normalized).every(k=>p.at[k]===normalized[k]) &&
    (!p.at.house || p.school===p.at.house) && (!p.at.route || p.branch===p.at.route);
}

export function validateBook(book) {
  if (book?.format!==format || book.version!==2 || !Array.isArray(book.profiles) ||
    !book.profiles.every(validProfile) || new Set(book.profiles.map(p=>p.id)).size!==book.profiles.length ||
    (book.profiles.length ? !currentProfile(book) : book.active!=='')) {
    throw Error('手账格式或版本无法识别，原记录已保留。');
  }
  return book;
}
export function parseBook(raw) {
  if (raw===null) return emptyBook();
  let value;
  try { value=JSON.parse(raw); } catch { throw Error('手账文件损坏，原记录已保留。'); }
  if (value?.version===1 && Array.isArray(value.profiles)) {
    value={...value,version:2,profiles:value.profiles.map(p=>({records:blankRecords(),...p}))};
  }
  return validateBook(value);
}

// One atomic value per browser. A stale tab must not replace a fresher edit.
export function writeBook(store,raw,book) {
  const next=JSON.stringify(validateBook(book));
  if (store.getItem(journalKey)!==raw) throw Error('手账已在其他页面更改。请重新载入手账再操作。');
  if (!book.profiles.length) {
    store.removeItem(journalKey);
    return null;
  }
  store.setItem(journalKey,next);
  return next;
}
