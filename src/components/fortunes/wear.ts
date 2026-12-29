import { combatWear, parseActions, spendInOrder } from '../../lib/fortunes/wear.mjs';
document.querySelectorAll<HTMLElement>('[data-wear]').forEach(box=>{
  const current=box.querySelector<HTMLInputElement>('#fw-dur')!;
  const spend=box.querySelector<HTMLInputElement>('#fw-spend')!;
  const order=box.querySelector<HTMLInputElement>('#fw-sequence')!;
  const result=box.querySelector<HTMLOutputElement>('#fw-capacity')!;
  const total=box.querySelector<HTMLOutputElement>('#fw-seq-bill')!;
  const update=()=>{
    const n=current.valueAsNumber;
    const estimate=combatWear(n,spend.valueAsNumber);
    result.textContent=!estimate?'现有耐久填 0 至 999，每次消耗填 1 至 999 的整数。':n===0?
      '耐久已耗尽。先换武器，准备强化时要先修理。':
      '最多 '+estimate.uses+' 次，最后一次会耗尽。保留强化条件可用 '+estimate.safe+' 次，剩 '+estimate.left+' 点。';
    const row=spendInOrder(n,parseActions(order.value));
    total.textContent=!order.value.trim()?'':
      !row?'请检查现有耐久和每次消耗。消耗用 1 至 999 的整数。':
      '耐久 '+row.trail.join(' → ')+'。已完成 '+row.done+' 次。'+
      (row.missed?'余下 '+row.missed+' 次无法发动。':'')+(row.remaining?'还剩 '+row.remaining+' 点。':'强化前先修理。');
  };
  for(const button of box.querySelectorAll<HTMLButtonElement>('[data-sequence]')) button.addEventListener('click',()=>{
    current.value='5';
    order.value=button.dataset.sequence!;
    update();
  });
  box.addEventListener('input',update);
  window.addEventListener('pageshow',update);
  box.querySelector<HTMLElement>('[data-wear-tool]')!.hidden=false;
  update();
});
