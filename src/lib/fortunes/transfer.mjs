// For an ordinary ally with two records. Enter stats without temporary equipment effects.
/** @param {number|null} [cap] */
export function mergeStat(here, bonusHere, incoming, bonusIncoming, cap = null) {
  if (![here,bonusHere,incoming,bonusIncoming].every(Number.isSafeInteger) ||
    here < 0 || incoming < 0 || here < bonusHere || incoming < bonusIncoming ||
    cap !== null && (!Number.isSafeInteger(cap) || cap < here)) return null;
  const currentBase = here - bonusHere;
  const incomingBase = incoming - bonusIncoming;
  const gross = Math.max(currentBase,incomingBase) + bonusHere;
  const shown = cap === null ? gross : Math.min(gross,cap);
  if (![currentBase,incomingBase,gross,shown].every(Number.isSafeInteger)) return null;
  return {currentBase,incomingBase,gross,shown,gain:shown-here};
}
// This counts explicit paid operations only. Recall, automatic hero processing and
// same-route record updates don't represent paid altar actions.
export const fee = 300;
export function reserveForMerges(manual, other) {
  if (![manual,other].every(n=>Number.isSafeInteger(n) && n>=0)) return null;
  const cost = manual * fee;
  return Number.isSafeInteger(cost+other) ? {cost,reserved:cost+other} : null;
}
