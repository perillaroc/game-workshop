// Each line is one copy in the Salvation shop. Sold out does not imply recruitment.
/** @param {number|null} [wallet] */
export function shoppingList(price, stock, discount, wallet = null, reserve = 0) {
  const whole = n => Number.isSafeInteger(n) && n >= 0;
  if (!whole(price) || !price || !whole(stock) || stock>6 || ![0,10,20,30].includes(discount) ||
      (wallet !== null && !whole(wallet)) || !whole(reserve)) return null;
  const unit = price * (100-discount) / 100;
  const total = unit * stock;
  const saved = price * stock - total;
  const needed = total + reserve;
  if (![unit,total,saved,needed].every(whole)) return null;
  return {unit,total,saved,needed,balance:wallet === null ? null : wallet-needed};
}
