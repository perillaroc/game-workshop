export const bookId=secret=>secret?'azuma-endings-2':'azuma-guide-2';
export const gameId='rune-factory-guardians-of-azuma';
export const shelfKey=book=>'workshop:'+gameId+':'+book+':journal:2';
export const fresh=()=>({checks:[],pins:[],recent:[],last:null});
export const emptySlot=d=>!d.checks.length&&!d.pins.length&&!d.recent.length&&!d.last;
export const validId=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,159}$/.test(s);
export const record=d=>!!d&&typeof d==='object'&&!Array.isArray(d);
export const fields=['checks','pins','recent'];
const slot=i=>Number.isInteger(i)&&i>=0&&i<3;
const union=(a,b)=>[...new Set([...a,...b])];
export function mergeData(current,incoming) {
  return {checks:union(current.checks,incoming.checks),pins:union(incoming.pins,current.pins),
    recent:union(incoming.recent,current.recent).slice(0,16),last:current.last||incoming.last};
}
function validSlot(d) {
  return record(d) && fields.every(k=>Array.isArray(d[k]) && d[k].length<=25000 &&
    d[k].every(validId) && new Set(d[k]).size===d[k].length) &&
    d.recent.length<=16 && (d.last===null || (record(d.last)&&validId(d.last.tag)));
}
function emptyShelf(book) {
  return {book,revision:2,index:0,slots:[fresh(),fresh(),fresh()],undo:[null,null,null]};
}
function readShelf(book,text) {
  if(text===null)return emptyShelf(book);
  const s=JSON.parse(text);
  if(s?.revision!==2 || s.book!==book || !slot(s.index) ||
    !Array.isArray(s.slots) || s.slots.length!==3 || !s.slots.every(validSlot) ||
    !Array.isArray(s.undo) || s.undo.length!==3 || !s.undo.every(d=>d===null||validSlot(d))) {
    throw new Error('格式或版本无法识别');
  }
  return s;
}

// Commit one entire shelf per write. A failed setItem leaves both the previous
// slot and its recovery copy intact in browser storage. Never replace unreadable
// or concurrently changed data with an empty shelf.
export function openShelf(book,storage) {
  const key=shelfKey(book);
  let state=emptyShelf(book),lastText=null,problem='';
  function read() {
    try {
      const text=storage().getItem(key);
      state=readShelf(book,text);
      lastText=text;
    } catch {
      problem='无法读取本机记录或版本不兼容。已保留原数据，本页暂存，请导出后再离开。';
    }
  }
  function reload() {
    if(problem)return false;
    read();
    return !problem;
  }
  function write() {
    if(problem)return false;
    try {
      if(storage().getItem(key)!==lastText) {
        problem='其他页面已改动手账。本页暂存，请导出后刷新，避免覆盖另一页的记录。';
        return false;
      }
      const text=JSON.stringify(state);
      readShelf(book,text);
      storage().setItem(key,text);
      lastText=text;
      return true;
    } catch {
      problem='浏览器禁止保存或空间不足。本页暂存，关闭或刷新前请导出手账。';
      return false;
    }
  }
  function replace(i,value) {
    if(!slot(i) || !validSlot(value))throw new Error('目标或手账无效');
    state.undo[i]=structuredClone(state.slots[i]);
    state.slots[i]=structuredClone(value);
    state.index=i;
    return write();
  }
  function undo() {
    const i=state.index;
    const before=state.undo[i];
    if(before===null)return false;
    state.slots[i]=before;
    state.undo[i]=null;
    return write();
  }
  read();
  return {key,write,reload,replace,undo,get error(){return problem;},get shelf(){return state;},
    get active(){return state.slots[state.index];},
    switchTo(i){if(!slot(i))throw new Error('手账编号无效');state.index=i;return write();},
    firstEmpty(){const i=state.slots.findIndex(emptySlot);return i<0?state.index:i;}};
}
export function encodeSlot(book,data) {
  if(!validSlot(data))throw new Error('请检查当前手账');
  return JSON.stringify({book,revision:2,gameId,edition:'V2',data},null,2);
}
