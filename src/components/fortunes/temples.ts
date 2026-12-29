import { templeBudget } from '../../lib/fortunes/world.mjs';
document.querySelectorAll<HTMLElement>('[data-temples]').forEach(box => {
  const rows = Array.from(box.querySelectorAll<HTMLElement>('[data-stop]'), el => ({
    el, select:el.querySelector('select')!, data:JSON.parse(el.dataset.orders!),
    id:el.dataset.stop!.replace(/-temple$/,''),
  }));
  const sum = box.querySelector<HTMLOutputElement>('#fw-prep-sum')!;
  function update() {
    const {gold,points,costs,count}=templeBudget(rows.map(r=>({...r.data,plan:r.select.value})));
    sum.textContent=count?count+' 笔，预计共 '+gold.toLocaleString('en-US')+' 金，救世值 +'+points+'。'+
      (costs.length ? '主殿需 '+costs.map(([k,v])=>k+' ×'+v).join('、')+'。' : '未选主殿复兴。'):'尚未选择，预计 0 金。';
    const u=new URL(location.href);
    const plans=rows.filter(r=>r.select.selectedIndex>0).map(r=>r.id+'-'+r.select.value).join('.');
    if (plans) u.searchParams.set('prep',plans);
    else u.searchParams.delete('prep');
    history.replaceState(history.state,'',u);
    document.dispatchEvent(new Event('fortunes-change'));
  }
  function restore() {
    const plans=new Set((new URLSearchParams(location.search).get('prep') || '').slice(0,160).split('.'));
    for(const r of rows) r.select.value=Array.from(r.select.options).find(o=>plans.has(r.id+'-'+o.value))?.value || 'none';
    update();
  }
  box.querySelector('[data-three]')!.addEventListener('click',()=>{
    for (const r of rows) r.select.value=r.el.dataset.recruit?'both':'none';
    update();
  });
  box.querySelector('[data-reset-prep]')!.addEventListener('click',()=>{
    for(const r of rows) r.select.value='none';
    update();
  });
  box.querySelectorAll<HTMLElement>('[data-prep-tool]').forEach(el=>{el.hidden=false;});
  box.addEventListener('change',update);
  window.addEventListener('pageshow',restore);
  restore();
});
