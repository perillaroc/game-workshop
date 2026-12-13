import { button, dataset, editUrl, group, link, node, select, toUrl } from './ui';
import { guide } from './paths';
import { bindChecks, isMarked } from './check-state';
import { atlasEntries, matchPoints, pointTypes } from './atlas-rules.mjs';

type Point={code:string;id:string;type:string;area:string;place:string;where:string;action:string;gifts:string;
  fig:string;xy:number[];abilities:string[];chapter:string};
type Atlas={paths:Record<string,string>;rewards:Record<string,[string,string]>;abilities:Record<string,string[]>};
const unique=(rows:string[])=>Array.from(new Set(rows));
const textOf=(name:string)=>name==='.'?'本章点位':name;

export async function mountAtlas(panel:HTMLElement,chapter:string) {
  const data=await dataset<Atlas>('map');
  const rows:Point[]=atlasEntries(data);
  const byID=new Map(rows.map(r=>[r.id,r]));
  const charts=new Map<string,Point[]>();
  for(const r of rows) if(r.fig) {
    if(!charts.has(r.fig))charts.set(r.fig,[]);
    charts.get(r.fig)!.push(r);
  }
  bindChecks();
  const q=new URLSearchParams(location.search);
  const thisPage=rows.filter(p=>p.chapter===chapter);
  const initial=byID.get(location.hash.slice(1)) || byID.get(q.get('pt') || '');
  const regions=unique(thisPage.map(p=>p.area));
  const home=regions.length===1?regions[0]!:regions.length?'.':'';
  const defaults=(name:string,fallback='')=>q.get(name)??fallback;
  const region=select('区域','area',[['','全书所有区域'],...(thisPage.length?[['.',textOf('.')] as [string,string]]:[]),
    ...unique(rows.map(r=>r.area))],defaults('area',initial?.area||home));
  const kind=select('类型','type',[['','全部类型'],...pointTypes as [string,string][]],defaults('type'));
  const ability=select('按能力回访','ability',[['','全部'],...Object.keys(data.abilities),['+','多种能力']],defaults('ability'));
  const status=select('完成情况与位置','status',[['','全部'],['missing','只看未完成'],['checked','已完成'],['drawn','图上标签'],['text','文字地标']],defaults('status'));
  const inputs=[region,kind,ability,status];
  const form=node('div','az-controls');
  const search=node('input');
  search.type='search';search.placeholder='岳蛙05、风车、鲑鱼饭团';search.maxLength=70;
  search.setAttribute('aria-label','查编号、地标、条件或所得');
  search.value=defaults('find').slice(0,70);
  const summary=node('strong','az-count');
  summary.setAttribute('role','status');
  const list=node('div','az-places');
  list.setAttribute('aria-label','点位清单');
  const focus=node('div','az-place');
  const layout=node('div','az-atlas');
  const info=node('div','az-directions');
  const frame=node('div','az-chart');
  const sheet=node('div','az-sheet');
  const image=node('img');
  image.draggable=false;
  const minus=button('−',()=>resize(scale/1.5)),plus=button('＋',()=>resize(scale*1.5));
  minus.setAttribute('aria-label','缩小点位图');
  plus.setAttribute('aria-label','放大点位图');
  const fit=button('适应',()=>resize(1));
  const caption=node('span','az-sub','选标签看走法，按连线末端找位置。');
  const zoom=group(minus,fit,plus,caption);
  frame.tabIndex=0;
  frame.setAttribute('aria-label','点位图，可放大与滚动');
  frame.append(sheet);
  focus.append(info,zoom,frame);
  layout.append(focus,list);
  let shown:Point[]=[], current=initial, chart='',scale=1,interacted=false;
  const clear=button('重置',()=>reset(home),'az-plain');
  function reset(area:string) {
    for(const f of inputs)f.el.value='';
    region.el.value=area;search.value='';
    filter();
  }
  const formValues=()=>Object.fromEntries(inputs.map(f=>[f.el.name,f.el.value]));
  function saveFilter(){
    if(!interacted)return;
    const params=formValues();
    editUrl({...params,area:params.area || (home?'*':''),pt:current?.id || '',find:search.value.trim()});
  }
  function center() {
    if(!current?.fig || !frame.clientWidth)return;
    frame.scrollLeft=sheet.clientWidth*current.xy[0]!/100-frame.clientWidth/2;
    frame.scrollTop=sheet.clientHeight*current.xy[1]!/100-frame.clientHeight/2;
  }
  function resize(next:number) {
    scale=Math.max(1,Math.min(5,next));
    sheet.style.width=scale*100+'%';
    minus.disabled=scale===1;plus.disabled=scale===5;
    fit.textContent=Math.round(100*scale)+'% · 适应';
    requestAnimationFrame(center);
  }
  image.addEventListener('load',center);
  new ResizeObserver(center).observe(frame);
  function draw(p:Point) {
    frame.hidden=zoom.hidden=!p.fig;
    if(!p.fig){chart='';sheet.replaceChildren();return;}
    if(chart!==p.fig){
      chart=p.fig;
      sheet.dataset.chart=chart;
      const group=charts.get(chart)!;
      image.alt=p.area+'相对位置图。位置按资料推定，非实测比例。';
      image.src='/guides/azuma/figures/'+chart+'.svg';
      sheet.replaceChildren(image);
      for(const row of group) {
        const pin=button('',()=>choose(row,true),'az-pin');
        pin.dataset.pin=row.id;
        pin.setAttribute('aria-label','图上选择 '+row.code);
        pin.title=row.code+' · '+row.gifts;
        pin.style.left=row.xy[0]+'%';pin.style.top=row.xy[1]+'%';
        sheet.append(pin);
      }
      resize(1);
    }
    for(const pin of sheet.querySelectorAll<HTMLButtonElement>('.az-pin')){
      const id=pin.dataset.pin!;
      pin.classList.toggle('az-taken',isMarked(id));
      pin.setAttribute('aria-pressed',String(id===p.id));
      pin.disabled=!shown.some(r=>r.id===id);
    }
    center();
  }
  function detail(p:Point) {
    const checked=node('input');
    checked.type='checkbox';checked.dataset.check=p.id;checked.checked=isMarked(p.id);
    checked.setAttribute('aria-label','已完成 '+p.code);
    const label=node('label','az-check');
    label.append(checked,'已完成');
    const title=group(node('strong','az-count',p.code+' · '+p.area),label);
    const where=node('p');
    where.append(node('b','',p.place+'　'),p.where);
    const action=node('p','az-sub');
    action.append(node('b','az-value',p.fig?'走法　':'文字地标　'),p.action);
    const gifts=group();
    gifts.append(node('span','az-sub','所得'));
    for(const reward of p.gifts.split('、')) {
      const pair=data.rewards[reward];
      gifts.append(pair ? link(guide+data.paths[pair[0]]+'#'+pair[1],reward+' ↗','az-more') : node('span','',reward));
    }
    gifts.append(link(guide+data.paths[p.chapter]+'#'+p.id,'看原表 ↓','az-more'));
    info.replaceChildren(title,where,action,gifts);
    draw(p);
  }
  function choose(p:Point,bringIntoList=false) {
    current=p;detail(p);saveFilter();
    for(const el of list.querySelectorAll<HTMLButtonElement>('button')){
      const active=el.dataset.place===p.id;
      el.setAttribute('aria-pressed',String(active));
      if(active && bringIntoList)list.scrollTop=el.offsetTop-list.clientHeight/2+el.clientHeight/2;
    }
  }
  function filter() {
    shown=matchPoints(rows,{...formValues(),word:search.value},isMarked,chapter);
    const active=shown.find(r=>r===current) || shown[0];
    const mapped=shown.filter(p=>p.fig).length;
    summary.textContent=`${shown.length} 项 · 图上 ${mapped} · 地标 ${shown.length-mapped} · 已勾 ${shown.filter(r=>isMarked(r.id)).length}`;
    layout.hidden=!active;
    current=active;
    list.replaceChildren();
    if(!active) {summary.textContent='没有相符的点位，可以放宽条件或改查全书。';saveFilter();return;}
    const fragment=document.createDocumentFragment();
    for(const p of shown) {
      const el=button('',()=>{
        choose(p);
        const bounds=info.getBoundingClientRect();
        if(bounds.top<105 || bounds.bottom>innerHeight)info.scrollIntoView({block:'center'});
      },'az-place-link');
      el.dataset.place=p.id;
      el.append(node('b','',(isMarked(p.id)?'✓ ':'')+p.code),
        node('span','',p.area+(p.fig?'':' · 地标')),node('small','',p.gifts||p.place));
      fragment.append(el);
    }
    list.append(fragment);
    choose(active,true);
  }
  function locate(id:string) {
    const p=byID.get(id);
    if(!p)return;
    current=p;
    if(!shown.includes(p))reset(p.area);
    else choose(p,true);
  }
  form.append(...inputs.map(f=>f.container));
  for(const f of inputs)f.el.addEventListener('change',filter);
  search.addEventListener('input',filter);
  panel.append(form,search,group(summary,clear,button('查全书',()=>reset(''),'az-plain')),layout,
    node('p','az-sub','图上按原稿标签定位，方向与高度是资料推定值。回访按附录中的线索筛选，也包含方便通行的能力。勾选按编号计，同一组只记一次。'),
    group(link(guide+'maps/checklist/','分区补漏'),link(guide+'reference/quests/revisit/','按障碍查回访')));
  // Jump from any manuscript row to its matching record. Keep fragment navigation
  // in the manuscript independent from the filter in the reader.
  for(const el of document.querySelectorAll<HTMLElement>('.az-article a[id^="pt-"]')){
    const p=byID.get(el.id);
    if(!p) continue;
    const a=link(toUrl(location.pathname,{pt:p.id,area:p.area})+'#az-tool',p.fig?'图上查看':'查地标','az-see');
    a.addEventListener('click',e=>{
      if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
      e.preventDefault();locate(p.id);location.hash='az-tool';panel.closest('section')?.scrollIntoView();
    });
    el.parentElement?.append(a);
  }
  for(const fig of document.querySelectorAll<HTMLElement>('figure[data-fig]')) {
    const first=charts.get(fig.dataset.fig!)?.[0];
    if(!first)continue;
    const a=link('#az-tool','在图上选点','az-see');
    a.addEventListener('click',()=>locate(first.id));
    fig.querySelector('figcaption')?.append(a);
  }
  addEventListener('hashchange',()=>locate(location.hash.slice(1)));
  addEventListener('az:checks',()=>{
    const focused=info.contains(document.activeElement);
    filter();
    if(focused) (layout.hidden ? clear : info.querySelector('input'))?.focus({preventScroll:true});
  });
  filter();
  interacted=true;
  requestAnimationFrame(()=>{
    const active=list.querySelector<HTMLElement>('button[aria-pressed=true]');
    if(active)list.scrollTop=active.offsetTop-list.clientHeight/2+active.clientHeight/2;
  });
}
