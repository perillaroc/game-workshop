// Pure versions of the V2 reader's costBatch, dimensions and skillBill.
// Dictionaries are separate for food, pharmacy and buildings. A recipe name
// also listed as a supply must never be charged a second time.
export const quantity=(v,cap=999999)=>Number.isFinite(Number(v))?Math.min(cap,Math.max(0,Math.floor(Number(v)))):0;
export const sum=obj=>Object.values(obj).reduce((a,b)=>a+b,0);
const own=(obj,n)=>Object.hasOwn(obj,n);
const add=(obj,n,q)=>{ if(q>0)obj[n]=(obj[n]||0)+q; };
const pairs=Object.entries;
const rawOrder=(book,kind)=>kind==='building'?book.build:kind==='drug'?book.potion:book.menu;
export function recipes(book,kind,opt={}) {
  if(kind==='building')return book.build;
  if(kind==='drug')return {...book.potion,烘炒茶叶:book.menu.烘炒茶叶};
  return opt.powders?{...book.menu,...book.potion}:book.menu;
}
/** @typedef {Record<string,number>} Counts */
/** @returns {{need:Counts,missing:Counts,used:Counts,make:Counts,manual:Counts,direct:Counts,
 *   unknown:string[],estimate:string[],fee:number,purchase:number,sources:Record<string,[string,number][]>,
 *   steps:{name:string,quantity:number,recipe:Counts}[]}} */
export function costBatch(book,kind,goal,stock={},options={}) {
  const building=kind==='building',db=recipes(book,kind,options);
  const manualOnly=r=>r.policy==='先查实物'||r.policy==='任务';
  const buy=new Set(options.buy||[]);
  const order=[],visited=new Set(),route=new Set(),materials={},sources={};
  const formula=n=>building&&options.flowers&&n==='花店街摊'?{木材:5,石材:30,铁:1}:
    building&&options.soil&&n==='高台'?{土:1,石材:2}:db[n].recipe;
  const targets=Object.fromEntries(pairs(goal).filter(([n])=>own(rawOrder(book,kind),n)).map(([n,c])=>[n,quantity(c)]));
  const canBuy=n=>!building&&buy.has(n)&&own(book.cost,n)&&!targets[n];
  function visit(n) {
    if(visited.has(n))return;
    if(route.has(n))throw new Error('请检查配方循环 '+n);
    route.add(n);
    if(own(db,n)&&!manualOnly(db[n])&&!canBuy(n))for(const m of Object.keys(formula(n)))visit(m);
    route.delete(n);
    visited.add(n);
    order.push(n);
  }
  for(const [n,q] of pairs(targets))if(q>0)visit(n);
  const used={},need={},make={},missing={},direct={},unknown=[],manual={},estimate=[],details=[];
  let fee=0,purchase=0;
  // Process all parents before their common ingredients. Only then deduct the
  // stock once. In a cooking order the top-level servings must be made by hand.
  for(const name of order.reverse()) {
    const top=targets[name]||0,fromOthers=materials[name]||0,req=top+fromOthers;
    if(!req)continue;
    const have=Math.min(quantity(stock[name]),building?req:fromOthers);
    const left=req-have;
    if(building||fromOthers>0)need[name]=building?req:fromOthers;
    add(used,name,have);
    if(!left)continue;
    if(!own(db,name)||canBuy(name)) {
      missing[name]=left;
      const price=book.cost[name]?.[0];
      if(Number.isFinite(price))purchase+=price*left;
      else unknown.push(name);
      continue;
    }
    const rec=db[name];
    if(manualOnly(rec)){manual[name]=left;continue;}
    make[name]=left;
    if(building) {
      if(rec.fee==null)estimate.push(name);
      else fee+=rec.fee*left;
    }
    const topUnits=building?Math.max(top-have,0):top;
    const recipe=formula(name);
    details.push({name,quantity:left,recipe});
    for(const [m,n] of pairs(recipe)) {
      add(materials,m,n*left);
      add(direct,m,n*topUnits);
      (sources[m]??=[]).push([name,n*left]);
    }
  }
  return {missing,need,direct,used,make,manual,unknown,estimate,fee,purchase,sources,steps:details.reverse()};
}
export function dimensions(book,goal,description=false) {
  const r={beds:0,shops:0,barns:0,capacity:0,ornaments:0,terrain:0,grid:0,uncertain:[]};
  for(const [name,q] of pairs(goal)) {
    const item=book.build[name],n=quantity(q);
    if(!own(book.build,name)||!n)continue;
    const other=description?({异国民居:2,异国公寓:3,异国宅邸:6})[name]:null;
    r.beds+=n*(other??item.beds);
    if(item.group==='设施')r.capacity+=n;
    else if(item.group==='摆设')r.ornaments+=n;
    else if(item.group==='地形')r.terrain+=n;
    if(item.job==='畜牧')r.barns+=n;
    else if(item.job!=='—')r.shops+=n;
    if(item.group==='地形'){
      if(name==='大型田地'||name==='大型水田')r.uncertain.push(name);
      else r.grid+=n;
    } else if(/^\d+(\.\d+)?×\d+(\.\d+)?$/.test(item.size)) {
      const [w,h]=item.size.split('×').map(Number);
      r.grid+=n*Math.ceil(w)*Math.ceil(h);
    } else r.uncertain.push(name);
  }
  return r;
}
/** @returns {{cost:Counts,use:Counts,deficit:Counts,spare:Counts,unknown:string[],remain:number}} */
export function skillBill(book,chosen,dedicated,balance) {
  const cost={},use={},deficit={},spare={},unknown=[];
  const selected=new Set(chosen);
  for(const [key,tree,,name,,price] of book.sp) {
    if(!selected.has(key))continue;
    if(!own(cost,tree))cost[tree]=0;
    if(price==null)unknown.push(name);
    else cost[tree]+=price;
  }
  for(const [t,n] of pairs(cost)) {
    const take=t==='生活'?0:quantity(dedicated[t]);
    use[t]=Math.min(take,n);
    deficit[t]=n-use[t];
    spare[t]=take-use[t];
  }
  return {cost,use,deficit,spare,unknown,remain:quantity(balance)-sum(deficit)};
}
export const basicSkills=['sp-7-02','sp-7-10','sp-10-06'];
export const extraSkills=['sp-10-02','sp-10-04'];
export const miningSkill='sp-6-05';
export const feast={斩蛇酒:1,蛋包饭:1,汉堡肉:1,奶汁烤菜:1};
export const summer={杂货店:1,碧海旗:2,茶屋:1};
export const materials={杂货店:1,碧海旗:2,木材:32,石材:20};
