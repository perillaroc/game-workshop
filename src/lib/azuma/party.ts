import { button, card, dataset, editUrl, group, link, node, numeric, select, toUrl } from './ui';
import { guide } from './paths';
import { choices, formations, lineup, nextMilestone } from './party-rules.mjs';

type Role = {
  key:string; role:string; goal:string; first:string; gear:string; then:string; when:string; cheap:string; purpose:string;
  birthday:string; talk:string; gift:string; visit:string; visitHref:string; href:string;
  growth:[string,number,string,string,string][]; switch?:[string,number,string,string];
};
type Team = { title:string; href:string; unlock:string; lead:string; pick:string; explain:string;
  slots:[string,string,string][]; swaps:[string,string,string,string][]; alt:[string,string,string] };
type Position = {name:string; role:string; pos:number; hint:string};
type Stage = { title:string; href:string; lead:string; teams:string[] };
type Party = { roles:Record<string, Role>; teams:Record<string,Team>; stages: Stage[];
  styles:string[][]; elements:string[][]; battles:string[][] };
const criteria = ['stage','member','style','element','battle'];
const board = guide + 'teams/compare/';
const short = (params: URLSearchParams, field: string) => (params.get(field) || '').slice(0, 55);
const context = (params:URLSearchParams) => Object.fromEntries(criteria.map(k=>[k,short(params,k)]));
const unique = (words:string[]) => Array.from(new Set(words));
const valid = (list:object, value:string) => Object.hasOwn(list,value);
const query = () => new URLSearchParams(location.search);
const locate = (role:Role) => role.when.replace(/ /g,'');
const blank = (items:string[], caption='不限'): Array<string | [string,string]> => [['',caption],...items];

function rolePicker(panel: HTMLElement, data:Party) {
  const people = Object.entries(data.roles);
  const areas = unique(people.map(([,r])=>locate(r)));
  const filters = [select('职责','job',blank(unique(people.map(([,r])=>r.role))),short(query(),'job')),
    select('什么时候查名单','when',blank(areas),short(query(),'when'))];
  const form = node('div','az-controls');
  const out = node('div','az-list');
  const count = node('p','az-sub');
  count.setAttribute('role','status');
  const update = () => {
    const [job, when] = filters.map(f=>f.el.value);
    editUrl({job:job || '',when:when || ''});
    out.replaceChildren();
    for (const [name, role] of people) {
      if ((job && job!==role.role) || (when && when!==locate(role))) continue;
      const item = link(role.href,'','az-choice');
      item.append(group(node('b','',name),node('small','az-badge',role.role)),node('span','',locate(role)),
        node('small','',role.purpose),node('span','az-value','等级／牵绊　'+role.goal));
      out.append(item);
    }
    count.textContent = out.childElementCount ? `共 ${out.childElementCount} 位。点人名查投入顺序和下一项成长。` : '没有同时满足这两个条件的人，调整职责或进度再查。';
  };
  for (const f of filters) { form.append(f.container); f.el.addEventListener('change',update); }
  panel.append(form, group(count, button('清空条件',()=>{for(const f of filters) f.el.value='';update();},'az-plain')),
    out, link(guide+'characters/monsters/basics/','另查魔物伙伴 →','az-more'));
  update();
}

function profile(panel:HTMLElement,data:Party,name:string) {
  const role = data.roles[name]!;
  const q=query(), from=short(q,'team');
  const links=group();
  if(valid(data.teams,from)) {
    const state=lineup(formations(data,from),short(q,'mode'),short(q,'step'));
    const params={...context(q),step:String(state.step),mode:state.plan.id};
    links.append(link(toUrl(data.teams[from]!.href,params)+'#az-tool',`← 返回 ${from} · ${state.step ? '第 '+state.step+' 次轮换':'出村'}`,'az-tag az-dark'));
  }
  links.append(link(role.visitHref,/^7\.[4567]\./.test(role.visit)?'交往与事件':'相关任务与家庭'),
    link(toUrl(board,{member:name}),'按 '+name+' 选队'));
  const summary=node('div','az-three');
  summary.append(card(locate(role),role.purpose),card('等级／牵绊　'+role.goal,role.first),
    card('先给什么装备',role.gear));
  panel.append(links,summary,node('p','az-sub','接下来　'+role.then));
  const needsBond=role.growth.some(g=>g[0]==='牵绊');
  const level=numeric('当前等级',1,999,1),bond=numeric('当前牵绊',1,10);
  const inputs=group(level.container);
  if(needsBond)inputs.append(bond.container);
  const results=node('div','az-next');
  results.setAttribute('aria-live','polite');
  const refresh=()=>{
    results.replaceChildren();
    for(const [label,val] of [['等级',level.current()],['牵绊',bond.current()]] as const) {
      const {count,next}=nextMilestone(role.growth,label,val);
      if(!count) continue;
      if(!next.length) results.append(node('p','',label+'已到本表最后一档。'));
      for(const [,n,skill,kind,detail] of next) {
        const item=node('p');
        item.append(node('b','',label+' '+n+'　'+skill), '　'+kind+' · '+detail);
        results.append(item);
      }
    }
  };
  inputs.addEventListener('input',refresh);
  refresh();
  panel.append(node('h3','','下一项成长'),inputs,results,
    node('p','az-sub',needsBond?'按已登记的两条成长线分开查。强化效果还要核对基础技能是否已学会。':'本角色按等级成长，无需填写牵绊。'));
  if(role.birthday) panel.append(node('p','az-note',`生日　${role.birthday}　·　${role.talk}　·　可以送${role.gift || role.cheap}`));
  const teamLinks=group();
  for(const [key,t] of Object.entries(data.teams)) {
    const position=t.slots.findIndex(s=>s[0]===name)+1;
    if(position) teamLinks.append(link(t.href,`${key} · ${position} 号${position<=3?'首发':'候补'}`));
    if(role.switch?.[0]===key) {
      const [,pos,old,condition]=role.switch;
      teamLinks.append(link(toUrl(t.href,{mode:'sub-'+role.key.replace('.','-')}),`${key} · ${pos} 号换下${old}`),node('span','az-sub',condition));
    }
  }
  const more=node('details','az-more-info');
  more.append(node('summary','',`队内位置与替补条件（${teamLinks.querySelectorAll('a').length} 套）`),teamLinks);
  panel.append(more);
}

function teamPicker(panel:HTMLElement, data:Party, key:string) {
  const q = query();
  const selector = (name:string,label:string,entries:string[])=>select(label,name,blank(entries),short(q,name));
  const filters = [
    selector('stage','游戏阶段',data.stages.map(s=>s.title)), selector('member','想带谁',[...Object.keys(data.roles),'水牛哞哞']),
    selector('style','主角流派或神器',data.styles.map(r=>r[0]!)), selector('element','要补的属性',data.elements.map(r=>r[0]!)),
    selector('battle','卡在什么地方',data.battles.map(r=>r[0]!)),
  ];
  const form = node('div','az-controls');
  const advice = node('div','az-advice');
  const out = node('div','az-list');
  const count = node('strong','az-count');
  count.setAttribute('aria-live','polite');
  const rowKeys = ['style','element','battle'];
  const hints = [
    ['生存','效率','后期'], ['直接选队','只换一人','主角补足'], ['起步','注意事项'],
  ];
  const update = () => {
    const params = Object.fromEntries(filters.map(f=>[f.el.name,f.el.value]));
    editUrl(params);
    const {member,stage}=params;
    const matches=choices(data,params);
    const current=data.stages.find(s=>s.title===stage);
    const wanted=member && valid(data.roles,member) ? data.roles[member] : null;
    const early=current && data.stages.indexOf(current)<4;
    advice.replaceChildren();
    if(current)advice.append(group(link(current.href,current.title+'任务配队 →'),node('span','az-sub',current.lead)),
      node('p','az-sub',early?'以下按开场三人的最早阶段筛选，具体要看任务与牵绊。':data.stages.indexOf(current)===4?
      '候补规则适用于六个位置，后续成员仍须分别解锁。':'只列出本阶段专章中提到的队号。固定同行请以任务为准。'));
    if (wanted) {
      const line=node('p','az-sub');
      line.append(link(wanted.href,member+'培养 →','az-more'),'　'+locate(wanted)+' · '+(wanted.switch?.[3] || wanted.purpose));
      advice.append(line);
    }
    [data.styles,data.elements,data.battles].forEach((rows,i)=>{
      const row=rows.find(r=>r[0]===params[rowKeys[i]!]);
      if(!row)return;
      const item=node('div','az-note');
      row.slice(1).forEach((cell,j)=>{
        const p=node('p');p.append(node('b','',hints[i]?.[j]+'　'),cell);item.append(p);
      });
      const dest=/6\.2\.(\d+)/.exec(row.join(' '));
      const match=dest ? data.stages[Number(dest[1])-1] : null;
      if(match)item.append(link(match.href,'看'+match.title+'的临时编队 →','az-more'));
      advice.append(item);
    });
    count.textContent = matches.length ? `匹配 ${matches.length} 套` : '没有匹配的固定队号';
    out.replaceChildren();
    for(const id of matches) {
      const team=data.teams[id]!;
      const role=wanted;
      const pos=team.slots.findIndex(row=>row[0]===member)+1;
      const mode=role?.switch?.[0]===id?'sub-'+role.key.replace('.','-'):early?'trio':'';
      const item=link(toUrl(team.href,{...params,mode}),'','az-choice');
      const placement=pos? (pos<=3?'首发':'候补')+' '+pos+' 号':role?.switch?'替补 '+role.switch[1]+' 号':'';
      const names=lineup(formations(data,id),mode,0).front.map((s:Position)=>s.name);
      item.append(group(node('b','',id+'　'+team.title),...(placement?[node('small','az-badge',placement)]:[])),
        node('span','',names.join(' · ')),node('small','',team.pick));
      if (early && role?.switch) item.append(node('small','az-value','仅作后续替补参考，先核对上面列出的入队条件。'));
      if (early && pos>3) item.append(node('small','az-value','本阶段未开放候补，需调至前三格。'));
      out.append(item);
    }
    if(!matches.length) out.append(node('p','az-sub',current || params.battle ? '先按上面的任务条件安排人选，或放宽其他条件。':'试着减少一个条件，再查首发与候补。'));
  };
  for(const f of filters){form.append(f.container);f.el.addEventListener('change',update);}
  const initial = ({'6.4':'style','6.5':'element','6.6':'battle','6.7':'member'} as Record<string,string>)[key];
  if(initial)form.prepend(filters.find(f=>f.el.name===initial)!.container);
  panel.append(form,advice,group(count,button('重置筛选',()=>{for(const f of filters)f.el.value='';update();},'az-plain')),out);
  update();
}

function team(panel:HTMLElement,data:Party,key:string) {
  const item=data.teams[key]!;
  const variants=formations(data,key);
  const initial=()=>lineup(variants,short(query(),'mode'),short(query(),'step'));
  let state=initial();
  const selector=select('按同行条件调整','mode',variants.map((v:{id:string;label:string})=>[v.id,v.label]),state.plan.id);
  const heading=group(selector.container,link(toUrl(board,context(query()))+'#az-tool','回选队条件'));
  const prev=button('上一步',()=>change(-1)),next=button('换一次',()=>change(1),'az-dark');
  const reset=button('回出村',()=>change(-state.step),'az-plain');
  const counter=node('strong','az-count');
  const actions=group(counter,prev,next,reset);
  const message=node('div','az-next');
  message.setAttribute('role','status');
  const field=node('div','az-three az-front'),bench=node('div','az-row az-bench');
  const condition=node('p','az-note');
  const replacement=node('p','az-sub',item.alt.join('　'));
  const intro=node('details','az-more-info');
  intro.append(node('summary','','什么时候能凑齐 · 主角做什么'),node('p','',item.unlock),node('p','',item.lead));
  panel.append(heading,condition,actions,message,field,bench,replacement,intro);

  function render() {
    const {step,plan,front,full,change}=state;
    selector.el.value=plan.id;
    panel.dataset.mode=plan.id;
    panel.dataset.step=String(step);
    condition.textContent=plan.note || (full?item.pick:'只有前排可用。开放候补后再按六人顺序轮换。');
    counter.textContent=full?(step?`第 ${step} 次 / 6`:'出村 · 0 / 6'):'仅看起步阵容';
    for(const b of [prev,next,reset])b.hidden=!full;
    prev.disabled=reset.disabled=!step;
    next.disabled=step===6;
    message.replaceChildren(node('b','',change));
    const tip = plan.id==='base'?item.swaps[step]![3]
      : full ? (step===6?'已轮回起始阵容。':`下一位　${state.bench[0].name} · ${state.bench[0].role}`)
      : '按可用位置安排，缺少的职责交给主角。';
    message.append('　'+tip,node('div','az-now','当前在场　'+front.map((m:Position)=>m.name).join(' · ')));
    const profileLink=(person:Position,visible:boolean)=>{
      const {name,role,hint,pos}=person;
      const url=valid(data.roles,name)?toUrl(data.roles[name]!.href,{...context(query()),team:key,step:String(step),mode:plan.id})
        :guide+'characters/monsters/basics/';
      const enter=visible && step>0 && person===front[2];
      const el=link(url,'',visible?'az-card az-person'+(enter?' az-in':''):'az-tag');
      el.dataset.person=name;
      if(visible) el.append(node('span','az-value',pos+' 号 · '+role+(enter?' · 上场':'')),
        node('b','',name+' ↗'),node('small','',hint));
      else el.textContent=pos+' '+name;
      return el;
    };
    field.replaceChildren(...front.map((p:Position)=>profileLink(p,true)));
    bench.replaceChildren(node('span','az-sub','候补顺序'),...state.bench.map((p:Position)=>profileLink(p,false)));
    bench.hidden=!full;
  }
  function change(delta:number,mode=state.plan.id) {
    state=lineup(variants,mode,state.step+delta);
    editUrl({step:String(state.step),mode:state.plan.id},false);
    render();
  }
  selector.el.addEventListener('change',()=>change(-state.step,selector.el.value));
  addEventListener('popstate',()=>{state=initial();render();});
  render();
}

export async function mountParty(panel:HTMLElement,key:string) {
  const data=await dataset<Party>('party');
  if (key==='5.0' || key==='0.8') return rolePicker(panel,data);
  if (valid(data.teams,key)) return team(panel,data,key);
  const person=Object.keys(data.roles).find(n=>data.roles[n]!.key===key);
  if (person) return profile(panel,data,person);
  return teamPicker(panel,data,key);
}
