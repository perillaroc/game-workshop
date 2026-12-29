import { shoppingList } from '../../lib/fortunes/shop.mjs';

document.querySelectorAll<HTMLElement>('[data-stock]').forEach(box => {
  const goods = [...box.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
  const discount = box.querySelector<HTMLSelectElement>('#fw-stock-discount')!;
  const wallet = box.querySelector<HTMLInputElement>('#fw-stock-money')!;
  const reserve = box.querySelector<HTMLInputElement>('#fw-stock-keep')!;
  const result = box.querySelector<HTMLOutputElement>('#fw-stock-sum')!;
  const pretty = (n: number) => n.toLocaleString('en-US');
  const show = () => {
    const n = goods.filter(g => g.checked).length;
    const r = shoppingList(Number(box.dataset.price), n, Number(discount.value),
      wallet.value === '' && !wallet.validity.badInput ? null : wallet.valueAsNumber, reserve.valueAsNumber);
    if (!r) {
      result.textContent = '持有金可留空。金额请填零或正整数，并检查预留数。';
      return;
    }
    const items = n ? '还剩 '+n+' 件，每件 '+pretty(r.unit)+' 金。共 '+pretty(r.total)+' 金，节省 '+pretty(r.saved)+' 金。' :
      '货架已空，本次不用再付钱。核对外传结算后，回神殿前与安娜对话。';
    result.textContent = items + (r.balance === null ?
      (reserve.valueAsNumber > 0 ? '连同预留需 '+pretty(r.needed)+' 金。' : '') :
      r.balance < 0 ? '算上预留还差 '+pretty(-r.balance)+' 金。' : '扣除预留后还剩 '+pretty(r.balance)+' 金。');
  };
  for (const on of [true,false]) {
    box.querySelector(on?'[data-stock-all]':'[data-stock-none]')!.addEventListener('click', () => {
      goods.forEach(input => { input.checked = on; });
      show();
    });
  }
  box.addEventListener('input', show);
  window.addEventListener('pageshow',show);
  show();
  box.querySelectorAll<HTMLElement>('[data-shop-tool]').forEach(el=>{el.hidden=false;});
});
