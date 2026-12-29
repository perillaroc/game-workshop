// With any positive durability a permitted art may use the last point. Zero blocks the next art.
// Normal attacks, magic, conditional free uses and terrain losses are deliberately separate.
const valid=(n,min)=>Number.isSafeInteger(n)&&n>=min&&n<=999;

export function combatWear(remaining,cost) {
  if(!valid(remaining,0)||!valid(cost,1)) return null;
  const uses=Math.ceil(remaining/cost);
  const safe=Math.max(0,uses-1);
  return {uses,safe,left:remaining-cost*safe};
}

export function spendInOrder(remaining,steps) {
  if(!valid(remaining,0)||!Array.isArray(steps)||!steps.length||steps.length>12||!steps.every(n=>valid(n,1)))return null;
  const trail=[remaining];
  for(const step of steps) {
    if(!remaining)break;
    remaining=Math.max(remaining-step,0);
    trail.push(remaining);
  }
  return {done:trail.length-1,missed:steps.length+1-trail.length,trail,remaining};
}
export function parseActions(value) {
  const text=value.normalize('NFKC').trim();
  return /^\d{1,3}(?:[\s,、→]+\d{1,3}){0,11}$/.test(text)?text.split(/[\s,、→]+/).map(Number):null;
}
