import {button, dataset, group, link, node, numeric, select} from './ui';
import {guide} from './paths';
import {costBatch,dimensions,feast,materials,quantity,recipes,sum,summer} from './budget-rules.mjs';

type Counts=Record<string,number>;
type Flags={powders:boolean;flowers:boolean;soil:boolean;description:boolean};
type Draft={goal:Counts;stock:Counts;flags:Flags;buy:string[];fund:number;plan:string};
type Item={a:string;group:string;recipe:Counts;source:string;note:string;policy?:string;fee?:number};
type Plan={fig:string;title:string;goal:Counts;lv:number;previous:string;live:number;jobs:Counts;hint:string};
type Book={
  paths:Record<string,string>;owners:Record<string,string>;mats:Record<string,string>;cost:Record<string,[number,string]>;
  plans:Plan[];figures:Record<string,string>;build:Record<string,Item>;menu:Record<string,Item>;potion:Record<string,Item>;
};
type Bill={
  need:Counts;missing:Counts;manual:Counts;used:Counts;fee:number;purchase:number;estimate:string[];unknown:string[];
  sources:Record<string,[string,number][]>;steps:Array<{name:string;quantity:number;recipe:Counts}>;
};
const money=(n:number)=>n.toLocaleString('zh-CN')+' G';
const entries=Object.entries;
const dict=(value:unknown):value is Record<string,unknown>=>!!value && typeof value==='object' && !Array.isArray(value);
const numberList=(obj:unknown,allowed:Set<string>)=>!dict(obj)?{}:Object.fromEntries(entries(obj)
  .filter(([k,v])=>allowed.has(k) && typeof v==='number').map(([k,v])=>[k,quantity(v)]));
const initial=(goal:Counts={},stock:Counts={},fund=0,plan=''):Draft=>({goal:{...goal},stock:{...stock},fund,plan,
  flags:{powders:false,flowers:false,soil:false,description:false},buy:[]});
const identity=(a:Counts,b:Counts)=>Object.keys(a).length===Object.keys(b).length && entries(a).every(([n,v])=>b[n]===v);
function check(label:string,value:boolean,update:(v:boolean)=>void) {
  const el=node('input');
  el.type='checkbox';el.checked=value;
  el.addEventListener('change',()=>update(el.checked));
  const wrap=node('label','az-check');
  wrap.append(el,label);
  return wrap;
}
function disclosure(title:string) {
  const el=node('details','az-more-info');
  el.append(node('summary','',title));
  return el;
}

export async function mountBill(panel:HTMLElement,chapter:string,tool:string) {
  const building=tool==='village',drug=['3.10.3','附录F.6.7'].includes(chapter);
  const kind=building?'building':drug?'drug':'food';
  const b=await dataset<Book>(tool);
  const db=building?b.build:drug?b.potion:b.menu;
  const targets=Object.keys(db);
  const stockNames=new Set<string>(Object.values(recipes(b,kind,{powders:true}) as Record<string,Item>)
    .flatMap(r=>Object.keys(r.recipe)));
  if(building)targets.forEach(n=>stockNames.add(n));
  const plans=b.plans || [];
  const planFor=(fig:string)=>plans.find(p=>p.fig===fig);
  const cache='azuma:order:v2:'+kind;
  let state=initial(),previous:Draft|undefined;
  const notices=node('p','az-sub');
  const fallback=()=>{notices.textContent='当前浏览器不允许保存临时清单，离开此页前请记下结果。';};
  const note='清单保留在当前标签页。再次打开可继续计算，跨设备时请另行记录。';
  notices.textContent=note;
  const backup=()=>{previous=structuredClone(state);};
  function save() {
    try { sessionStorage.setItem(cache,JSON.stringify(state)); } catch {fallback();}
  }
  function restore() {
    try{
      const d=JSON.parse(sessionStorage.getItem(cache)||'null');
      if(!dict(d))return false;
      state.goal=numberList(d.goal,new Set(targets));
      state.stock=numberList(d.stock,stockNames);
      state.fund=typeof d.fund==='number'?quantity(d.fund):0;
      state.plan=typeof d.plan==='string' && planFor(d.plan)?d.plan:'';
      if(dict(d.flags))for(const k of Object.keys(state.flags) as Array<keyof Flags>)state.flags[k]=d.flags[k]===true;
      if(Array.isArray(d.buy))state.buy=d.buy.filter(n=>stockNames.has(n)&&Object.hasOwn(b.cost,n));
      return true;
    } catch{fallback();return false;}
  }
  const remembered=restore();
  const q=new URLSearchParams(location.search);
  const addTarget=targets.find(n=>db[n]!.a===q.get('item'));
  if(addTarget){
    backup();
    state.goal[addTarget]=state.goal[addTarget] || 1;
    state.plan='';
  } else if(q.get('batch')==='feast' && kind==='food') {
    backup();state.goal={...feast};
  } else if(!remembered) {
    if(building) {
      if(chapter==='2.7')state=initial(summer,materials,1500);
      else {
        const first=plans[({'2.8':8,'2.9':12,'2.13':3} as Record<string,number>)[chapter]??0]!;
        state=initial(first.goal,{},0,first.fig);
      }
    } else state=initial(drug?{解毒秘药:1,解咒秘药:1,解麻秘药:1,顽强秘药:1,醒神秘药:1}:feast);
  }
  const ref=(tag:string,label:string)=>tag && b.owners[tag]?link(guide+b.paths[b.owners[tag]!]+'#'+tag,label,'az-more'):node('span','',label);
  const dbFor=():Record<string,Item>=>recipes(b,kind,state.flags);
  const goods=(name:string)=>ref(dbFor()[name]?.a || b.mats[name] || b.cost[name]?.[1] || '',name);
  const totals=node('div','az-next az-bill-total');
  totals.setAttribute('role','status');
  const result=node('div','az-bill');
  const settings=node('div','az-advice');
  const available=node('div','az-quantity-list');
  const goalList=node('div','az-quantity-list');
  const aliases=node('div','az-advice');
  const stock=disclosure(building?'已有建筑、材料和奖励':'库存抵扣与购入选项');
  stock.open=true;
  const editor=node('div','az-advice');
  const addForm=disclosure(building?'添加建筑或摆设':'添加'+(drug?'药品':'料理'));
  const directions=building?'已有建筑和领到的成品都填入库存。先扣成品，再扣原料。买材料的费用另列。'
    :'目标份数按亲手制作计算。做菜时先扣库存中的半成品，再扣下层材料。标有表价的半成品可以选购。';
  const control=group();
  const fresh=(next:Draft)=>{
    backup();state=next;render();
  };
  const newPlan=(p:Plan)=>fresh({...initial(p.goal,state.stock,state.fund,p.fig),flags:{...state.flags}});
  const tools=group();
  if(building) {
    tools.append(button('夏村交差示例',()=>fresh(initial(summer,materials,1500))));
    const plan=select('套用村庄布局','plan',[['','保留库存，选择目标'],...plans.map(p=>[p.fig,p.title] as [string,string])],'');
    const load=()=>{const chosen=planFor(plan.el.value);if(chosen)newPlan(chosen);};
    tools.append(plan.container,button('套用',load));
  } else if(drug) {
    tools.append(button('五种解除药',()=>fresh(initial({解毒秘药:1,解咒秘药:1,解麻秘药:1,顽强秘药:1,醒神秘药:1}))),
      button('无敌秘药',()=>fresh(initial({无敌秘药:1}))));
  } else tools.append(button('天之宴四道',()=>fresh(initial(feast))),button('已有番茄酱 1 份',()=>fresh(initial(feast,{番茄酱:1}))),
    button('抹茶点心',()=>fresh(initial({抹茶曲奇:2,抹茶布丁:1},{黄油:1,抹茶:1,牛奶:1,黑草:2}))));
  const undo=button('撤销替换',()=>{if(!previous)return;state=previous;previous=undefined;render();},'az-plain');
  tools.append(button('清空',()=>fresh(initial()),'az-plain'),undo);
  const goalHeading=node('h3','',building?'目标建筑与数量':'准备制作的份数');
  const stockTip=node('p','az-sub',directions);
  stock.append(stockTip,available);
  editor.append(goalHeading,goalList,addForm,control,settings,stock);
  panel.replaceChildren(tools,totals,aliases,editor,result,notices);
  if(building)panel.append(group(link(guide+'villages/layouts/','分阶段布局'),link(guide+'villages/max-level/','满级布局'),link(guide+'reference/buildings/budget/','建设原表')));
  else panel.append(group(link(guide+'story/feast/','回天之宴'),link(guide+'reference/cooking/batch/','料理备料'),link(guide+'production/crafting/medicine/','药学')));

  const picker=node('input');
  picker.type='search';picker.placeholder='按名称、组别、用料或来源缩小范围';
  picker.setAttribute('aria-label','筛选目标');
  const product=select('可选目标','product',[],'');
  function filterTargets() {
    const words=picker.value.normalize('NFKC').toLowerCase().trim().split(/\s+/);
    product.el.replaceChildren();
    for(const [n,item] of entries(db)) {
      const text=[n,item.group,item.source,...Object.keys(item.recipe)].join(' ').toLowerCase();
      if(words.every(w=>text.includes(w)))product.el.add(new Option(n+' · '+item.group,n));
    }
    const empty=!product.el.length;
    product.el.disabled=empty;
    if(empty)product.el.add(new Option('没有符合条件的目标',''));
  }
  picker.addEventListener('input',filterTargets);
  const qty=numeric('数量',1,999999,1);
  const add=button('加入清单',()=>{
    const n=product.el.value;if(!n || !Object.hasOwn(db,n))return;
    backup();state.goal[n]=quantity((state.goal[n]||0)+qty.current());state.plan='';render();
    goalList.querySelector<HTMLInputElement>(`[data-name="${CSS.escape(n)}"]`)?.focus();
  },'az-dark');
  filterTargets();
  addForm.append(picker,group(product.container,qty.container,add));

  function inputRow(name:string,field:'stock'|'goal',demand?:number) {
    const row=node('div','az-quantity');
    const input=numeric('',state[field][name]||0,999999);
    const label=(field==='goal'?'目标 ':'库存 ')+name;
    input.el.setAttribute('aria-label',label);
    input.el.dataset.name=name;
    const head=node('div');
    head.append(goods(name));
    if(demand!==undefined)head.append(node('small','az-sub','　需 '+demand));
    row.append(head,input.container);
    if(field==='goal'){
      const remove=button('×',()=>{backup();delete state.goal[name];state.plan='';render();},'az-plain');
      remove.setAttribute('aria-label','移除 '+name);row.append(remove);
    }
    if(field==='stock' && !building && Object.hasOwn(dbFor(),name) && !state.goal[name] && b.cost[name]){
      const buy=check('缺口买入 · '+money(b.cost[name]![0])+'/份',state.buy.includes(name),yes=>{
        state.buy=state.buy.filter(n=>n!==name);
        if(yes)state.buy.push(name);
        render();
        available.querySelector<HTMLInputElement>(`input[data-name="${CSS.escape(name)}"]`)?.focus({preventScroll:true});
      });
      row.append(buy);
    }
    input.el.addEventListener('input',()=>{
      state[field][name]=input.current();
      if(field==='goal')state.plan='';
      calculate(false);
    });
    input.el.addEventListener('change',()=>calculate(true));
    return row;
  }

  function summary(bill:Bill) {
    const missing=entries(bill.missing),units=sum(bill.missing);
    const uncertain=bill.unknown.length || bill.estimate.length || sum(bill.manual);
    const shortage=Math.max(0,bill.fee-state.fund);
    totals.replaceChildren();
    totals.append(node('b','',missing.length?`还缺 ${missing.length} 种 · ${units} 份`:
      sum(bill.manual)?'仍有成品需要核对':'已列原料足够'));
    if(building) {
      totals.append(node('p','',`已知制作费 ${money(bill.fee)}，资金还差 ${money(shortage)}`));
      if(bill.purchase) totals.append(node('p','az-sub',`若按表价补购缺料，另计 ${money(bill.purchase)}，合计还差 ${money(Math.max(0,bill.fee+bill.purchase-state.fund))}。`));
    } else {
      totals.append(node('p','',`${uncertain?'已知购料费小计':'全部缺料表价'}　${money(bill.purchase)}`));
    }
    if(bill.unknown.length)totals.append(node('p','az-sub','未计价　'+bill.unknown.join('、')+'，请另查来源。'));
    if(bill.estimate.length)totals.append(node('p','az-sub','费用另查建造预览　'+bill.estimate.join('、')));
    if(sum(bill.manual))totals.append(node('p','az-sub','先查任务或实物　'+entries(bill.manual).map(([n,c])=>n+' × '+c).join('、')));
    if(!building)return;
    const m=dimensions(b,state.goal,state.flags.description);
    const plan=planFor(state.plan);
    const line=node('div','az-note');
    line.append(node('b','',plan?.title || (identity(state.goal,summer)?'夏村交差 · 两店两旗':'当前建设目标')),
      node('p','',`床位 ${m.beds}　店铺等岗位 ${m.shops}　牧场建筑 ${m.barns}　占地参考 ${m.grid} 格`),
      node('p','az-sub',`设施 ${m.capacity}　摆设 ${m.ornaments}　地形 ${m.terrain}。实际入住人数请到村庄界面确认。`));
    if(m.uncertain.length)line.append(node('p','az-sub','尺寸未定，未计占地　'+m.uncertain.join('、')));
    if(!plan && identity(state.goal,summer)) {
      line.append(node('p','az-sub','当前按杂货店 '+(state.stock.杂货店||0)+'、碧海旗 '+(state.stock.碧海旗||0)+'、木材 '+(state.stock.木材||0)+'、石材 '+(state.stock.石材||0)+'、资金 '+money(state.fund)+' 计算。示例值可在下方修改。'));
    }
    if(plan) {
      line.append(node('p','',`图中参考　${plan.lv} 级 · 实住 ${plan.live} 人 · 派工 ${sum(plan.jobs)} 人。${plan.hint}`));
      const old=plans.find(p=>p.title===plan.previous);
      const links=group(link(guide+b.figures[plan.fig],'打开布局图 ↗'));
      if(old)links.append(button('按「'+old.title+'」扣已有',()=>{
        backup();state.stock={...state.stock,...old.goal};render();
      }));
      line.append(links);
      if(old)line.append(node('p','az-sub','套用上一阶段时，同名建筑的库存会按图中数量替换。'));
    }
    aliases.replaceChildren(line);
  }
  function breakdown(bill:Bill) {
    const stepsOpen=!!result.querySelector('details[open]');
    result.replaceChildren();
    const db=dbFor();
    const rows=node('div','az-gaps');
    for(const [n,q] of entries(bill.missing)){
      const row=node('div','az-gap');
      const price=b.cost[n];
      const head=group(goods(n),node('strong','az-count','× '+q));
      head.append(price?ref(price[1],money(price[0])+'/份'):node('small','az-sub','未定价'));
      row.append(head,node('small','az-sub','来自　'+(bill.sources[n]||[]).map(([source,count])=>source+' × '+count).join('、')));
      rows.append(row);
    }
    if(rows.childElementCount)result.append(node('h3','','逐项缺口与来源'),rows);
    if(sum(bill.used))result.append(node('p','az-sub','已抵扣　'+entries(bill.used).map(([n,q])=>n+' × '+q).join('、')));
    if(!bill.steps.length)return;
    const process=disclosure((building?'建设':'制作')+'顺序 · '+bill.steps.length+' 项');
    process.open=stepsOpen || building && bill.steps.length<=3;
    for(const step of bill.steps) {
      const item=db[step.name]!;
      const line=node('div','az-gap');
      line.append(group(goods(step.name),node('strong','az-count','× '+step.quantity)),
        node('p','',entries(step.recipe).map(([n,c])=>n+' × '+c*step.quantity).join('、')),
        node('small','az-sub',[item.source,item.note,item.policy==='资料零费用'?'资料列零费用，开工前再查实物':''].filter(Boolean).join(' · ')));
      process.append(line);
    }
    result.append(process);
  }
  function calculate(rebuild:boolean) {
    save();
    aliases.replaceChildren();
    if(!sum(state.goal)){
      totals.textContent='清单为空，添加目标后再查缺口。';
      result.replaceChildren();stock.hidden=true;return;
    }
    try {
      const bill=costBatch(b,kind,state.goal,state.stock,{...state.flags,buy:state.buy}) as Bill;
      summary(bill);
      breakdown(bill);
      stock.hidden=false;
      if(rebuild){
        const needs=entries(bill.need);
        const seen=new Map(Array.from(available.children,el=>[el.querySelector<HTMLInputElement>('[data-name]')!.dataset.name,el]));
        if(needs.length===seen.size && needs.every(([n])=>seen.has(n))){
          for(const [n,count] of needs)seen.get(n)!.querySelector('small')!.textContent='　需 '+count;
        } else {
          available.replaceChildren(...needs.map(([n,count])=>inputRow(n,'stock',count)));
        }
      }
    } catch {
      totals.textContent='配方循环或资料有误，暂时无法计算。请查下方原表。';
      result.replaceChildren();stock.hidden=true;
    }
  }
  function render() {
    undo.disabled=!previous;
    addForm.open=!sum(state.goal);
    goalList.replaceChildren(...Object.keys(state.goal).map(n=>inputRow(n,'goal')));
    control.replaceChildren();settings.replaceChildren();available.replaceChildren();
    if(building){
      const input=numeric('手上资金 G',state.fund,999999);
      input.el.addEventListener('input',()=>{state.fund=input.current();calculate(false);});
      control.append(input.container,node('span','az-sub','先算制作费，购料按需要另加。'));
    }
    const flags:Array<[keyof Flags,string]>=building?[['flowers','花店按木 5、石 30'],['description','异国住宅按说明床位'],['soil','高台改用土，来源另查']]:
      drug?[]:[['powders','麻痹粉、睡眠粉也自制']];
    if(flags.length)settings.append(group(...flags.map(([k,label])=>check(label,state.flags[k],checked=>{
      state.flags[k]=checked;available.replaceChildren();calculate(true);
    }))));
    calculate(true);
  }
  render();
}
