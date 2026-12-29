import { mergeStat } from '../../lib/fortunes/transfer.mjs';

const compare = document.querySelector<HTMLElement>('[data-transfer]');
if (compare) {
  const menus = [...compare.querySelectorAll<HTMLSelectElement>('[data-field]')];
  const field = compare.querySelector<HTMLSelectElement>('[data-what]')!;
  const result = compare.querySelector<HTMLElement>('.fw-sidebyside')!;
  function draw() {
    result.replaceChildren(...menus.map(menu => {
      const card = document.querySelector<HTMLDetailsElement>('#carry-'+menu.value)!;
      const section=document.createElement('div');
      const name=document.createElement('strong');
      const info=document.createElement('p');
      name.textContent=card.querySelector('summary')!.textContent;
      info.textContent=card.querySelectorAll('dd')[Number(field.value)].textContent;
      section.append(name,info);
      return section;
    }));
  }
  compare.hidden=false;
  document.querySelector('[data-carry-link]')?.removeAttribute('hidden');
  compare.addEventListener('change',draw);
  draw();
}
const stat = document.querySelector<HTMLElement>('[data-stat]');
if (stat) {
  const values = Array.from(stat.querySelectorAll('input'));
  const estimate = stat.querySelector('output')!;
  function show() {
    const [a,b,c,d,limit] = values.map(v=>v.valueAsNumber);
    const cap = values[4].value === '' ? null : limit;
    if (values.some(v=>!v.validity.valid)) {
      estimate.textContent='填写两份面板与修正，用整数。上限可以留空。';
      return;
    }
    const data = mergeStat(a,b,c,d,cap);
    estimate.textContent = data ?
      '扣除修正后 '+data.currentBase+' 与 '+data.incomingBase+'　·　' +
      (cap===null?'未计上限，':'')+'现职预计 '+data.shown+'（提高 '+data.gain+'）'+
      (data.gross>data.shown?'　受上限限制。':'') :
      '请核对修正值和现职上限。基础值不能为负，上限不能低于原面板。';
  }
  stat.hidden=false;
  stat.addEventListener('input',show);
  stat.querySelector('[data-example]')!.addEventListener('click',()=>{
    values.forEach((el,i)=>el.value=['39','3','41','6',''][i]); show();
  });
  stat.querySelector('[data-wipe]')!.addEventListener('click',()=>{
    values.forEach(el=>el.value=''); show(); values[0].focus();
  });
  show();
}
