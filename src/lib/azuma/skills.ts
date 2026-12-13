import { guide } from './paths';
import { button, dataset, group, link, node, numeric, select } from './ui';
import { basicSkills, extraSkills, miningSkill, skillBill, sum } from './budget-rules.mjs';

type Cell=[string,string,string,string,string,number|null];
type Bill={cost:Record<string,number>;use:Record<string,number>;spare:Record<string,number>;deficit:Record<string,number>;unknown:string[];remain:number};

export async function mountSkills(panel:HTMLElement) {
  const book=await dataset<{sp:Cell[];owners:Record<string,string>;paths:Record<string,string>}>('skills');
  const cells=new Map(book.sp.map(r=>[r[0],r]));
  const trees=Array.from(new Set(book.sp.map(r=>r[1])));
  const q=new URLSearchParams(location.search).get('skill') || '';
  const target=cells.get(q);
  const chosen=new Set(target?[q]:basicSkills);
  const tree=select('当前技能树','skill-tree',trees,target?.[1] || '弓');
  const general=numeric('通用点',target?0:80,999999);
  const own=numeric('本树专用点',0,999999);
  const dedicated:Record<string,number>=target?{}:{单手剑:45,弓:10};
  const form=node('div','az-controls');
  form.append(general.container,tree.container,own.container);
  const search=node('input');
  search.type='search';search.placeholder='在本树按格号、名称、效果查找';search.setAttribute('aria-label','查技能格');
  const indicator=node('div','az-next');
  indicator.setAttribute('role','status');
  const byTree=node('div','az-gaps');
  const result=node('div','az-row');
  const out=node('div','az-skill-list');
  const count=node('strong','az-sub');
  function drawBill(){
    const b=skillBill(book,[...chosen],dedicated,general.current()) as Bill;
    const sign=b.remain>=0?'通用点剩余 ':'通用点还差 ';
    indicator.replaceChildren(node('strong','az-count',chosen.size?sign+Math.abs(b.remain):'还没有选择技能格'),
      node('p','',`已选 ${chosen.size} 格　·　共需 ${sum(b.cost)}　·　专用抵扣 ${sum(b.use)}　·　使用通用 ${sum(b.deficit)}`));
    if(b.unknown.length)indicator.append(node('p','az-value','未计入价格待查的技能　'+b.unknown.join('、')));
    byTree.replaceChildren();result.replaceChildren();
    for(const [t,cost] of Object.entries(b.cost)){
      const go=button(t+'　'+cost,()=>{tree.el.value=t;changeTree();own.el.focus();});
      const text=t==='生活'?'生活树只扣通用点':`专用抵 ${b.use[t]}，余 ${b.spare[t]}`;
      byTree.append(group(go,node('span','az-sub',text+' · 通用 '+b.deficit[t])));
    }
    for (const id of chosen) {
      const [,name,index,title]=cells.get(id)!;
      const remove=button(name+' '+index+' · '+title+' ×',()=>{chosen.delete(id);update();});
      remove.setAttribute('aria-label','移除 '+name+' '+index+' '+title);
      result.append(remove);
    }
  }
  const presets=group();
  function optional(label:string,keys:string[]) {
    const input=node('input');input.type='checkbox';
    const el=node('label','az-check');el.append(input,label);
    input.addEventListener('change',()=>{
      for(const key of keys)if(input.checked)chosen.add(key);else chosen.delete(key);
      update();
    });
    return {input,el,keys};
  }
  const extras=[optional('计入两格弓前置 · 30',extraSkills), optional('再学采掘高手 · 50',[miningSkill])];
  const clear=(example:boolean)=>{
    chosen.clear();
    for(const name of trees)dedicated[name]=0;
    general.el.value=example?'80':'0';
    if(example) {
      basicSkills.forEach(id=>chosen.add(id));
      Object.assign(dedicated,{单手剑:45,弓:10});
    }
    tree.el.value='弓';
    changeTree();
  };
  presets.append(button('剑转弓示例',()=>clear(true)),button('清空',()=>clear(false),'az-plain'));
  const flags=group(...extras.map(r=>r.el));
  function update(){
    for(const f of extras){
      f.input.checked=f.keys.every(k=>chosen.has(k));
      f.input.indeterminate=!f.input.checked && f.keys.some(k=>chosen.has(k));
    }
    for(const el of out.querySelectorAll<HTMLInputElement>('input'))el.checked=chosen.has(el.value);
    drawBill();
  }
  function drawList(){
    const word=search.value.normalize('NFKC').trim().toLowerCase();
    const rows=book.sp.filter(r=>r[1]===tree.el.value && r.join(' ').toLowerCase().includes(word));
    out.replaceChildren();
    for(const [id,name,index,title,effect,price] of rows){
      const input=node('input');input.type='checkbox';input.value=id;input.checked=chosen.has(id);
      const label=node('label','az-check');
      label.append(input,name+' '+index+'　'+title+' · '+(price??'待查'));
      const origin=link(guide+book.paths[book.owners[id]!]+'#'+id,'出处 ↗','az-more');
      const row=node('div','az-gap');
      row.append(group(label,origin),node('p','az-sub',effect));out.append(row);
      input.addEventListener('change',()=>{if(input.checked)chosen.add(id);else chosen.delete(id);update();});
    }
    count.textContent='本树匹配 '+rows.length+' 格';
  }
  function changeTree(){
    own.el.disabled=tree.el.value==='生活';
    own.el.value=String(dedicated[tree.el.value]||0);
    search.value='';drawList();update();
  }
  search.addEventListener('input',drawList);
  tree.el.addEventListener('change',changeTree);
  general.el.addEventListener('input',drawBill);
  own.el.addEventListener('input',()=>{dedicated[tree.el.value]=own.current();drawBill();});
  panel.append(presets,form,flags,indicator,byTree,result,node('p','az-sub',
    '先用各树专用点，再扣通用点。请对照游戏已亮的区域，手动选入未学前置。同名不同格分别计费。'),
    search,count,out,group(link(guide+'hero/skills/','点数算例'),link(guide+'reference/skills/costs/','逐格价表')));
  changeTree();
}
