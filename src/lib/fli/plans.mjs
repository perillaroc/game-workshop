export const layouts = ['P1', 'P2', 'P3', 'A', 'B', 'C'];
export function layout(db, code) {
  const row = db[322].find((r) => r[0] === code);
  const phase = db[325].find((r) => r[0] === code);
  const last = db[322].find((r) => r[0] === phase[3]);
  const keys = new Set(phase[7].split('、'));
  const furnishing = db[324]
    .filter((r) => r[1] === code)
    .map((r) => {
      const status =
        r[14] === '首户赠品'
          ? '赠品'
          : r[14].startsWith('梦货')
            ? '另选'
            : last && !keys.has(r[4])
              ? '沿用'
              : '本期';
      return { row: r, status, bench: r[3] === '台椅', rid: r[8] };
    });
  const orders = furnishing.filter((x) => x.status === '本期');
  const all = +phase[10],
    fixed = +phase[9],
    garden = +row[12],
    raw = all - fixed - garden;
  const paid = +row[28] - (last ? +last[28] : 0);
  const purchase = fixed + garden + paid;
  return { row, phase, last, keys, furnishing, orders, all, fixed, garden, raw, paid, purchase };
}
