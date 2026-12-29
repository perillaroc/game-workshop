// Dates here are game calendar dates. No timezone, device date or real year is involved.
// All confirmed windows are within either 1449 or 1454. The two years never share a route.
const monthDays = [31,28,31,30,31,30,31,31,30,31,30,31];

export function day(value) {
  const match = String(value ?? '').trim().match(/^(\d{1,2})\s*(?:\/|／|月|[.-])\s*(\d{1,2})日?$/u);
  if (!match) return null;
  const m = Number(match[1]), d = Number(match[2]);
  if (!m || m > 12 || !d || d > monthDays[m - 1]) return null;
  return monthDays.slice(0, m - 1).reduce((a,b) => a+b, d);
}
export function compareDate(on, end) {
  const now = day(on), limit = day(end);
  if (now === null || limit === null) return 'unknown';
  return now === limit ? 'today' : now > limit ? 'after' : 'before';
}
export function overlap(range, windows) {
  const [a,b=a] = range.split('～').map(day);
  return a !== null && b !== null && windows.some(([start,end]) => day(start) !== null && day(end) !== null && day(start) <= b && day(end) >= a);
}
// The pickup and submission clocks are independent. A break between two windows
// does not indicate expiry. With an unknown start this cannot confirm availability.
/**
 * @param {string} on
 * @param {(string|null)[][]} windows
 * @param {string|null} [finish]
 * @param {string|null} [reminder]
 */
export function agenda(on, windows, finish = null, reminder = null) {
  const now = day(on);
  const slot = windows.find(([,end]) => day(end) !== null && day(end) >= now);
  const [a,b] = slot || windows.at(-1) || [];
  const from = day(a), to = day(b), due = day(finish), warn = day(reminder);
  const result = (status, hint, urgent=false) => ({status, hint, urgent});
  if (now === null) return result('unknown','');
  const by = due === null ? '' : due === now ? '今天办完' : due > now ? '已接则在 ' + finish + ' 结束前办完' : '核对结算或重玩';
  if (to === null) return result('unknown', by || '接取日待核，先看日志', due !== null && due >= now && due-now <= 2);
  if (now > to) return result('past', '过了所列接取日 · ' + (by || '已接则查日志'), due !== null && due >= now && due-now <= 2);
  if (from !== null && now < from) {
    return result('later', (slot !== windows[0] ? '下段 ' : '') + a + ' 起查接取');
  }
  const limit = warn !== null && warn < to && warn >= (from ?? 1) ? warn : to;
  if (now > limit) return result('verify','各表日期有出入 · 今天先问委托人',true);
  const left = limit-now;
  const suffix = limit !== to ? '先核对' : '查接取';
  return result('check', left === 0 ? '今天' + suffix + (limit === to ? ' · 表列末日' : ' · 较早记录') :
    (from === null ? '核实前置 · ' : '') + '距' + (limit !== to ? '较早记录' : '接取末日') + ' ' + left + ' 天', left <= 2);
}
export function includeDate(status, select) {
  if (!select) return true;
  if (select === 'urgent') return status.urgent;
  if (select === 'check') return status.status === 'check' || status.status === 'verify';
  return status.status === select;
}
