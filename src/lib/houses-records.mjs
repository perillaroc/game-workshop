import { calendarStatus, chapterQuery, progress } from './houses.mjs';
import { cleanResources } from './houses-resources.mjs';
import { cleanLineup } from './houses-team.mjs';

export const blankRecords = ()=>({members:{},goals:{},events:{},teams:{}});
export const teamKey = at=>(at.route || at.house || 'start')+'-'+at.n;
export const playing = at=>progress(at?chapterQuery(at,true):new URLSearchParams());
export const membership = {joined:'已入队',left:'已离队',returned:'已归队'};
export const objectives = {subject:'科目',career:'职业',move:'招式'};
const dict = x=>x!==null && typeof x==='object' && !Array.isArray(x);
const idOK = s=>/^[a-z][a-z0-9-]{0,63}$/.test(s) && !['constructor','prototype'].includes(s);
const keyed = (obj,valid)=>dict(obj) && Object.entries(obj).every(([k,v])=>idOK(k) && valid(v,k));
const flags=['prepare','complete','reward'];
const equal=(a,b)=>a===b || (dict(a) && dict(b) && Object.keys(a).length===Object.keys(b).length &&
  Object.keys(a).every(k=>Object.hasOwn(b,k) && equal(a[k],b[k]))) ||
  (Array.isArray(a) && Array.isArray(b) && a.length===b.length && a.every((x,i)=>equal(x,b[i])));

export function teamIDs(t) {
  const {lineup:l,stock:s}=t;
  return [...new Set([...l.order,...l.reserve,...s.air.holders,...s.gem.holders,...Object.keys(s.profiles),
    ...Object.values(s.weeks).flatMap(w=>Object.keys(w.spend))])];
}

function validTeam(t,key,position,profile) {
  if (!dict(t) || !t.at || !equal(t.at,position(t.at)) || key!==teamKey(t.at) ||
      t.at.house && t.at.house!==profile.school || t.at.route && t.at.route!==profile.branch) return false;
  const {lineup:l,stock:s}=t;
  if (!dict(l) || !Array.isArray(l.order) || !Array.isArray(l.reserve) ||
      !Array.isArray(s?.air?.holders) || !Array.isArray(s?.gem?.holders) ||
      !dict(s.profiles) || !dict(s.weeks) || !Object.values(s.weeks).every(w=>dict(w?.spend))) return false;
  const ids=teamIDs(t);
  return ids.every(id=>typeof id==='string' && idOK(id)) && equal(l,cleanLineup(l,ids)) && equal(s,cleanResources(s,ids));
}
export function validRecords(profile,position) {
  const r=profile.records;
  return dict(r) && keyed(r.members,v=>typeof v==='string' && Object.hasOwn(membership,v)) &&
    keyed(r.goals,v=>dict(v) && typeof v.category==='string' && Object.hasOwn(objectives,v.category) &&
      typeof v.text==='string' && v.text.trim() && v.text.length<=120 && typeof v.done==='boolean') &&
    keyed(r.events,v=>dict(v) && Object.entries(v).every(([k,done])=>flags.includes(k) && typeof done==='boolean')) &&
    keyed(r.teams,(t,key)=>validTeam(t,key,position,profile));
}

export function changeRecords(book,update,now) {
  const next=structuredClone(book);
  const p=next.profiles.find(p=>p.id===book.active);
  if (!p) throw Error('请先选择周目。');
  update(p.records);
  p.updated=now;
  return next;
}

export function tasksFor(profile,events) {
  const state=playing(profile.at);
  const current=[], archive=[];
  for (const e of events) {
    const v=profile.records.events[e.id];
    const period=profile.at ? calendarStatus(e,state) : null;
    if (!v && (!period || period.status==='upcoming')) continue;
    const battle=e.kind==='外传';
    const pending=battle ? !v?.complete || !v?.reward : !v?.prepare;
    const open=period && !['expired','upcoming','blocked'].includes(period.status);
    const bucket=pending && open ? current : archive;
    bucket.push({event:e,status:period?.status ?? 'other',pending});
  }
  return {current,archive};
}
