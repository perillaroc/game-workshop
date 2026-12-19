import { skillRanks } from './houses-enlist.mjs';
import { validChapter } from './houses.mjs';

const capacities = ['air','gem'];
const types = ['','physical','magic','ground'];
const validRank = s=>skillRanks.includes(s) ? s : '';
export const validCount = n=>Number.isInteger(n) && n>=0 && n<=99;
export function weekKey(state,week) {
  if (!validChapter(state) || !Number.isInteger(week) || week<1 || week>5) return '';
  const {n,house,route}=state;
  return (n<=12 && !(house==='be' && n===12) ? house : route) + '-' + n + '-' + week;
}
export function equipmentCheck(profile,need) {
  if (profile?.type==='ground') return {allowed:false,text:'当前为地面职业。可暂配地面团，把飞行团留给飞兵。'};
  const rank=skillRanks.indexOf(profile?.rank);
  if (rank>=0 && skillRanks.indexOf(need)>rank) return {allowed:false,text:'指挥未达要求，先选低阶团或留在地面。'};
  if (!profile?.type || rank<0 || !need) return {allowed:true,text:'待核对兵种和指挥，暂作预留。'};
  return {allowed:true,text:profile.type==='magic' ? '指挥符合。飞行施法要另核对魔攻加成。' : '指挥符合。越障接敌前确认物攻、计策范围与落点。'};
}

export function cleanResources(value,known) {
  const data = {air:{count:0,holders:[]},gem:{count:0,holders:[]},need:validRank(value?.need),profiles:{},weeks:{}};
  for (const k of capacities) {
    const row=value?.[k];
    if (!validCount(row?.count) || !Array.isArray(row?.holders)) continue;
    data[k]={count:row.count,holders:[...new Set(row.holders)].filter(id=>known.includes(id)).slice(0,row.count)};
  }
  for (const id of known) {
    const profile=value?.profiles?.[id];
    if (profile && types.includes(profile.type)) data.profiles[id]={type:profile.type,rank:validRank(profile.rank)};
  }
  for (const [key,row] of Object.entries(value?.weeks ?? {})) {
    if (!/^(?:be|bl|gd|cf|ss|am|vw)?-(?:[0-9]|1[0-9]|2[0-2])-[1-5]$/.test(key) || !validCount(row?.count)) continue;
    const spend = {};
    for (const id of known) {
      const amount=row.spend?.[id];
      if (amount && validCount(amount)) spend[id]=amount;
    }
    if (sum(spend)<=row.count) data.weeks[key]={count:row.count,spend};
  }
  return data;
}
const sum = entries=>Object.values(entries).reduce((a,b)=>a+b,0);

export function reconcile(input,active) {
  const data = structuredClone(input);
  const released = [];
  for (const type of capacities) data[type].holders=data[type].holders.filter(id=>{
    const keep = active.includes(id) && (type!=='air' || equipmentCheck(data.profiles[id],data.need).allowed);
    if (!keep) released.push({type,id});
    return keep;
  });
  // Spent instruction points are not an item returned by removing a fighter.
  return {data,released};
}

export function totals(data,kind,week='') {
  if (kind==='points') {
    const {count,spend}=data.weeks[week] ?? {count:0,spend:{}};
    const used=sum(spend);
    return {count,used,free:count-used,holders:Object.keys(spend),spend};
  }
  const {count,holders}=data[kind];
  return {count,used:holders.length,free:count-holders.length,holders,spend:{}};
}

export function allocate(input,active,{kind,action,id,replace,week,count,type,rank,need,amount}) {
  const fail = (text,conflict=false)=>({data:input,text,conflict});
  const data = structuredClone(input);
  const ok = text=>({data,text,conflict:false});
  const points = kind==='points';
  if (points ? !week : !capacities.includes(kind)) return fail('先选本章和周次。');
  const old=totals(data,kind,week);
  if (action==='capacity') {
    if (!validCount(count)) return fail('请输入 0 到 99 的整数。');
    if (count<old.used) return fail('已分配超过新数量，请先撤销一部分。');
    if (points) data.weeks[week]={count,spend:old.spend};
    else data[kind].count=count;
    if (kind==='air') {
      const next=validRank(need);
      if (old.holders.some(p=>!equipmentCheck(data.profiles[p],next).allowed)) {
        return fail('有持有人的指挥不符合新门槛，请先撤销或改派。');
      }
      data.need=next;
    }
    return ok('已更新可用总量。');
  }
  if (action==='remove' && old.holders.includes(id)) {
    if (points) delete data.weeks[week].spend[id];
    else data[kind].holders=old.holders.filter(p=>p!==id);
    return ok('已撤销本次分配。');
  }
  if (action!=='give' || !active.includes(id)) return fail('请先选本战队员。');
  if (points) {
    if (!validCount(amount) || !amount) return fail('请填本周分给此人的点数。');
    if (amount>old.free+(old.spend[id]??0)) return fail('超过本周预算，请调整点数或撤销已有安排。');
    data.weeks[week].spend[id]=amount;
    return ok('已更新此人本周的指导点。');
  }
  if (kind==='air') {
    data.profiles[id]={type:types.includes(type)?type:'',rank:validRank(rank)};
    const check=equipmentCheck(data.profiles[id],data.need);
    if (!check.allowed) return fail(check.text);
  }
  if (old.holders.includes(id)) return ok('已保留原有分配，未重复占用。');
  if (!old.count) return fail('先填写可用数量并应用。');
  if (old.free>0) data[kind].holders.push(id);
  else if (old.holders.includes(replace)) data[kind].holders=old.holders.map(p=>p===replace?id:p);
  else return fail('没有余量。选择从谁手里转交，或保留原分配。',true);
  return ok(replace?'改派完成。':'分配完成。');
}
