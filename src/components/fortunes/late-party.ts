import { lateParty } from '../../lib/fortunes/party.mjs';
document.querySelectorAll<HTMLElement>('[data-late]').forEach(box=>{
  type Choice = {id:string;seats:string[];name:string};
  type Example = {crew:string[];roles:string[];limit:number;map:string};
  const {examples,choices}:{examples:Example[];choices:Choice[]}=JSON.parse(box.dataset.late!);
  const labels = new Map(choices.map(c=>[c.id,c.name]));
  const checks = Array.from(box.querySelectorAll<HTMLInputElement>('input'));
  const result = box.querySelector<HTMLElement>('[data-late-result]')!;
  function update(){
    const picked=checks.filter(c=>c.checked).map(c=>c.value);
    result.replaceChildren(...examples.map((e,i)=>{
      const party = lateParty(e,choices,picked,i);
      const p=document.createElement('p');
      if(!party) p.textContent='岗位有冲突，请按原例核对。';
      else {
        const head=document.createElement('strong');
        head.textContent=e.map+'一战　已排 '+party.occupied.length+' 人，待补 '+party.open.length+' 人，共 '+party.limit+' 席。';
        p.append(head,document.createElement('br'));
        if(party.swaps.length)p.append('代入 '+party.swaps.map(s=>labels.get(s.id)).join('、')+'。');
        p.append('仍需 '+party.open.join('、')+'。');
      }
      return p;
    }));
  }
  for (const c of checks) c.hidden=false;
  for (const value of [true,false]) {
    box.querySelector(value?'[data-late-all]':'[data-late-zero]')!.addEventListener('click',()=>{
      for (const c of checks) c.checked=value;
      update();
    });
  }
  box.querySelector<HTMLElement>('[data-late-controls]')!.hidden=false;
  result.hidden=false;
  box.addEventListener('change',update);
  window.addEventListener('pageshow',update);
  update();
});
