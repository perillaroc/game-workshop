// A connection is one ride, not a promise about fare or elapsed game turns.
export function railPath(nodes, route, start, end) {
  const eligible = new Map(nodes.filter(t => t.routes.includes(route)).map(t => [t.id,t]));
  if (!eligible.has(start) || !eligible.has(end)) return [];
  const queue = [[start]], seen = new Set([start]);
  for (const path of queue) {
    const place = eligible.get(path.at(-1));
    if (place.id === end) return path;
    for (const s of place.next) {
      if (seen.has(s) || !eligible.has(s)) continue;
      seen.add(s);
      queue.push([...path,s]);
    }
  }
  return [];
}
export function travel(segments) {
  if (!segments.length || segments.some(x => !Number.isInteger(x) || x<1 || x>999)) return null;
  return segments.reduce((sum,n) => sum + Math.ceil(n/3),0);
}
// Only selected outstanding restorations are included. Never double count a location.
export function supplies(selected) {
  const costs = new Map(), used = new Set();
  let points = 0, gold = 0;
  for (const row of selected) {
    if (used.has(row.id)) continue;
    used.add(row.id);
    for (const [name,amount] of row.cost) costs.set(name, (costs.get(name) ?? 0) + amount);
    gold += row.gold;
    points += row.points;
  }
  return { count:used.size, costs:[...costs.entries()], points, gold };
}
export function purchase(steps,owned,target,clears) {
  if (![owned,target,clears].every(Number.isInteger) || owned<0 || target<owned || target>steps.length || clears<0 || clears>4) return null;
  const remaining = steps.slice(owned,target);
  const required = Math.max(0,...remaining.map(t=>t.clears));
  return { cost:remaining.reduce((sum,t)=>sum+t.cost,0), required, locked:required>clears };
}
export function balance(items, cash, reserve) {
  if (![cash,reserve].every(n=>Number.isSafeInteger(n) && n>=0) || items.includes(null)) return null;
  const locked = items.filter(t=>t.locked);
  const available = cash-reserve;
  const total=items.reduce((sum,t)=>sum+t.cost,0);
  const payable = total - locked.reduce((sum,t)=>sum+t.cost,0);
  return {total,available,needed:Math.max(0,total-available),locked:locked.length,payable};
}

// The same restoration and task may be linked from the map, exam and recruitment pages.
// Keep the two settlement IDs separate. Final DLC requests and rescues are not included.
export function templePayment(request) {
  const gold = request.rewards.map(s=>s.match(/^([\d,]+) 金$/u)).find(Boolean);
  const points = request.rewards.map(s=>s.match(/^救世值 \+(\d+)$/u)).find(Boolean);
  if (!gold || !points) throw new Error(request.id+' 缺委托结算');
  return {id:request.id,cost:[],gold:Number(gold[1].replaceAll(',','')),points:Number(points[1])};
}

export function templeBudget(rows) {
  const entries = [];
  for (const {restore,request,plan} of rows) {
    if (plan==='restore' || plan==='both') entries.push(restore);
    if (request && (plan==='request' || plan==='both')) entries.push(request);
  }
  return supplies(entries);
}
