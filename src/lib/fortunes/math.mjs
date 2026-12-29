/** Compute only unpaid steps. Absolute stats never get added together.
 * @param {{gold:number,material:(string | number)[] | null}[]} tiers
 * @param {number} start
 * @param {number} end
 */
export function total(tiers, start, end) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end >= tiers.length)
    throw new RangeError('强化范围无效');
  const rows = tiers.slice(start + 1, end + 1);
  return {
    gold: rows.reduce((a, t) => a + t.gold, 0),
    costs: rows.flatMap(t => t.material ? [t.material.join(' ×')] : []),
  };
}

/** Ordered, validated DAG. Removing an ancestor also invalidates dependent confirmations.
 * @param {{id: string, needs: string[]}[]} steps
 * @param {Set<string>} requested
 */
export function evaluateSteps(steps, requested) {
  const done = new Set();
  const allowed = new Set();
  for (const step of steps) {
    if (!step.needs.every(parent => done.has(parent))) continue;
    allowed.add(step.id);
    if (requested.has(step.id)) done.add(step.id);
  }
  return { allowed, done };
}
