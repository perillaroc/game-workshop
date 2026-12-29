import { reserveForMerges } from '../../lib/fortunes/transfer.mjs';
import { balance, purchase, railPath, supplies, travel } from '../../lib/fortunes/world.mjs';

type Node = {id:string, name:string, routes:string[], next:string[]};
const rail = document.querySelector<HTMLElement>('[data-stations]');
if (rail) {
  rail.hidden = false;
  const stops:Node[] = JSON.parse(rail.dataset.stations!);
  const [route,from,to] = rail.querySelectorAll<HTMLSelectElement>('select');
  const result = rail.querySelector<HTMLOutputElement>('#fw-transfer')!;
  const map = new Map(stops.map(s=>[s.id,s]));
  function draw() {
    const allowed = (k:string)=>map.get(k)?.routes.includes(route.value);
    for (const s of [from,to]) for (const o of s.options) o.disabled=!allowed(o.value);
    const path = railPath(stops,route.value,from.value,to.value);
    result.textContent = !allowed(from.value) || !allowed(to.value) ? '起点或终点在本路线未列，换一个站再查。' :
      !path.length ? '两站之间没有查到连续车路。另算在两侧车网之间的步行。' :
      path.length===1 ? '已经在目的站。' : path.map((k:string)=>map.get(k)!.name).join(' → ')+'　·　乘车 '+(path.length-1)+' 段';
    document.querySelectorAll<SVGElement>('[data-stop]').forEach(el=>{
      const k = el.dataset.stop!;
      el.classList.toggle('fw-unavailable',!allowed(k));
      el.classList.toggle('fw-current',path.includes(k));
    });
    document.querySelectorAll<SVGElement>('[data-road]').forEach(el=>{
      const [a,b]=el.dataset.road!.split(' ');
      el.classList.toggle('fw-unavailable',!allowed(a)||!allowed(b));
      el.classList.toggle('fw-current',path.includes(a)&&path.includes(b)&&Math.abs(path.indexOf(a)-path.indexOf(b))===1);
    });
  }
  rail.addEventListener('change',draw);
  draw();
  const legs = rail.querySelector<HTMLInputElement>('#fw-legs')!;
  const walk = rail.querySelector<HTMLOutputElement>('#fw-walk')!;
  legs.addEventListener('input',()=>{
    const value=legs.value.trim().normalize('NFKC');
    const cost=travel(value.split(/[\s,、，]+/u).map(n=>/^\d{1,3}$/.test(n)?Number(n):0));
    walk.textContent=!value?'不含出城、搭车和目的地操作。':cost===null ? '每段填 1 至 999 的整数格数。' :
      '普通步行至少 '+cost+' 回合。按每日四回合折算为 '+Math.floor(cost/4)+' 天 '+(cost%4)+' 回合，不含出城、搭车和目的地操作。';
  });
}

const ledger = document.querySelector<HTMLElement>('[data-budget]');
if (ledger) {
  const kind = ledger.dataset.budget;
  const box = document.getElementById('fw-estimate')!;
  const picks = Array.from(document.querySelectorAll<HTMLInputElement>('[data-check-restore],[data-check-grace]'));
  const plans = Array.from(document.querySelectorAll<HTMLElement>('[data-boon]')).map(el=>{
    const [owned,target] = el.querySelectorAll('select');
    return {el, owned,target,steps:JSON.parse(el.dataset.boon!),diff:el.parentElement!.querySelector<HTMLElement>('[data-boon-diff]')!};
  });
  const money = Array.from(ledger.querySelectorAll<HTMLInputElement>('input[type="number"]'));
  const cleared = ledger.querySelector<HTMLSelectElement>('#fw-changed');
  const output=(lines:string[])=>{
    box.replaceChildren(...lines.filter(Boolean).map((text,i)=>{
      const node=document.createElement(i===0?'strong':'span');
      node.textContent=text;
      return node;
    }));
  };
  function update() {
    const selected=picks.filter(el=>el.checked);
    if(kind==='graces') {
      for (const el of picks.slice(1)) el.disabled=selected.length>=4&&!el.checked;
      const total=(mode:string)=>selected.reduce((n,el)=>n+Number(el.dataset[mode]),0);
      output(['已选 '+selected.length+' / 4　·　普通 '+total('normal')+'　困难 '+total('hard'),
        selected.map(el=>el.dataset.label).join('、'),selected.length>=4?'已满，取消一项后可替换。':'']);
    }
    if(kind==='rebuild') {
      const bag=supplies(selected.map(el=>JSON.parse(el.dataset.data!)));
      output(bag.count?[bag.count+' 处复兴　·　'+bag.costs.length+' 种素材',bag.costs.map(row=>row.join(' ×')).join('、'),
        '全部完工后预计　救世值 +'+bag.points+'　·　'+bag.gold.toLocaleString('zh-CN')+' 金']:['在下表勾选要修复的地方。']);
    }
    if(kind==='boons' && cleared) {
      const chosen:string[]=[];
      const bill = plans.map(({el,owned,target,steps,diff})=>{
        const a=Number(owned.value);
        if(Number(target.value)<a) target.value=String(a);
        for (const option of target.options) option.disabled=Number(option.value)<a;
        const part=purchase(steps,a,Number(target.value),Number(cleared.value));
        diff.textContent=part?.cost?'需 '+part.cost+' 碎片'+(part.locked?'　·　尚需达到 '+part.required+' 人':''):'';
        if(part?.cost) chosen.push(el.dataset.label!+(part.locked?'（受限）':''));
        return part;
      });
      const [cash,keep,manual]=money.map(x=>x.validity.valid?x.valueAsNumber:NaN);
      const fees=reserveForMerges(manual,keep);
      const totals=fees && balance(bill,cash,fees.reserved);
      output(totals?['计划支出 '+totals.total+'　·　扣除预留后 '+totals.available,
        fees?.cost?'手动融合 '+fees.cost+'，其余预留 '+keep+'，合计预留 '+fees.reserved+'。':'',
        totals.locked?'有 '+totals.locked+' 项目标需要更多通关人数。其余目标合计 '+totals.payable+'。':'',
        totals.needed?'含预留还差 '+totals.needed+' 碎片。':'按全部目标扣除后余 '+(totals.available-totals.total)+'。',chosen.join('、')]:
        ['请输入 0 至 999999 的碎片数和 0 至 999 的整数次数。']);
    }
    for(const el of picks) el.closest('[data-entry]')?.toggleAttribute('data-chosen',el.checked);
    for(const plan of plans) plan.el.closest('[data-entry]')?.toggleAttribute('data-chosen',!!plan.diff.textContent);
  }
  ledger.hidden=false;
  for(const pick of picks) { pick.hidden=false; pick.addEventListener('change',update); }
  for(const link of document.querySelectorAll<HTMLElement>('[data-ledger-link]')) link.hidden=false;
  for(const {el} of plans) { el.hidden=false; el.addEventListener('change',update); }
  ledger.addEventListener('input',update);
  ledger.querySelector('[data-clear-ledger]')!.addEventListener('click',()=>{
    for(const pick of picks) pick.checked=pick.defaultChecked;
    for(const {owned,target} of plans) owned.value=target.value='0';
    for(const m of money) m.value='0';
    if (cleared) cleared.value='0';
    update();
  });
  update();
}
