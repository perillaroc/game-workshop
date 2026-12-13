import { fields, fresh, gameId, record, validId } from './journal-model.mjs';

export const maxBytes=2000000;
export function parseSlot(text,book) {
  if(new TextEncoder().encode(text).length>maxBytes)throw new Error('文件超过 2 MB，请选择单份导出。');
  let value;
  try {value=JSON.parse(text.replace(/^\uFEFF/,''));}
  catch {throw new Error('文件不是有效的 JSON。');}
  if(!record(value)||value.book!==book)throw new Error('所属读物不符。主册和独立剧透附录要分别导入。');
  if(![1,2].includes(value.revision)||(value.revision===2&&(value.gameId!==gameId||value.edition!=='V2')))throw new Error('手账版本不兼容。保留文件，改用对应版本。');
  if(!record(value.data)||!fields.every(k=>Array.isArray(value.data[k])&&value.data[k].length<=25000))
    throw new Error('应为一份手账，包含勾选、收藏和最近阅读三个列表。');
  return value;
}

// Every destination comes from a published page, never from a filename or URL
// inside an imported save. Numeric V2 rows use the audited text-hash mapping.
export function makeIndex({items,lookup},checks,bookmarks,home,secret) {
  const pages=new Map(items.map(r=>[r[0],r]));
  const codes=new Map(items.map(r=>[r[3],r]));
  const tasks=new Map(checks.items.map(r=>[r[0],r]));
  const go=(item,tag,detail='')=>item ? {tag,href:item[1]+'#'+tag,key:item[0],label:item[0]+'　'+item[2],detail}:null;
  function destination(id) {
    if(!validId(id))return null;
    if(!secret && (id==='toc'||id==='guide-index'||/^volume-(?:[0-9]|10)$/.test(id))) {
      return {tag:id,href:home+'#'+id,label:id.startsWith('volume-')?'攻略目录 · 第 '+id.slice(7)+' 篇':'攻略目录',key:'hub',detail:''};
    }
    if(secret && ['toc','volume-11'].includes(id))return go(items[0],items[0][3]);
    const task=tasks.get(id);
    if(task)return go(pages.get(task[1]),id,task[2]);
    if(Object.hasOwn(lookup,id))return go(items[lookup[id]],id);
    const chapter=/^(?:line|sec)-(v2-[a-z0-9-]+)-\d+$/.exec(id)?.[1];
    if(chapter && Object.hasOwn(bookmarks,id) && bookmarks[id])return go(codes.get(chapter),bookmarks[id]);
    return null;
  }
  function resolve(raw,field,revision) {
    if(!validId(raw))return null;
    const old=Object.hasOwn(checks.legacy,raw);
    const tag=old?checks.legacy[raw]:raw;
    if(field==='checks'&&!tasks.has(tag))return null;
    const target=destination(tag);
    if(!target)return null;
    const numbered=/^(line|sec)-/.test(raw);
    // Old revision 1 exports carry no source fingerprint. Even an exact old
    // number is a proposal; accepting it requires a separate reader action.
    const confirm=old || (numbered && revision===1);
    return {...target,confirm};
  }
  return {pages,tasks,destination,resolve};
}

export function previewSlot(value,index) {
  const rows=[];
  for(const field of [...fields,'last']) {
    const source=value.data[field];
    const list=field==='last'?(source==null?[]:[record(source)?source.tag:null]):source;
    const seen=new Set();
    for(const raw of list) {
      const id=validId(raw)?raw:'';
      const target=id?index.resolve(raw,field,value.revision):null;
      const token=target?.tag||id;
      const state=!id?'invalid':seen.has(token)?'repeat':!target?'unknown':target.confirm?'candidate':'ok';
      rows.push({field,source:typeof raw==='string'?raw.slice(0,160):'无效字段',state,target,number:rows.length});
      if(id)seen.add(token);
    }
  }
  return rows;
}

export function acceptedData(rows,approved=new Set()) {
  const data=fresh();
  for(const {number,state,field,target} of rows) {
    if(state!=='ok'&&!(state==='candidate'&&approved.has(number)))continue;
    if(field==='last')data.last={tag:target.tag};
    else data[field].push(target.tag);
  }
  data.recent=data.recent.slice(0,16);
  return data;
}
