const add = (map, key, n) => map.set(key, (map.get(key) || 0) + n);
function push(map, key, what) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(what);
}

export function workshop(db) {
  const recipe = new Map(db[50].map((r) => [r[0], r]));
  const sources = new Map(),
    mats = new Map(),
    prices = new Map();
  for (const r of db[50]) if (r[10] === '可排用料') push(sources, r[2], r[0]);
  for (const r of db[56]) if (recipe.get(r[4])?.[10] === '可排用料') push(mats, r[4], [r[0], +r[1]]);
  for (const r of db[44])
    if (+r[5] > 0 && Number.isFinite(+r[5])) {
      push(prices, r[3], {
        code: r[1],
        store: r[2],
        price: +r[5],
        currency: r[6],
        group: r[9],
        id: r[0],
        stock: r[7],
        gate: r[8],
      });
    }
  for (const offers of prices.values())
    offers.sort(
      (a, b) =>
        (b.currency === '金币') - (a.currency === '金币') || (a.currency === b.currency ? a.price - b.price : 0)
    );
  return { recipe, sources, mats, prices };
}

export function packRows(r) {
  return r[6].split('、').flatMap((token) => {
    const [id, n] = token.split('×');
    return Array(+n).fill(id);
  });
}

// Keep finished products tied to the requested recipe. For each intermediate,
// visit every parent before consuming its shared stock or rounding batch counts.
export function bill(
  book,
  orders,
  { inventory = new Map(), choices = new Map(), supply = new Map(), yields = new Map() } = {}
) {
  const { recipe, sources, mats, prices } = book;
  const need = new Map(),
    made = new Map(),
    visiting = new Set(),
    sorted = [],
    loops = new Set();
  const result = [],
    cash = new Map(),
    raw = [],
    purchases = [],
    make = [],
    used = new Map();
  function consume(key, name, n, rid, root) {
    if (!n) return;
    const stock = inventory.get(key) || 0;
    const taken = Math.min(n, Math.max(0, stock - (used.get(key) || 0)));
    add(used, key, taken);
    const net = n - taken,
      each = rid ? yields.get(key) || 1 : 1,
      batches = Math.ceil(net / each);
    const row = { key, name, need: n, stock, taken, net, each, rid, batches, extra: batches * each - net, root };
    if (rid) {
      if (batches) make.unshift(row);
      for (const [part, count] of mats.get(rid)) if (batches) add(need, part, batches * count);
    } else {
      const opts = prices.get(name) || [];
      const chosen = supply.has(key) ? opts.find((opt) => opt.id === supply.get(key)) : opts[0];
      const pay = chosen ? net * chosen.price : 0;
      Object.assign(row, { opts, chosen, pay });
      if (net) {
        purchases.push(row);
        if (chosen) add(cash, chosen.currency, pay);
        else raw.push(row);
      }
    }
    result.push(row);
  }
  for (const [id, n] of orders) {
    if (!mats.has(id)) throw new Error('该配方只供查阅');
    const name = recipe.get(id)[2];
    const key = sources.get(name).length > 1 ? id : name;
    consume(key, name, n, choices.get(key) === '' ? '' : id, id);
  }
  function visit(name) {
    if (visiting.has(name)) {
      loops.add(name);
      made.set(name, '');
      return;
    }
    if (made.has(name)) return;
    visiting.add(name);
    const options = sources.get(name) || [];
    const chosen = choices.has(name) ? choices.get(name) : options[0];
    const id = options.includes(chosen) ? chosen : '';
    made.set(name, id);
    if (id) for (const [part] of mats.get(id)) visit(part);
    visiting.delete(name);
    sorted.push(name);
  }
  for (const name of need.keys()) visit(name);
  for (const name of sorted.reverse()) consume(name, name, need.get(name), made.get(name));
  return { result, cash, raw, purchases, make, loops };
}
