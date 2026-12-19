import { allocate, equipmentCheck, totals, weekKey } from './houses-resources.mjs';
import { skillRanks } from './houses-enlist.mjs';
import { guide, type Progress } from './houses-reader';
import type { Member } from './houses-catalog';
import { link, node } from './houses-tools';
import type { Resources } from './houses-draft';

const names={air:'飞行骑士团',gem:'知识宝珠',points:'指导点'};
type Kind=keyof typeof names;
const classes:Record<string,string>={physical:'飞行物理',magic:'飞行施法',ground:'地面职业'};
const rankOptions=Object.fromEntries(skillRanks.map(s=>[s,s]));

function selector(title:string,items:Record<string,string>,key:string) {
  const label=node('label',title);
  const field=node('select');
  field.dataset.stock=key;
  for (const [value,name] of Object.entries(items)) field.add(new Option(name,value));
  label.append(field);
  return {label,field};
}

function numberBox(title:string,key:string) {
  const label=node('label',title);
  const field=node('input');
  field.inputMode='numeric';
  field.type='number';
  field.min='0';
  field.max='99';
  field.step='1';
  field.required=true;
  field.dataset.stock=key;
  label.append(field);
  return {label,field};
}

export function supplies(root:HTMLElement,state:Progress,people:Map<string,Member>,save:(data:Resources)=>boolean) {
  const label=(id:string)=>people.get(id)?.name ?? '待核对成员';
  const kind=selector('资源',names,'kind');
  const period=selector('本章周次',Object.fromEntries([1,2,3,4,5].map(i=>[i,'第 '+i+' 周'])),'week');
  const choose=node('div','','tool-fields');
  choose.append(kind.label,period.label);
  const title=node('div','','decision');
  const note=node('p','','hint');
  const budget=node('form','','tool-fields');
  const count=numberBox('可用总量','count');
  const need=selector('该团指挥要求',{'':'待核对',...rankOptions},'need');
  budget.append(count.label,need.label,node('button','应用总量'));
  const holders=node('div');
  holders.dataset.holders='';
  const form=node('form','','tool-fields');
  const target=selector('本战队员',{},'target');
  const type=selector('当前兵种',{'':'待核对',...classes},'type');
  const rank=selector('个人指挥',{'':'待核对',...rankOptions},'rank');
  const amount=numberBox('此人本周总点数','amount');
  amount.field.min='1';
  const assign=node('button','分配','tool-primary');
  assign.dataset.give='';
  form.append(target.label,type.label,rank.label,amount.label,assign);
  const check=node('p');
  const result=node('output');
  result.setAttribute('aria-live','polite');
  result.dataset.stockResult='';
  const conflict=node('div','','choices');
  const manual=link('§10.2 · 谁留在地面？',guide+'summary/topics/#fliers');
  root.append(choose,title,note,budget,holders,form,check,result,conflict,manual);
  let data:Resources;
  let active:string[]=[];
  const current=()=>kind.field.value as Kind;
  const week=()=>weekKey(state,Number(period.field.value));
  const status=()=>totals(data,current(),week());

  function eligibility() {
    check.textContent=current()==='air' && target.field.value ?
      equipmentCheck({type:type.field.value,rank:rank.field.value},data.need).text : '';
    conflict.replaceChildren();
  }
  function candidate() {
    const id=target.field.value;
    type.field.value=data.profiles[id]?.type ?? '';
    rank.field.value=data.profiles[id]?.rank ?? '';
    amount.field.value=String(status().spend[id] ?? 1);
    eligibility();
  }
  function paint() {
    const air=current()==='air';
    const points=current()==='points';
    const {count:capacity,free,used,holders:ids,spend}=status();
    const unit=points?'点':air?'支':'颗';
    period.label.hidden=!points;
    note.textContent=points?'按实际可指导的周次输入预算。同一人再次填写会替换本周点数。换人不退还已用点数。':
      air?'同一指挥要求的飞行团按数量核对。不同门槛请分开试算。未确定资格时先预留。':
      '知识宝珠按实际持有数量分配。换人或离开本战名单后可交给其他人。';
    title.replaceChildren(node('h3',names[current()]+' · 剩余 '+free+' '+unit),node('p','已分配 '+used+' / '+capacity+(air?' · 指挥 '+(data.need||'待核对'):'')));
    title.dataset.remaining=String(free);
    for (const el of [need,type,rank]) el.label.hidden=el.field.disabled=!air;
    manual.hidden=!air;
    amount.label.hidden=amount.field.disabled=!points;
    count.field.value=String(capacity);
    need.field.value=data.need;
    budget.hidden=points && !week();
    form.hidden=budget.hidden || !active.length;
    const last=target.field.value;
    target.field.replaceChildren(...active.map(id=>new Option(label(id),id)));
    if (active.includes(last)) target.field.value=last;
    holders.replaceChildren();
    for (const id of ids as string[]) {
      const holder=node('div','','team-member');
      holder.dataset.holder=id;
      const info=node('div');
      info.append(node('strong',label(id)+(points?' · '+spend[id]+' 点':'')));
      if (air) {
        const p=data.profiles[id];
        info.append(node('p',(classes[p?.type] || '兵种待核')+' · 指挥 '+(p?.rank || '待核')+'。'+equipmentCheck(p,data.need).text));
      }
      const remove=node('button','撤销');
      remove.setAttribute('aria-label','撤销分配 · '+label(id));
      remove.onclick=()=>apply('remove',id);
      holder.append(info,remove);
      holders.append(holder);
    }
    if (form.hidden) holders.append(node('p',budget.hidden?'先在编队中选择学级或路线和章节。':'请先从编队中加入本战队员。'));
    candidate();
  }
  function apply(action:string,id=target.field.value,replace='') {
    const input={kind:current(),action,id,replace,week:week(),count:count.field.valueAsNumber,
      need:need.field.value,type:type.field.value,rank:rank.field.value,amount:amount.field.valueAsNumber};
    const newState=allocate(data,active,input);
    result.textContent=newState.text;
    conflict.replaceChildren();
    if (newState.conflict) {
      for (const holder of status().holders as string[]) {
        const reassign=node('button','从'+label(holder)+'转给'+label(id));
        reassign.onclick=()=>apply('give',id,holder);
        conflict.append(reassign);
      }
      const cancel=node('button','保留原分配');
      cancel.onclick=()=>{conflict.replaceChildren(); result.textContent='原分配保持不变。'; assign.focus();};
      conflict.append(cancel);
    } else if (newState.data!==data) {
      data=newState.data;
      if (!save(data)) result.textContent+='浏览器未保存，离开本页前请保留记录。';
      paint();
    }
  }
  budget.onsubmit=e=>{e.preventDefault();apply('capacity');};
  form.onsubmit=e=>{e.preventDefault();apply('give');};
  kind.field.onchange=period.field.onchange=()=>{result.textContent='';paint();};
  target.field.onchange=()=>{result.textContent='';candidate();};
  type.field.onchange=rank.field.onchange=()=>{result.textContent='';eligibility();};
  return (stock:Resources,ids:string[],released:{id:string;type:string}[])=>{
    active=ids;
    data=stock;
    result.textContent=released.map(r=>label(r.id)+'本战不占用'+names[r.type as Kind]+'。').join('');
    paint();
  };
}
