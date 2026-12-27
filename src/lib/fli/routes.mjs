// Use only public lookup keys in links. Draft plans and notes remain local.
import { toTool, home } from './shared.mjs';

export const tools = [
  ['skills', '职业配点', '十四职 · 896 个盘位'],
  ['buddies', '伙伴与配队', '取得、信赖与同行'],
  ['island', '分期建设', '六套岛屿图纸与预算'],
  ['craft', '工坊备料', '六职配方与库存'],
  ['atlas', '地图与图册', '按区域查图标、楼层与路线'],
  ['collection', '单人收集', '4,237 条物号与二十组口径'],
  ['expedition', '远征试算', '祭坛、装备、梦境与试炼'],
  ['journal','旅程随身册','三份记录与离线备份'],
  ['library', '随篇附表', '完整记录与出处'],
];

export function starters(key) {
  const part = key.slice(0, 2);
  const job = part === '02' ? Number(key.slice(-2)) - 4 : -1;
  const profile = part === '04' ? Number(key.slice(-2)) - 3 : -1;
  const related = [];
  if (['01.03', '02.01', '02.02', '02.03', '13.10', '15.02'].includes(key) || job >= 0 || part === '03')
    related.push([toTool('skills', { job: job >= 0 && job < 14 ? job : null }), '试算技能点']);
  if (['04', '05'].includes(part) || ['01.11', '06.07', '13.10', '15.03'].includes(key))
    related.push([toTool('buddies', { job: profile >= 0 && profile < 14 ? profile : null }), '伙伴与配队']);
  const plan = { '07.05': 'P1', '07.06': 'P2', '07.07': 'P3', '07.10': 'A', '07.11': 'B', '07.12': 'C' }[key];
  if (['06', '07'].includes(part) || ['01.11', '15.04'].includes(key))
    related.push([toTool('island', { plan }), '分期建设与预算']);
  if (['08', '03'].includes(part) || plan || ['07.08', '07.09', '15.04', '15.05'].includes(key))
    related.push([
      toTool('craft', { plan, recipe: key === '08.09' ? 'R09-001' : null }),
      plan ? '本期增量备料' : '工坊备料',
    ]);
  if (['10', '11', '12'].includes(part) || ['01.11', '15.04', '15.06'].includes(key)) {
    const n = +key.slice(-2);
    const area =
      part === '10'
        ? ['', '', 'M11', 'M13', 'M16', 'M19', 'M22', 'M24', 'M26', 'M31', 'M33', 'H01', 'M39', 'M40', 'M42'][n]
        : part === '11' && n > 1 && n < 17
          ? 'R' + String(n - 1).padStart(2, '0')
          : null;
    related.push([toTool('atlas', { area }), '地图与图册']);
  }
  if (['12', '15'].includes(part)) related.push([toTool('library', { t: 'F01', scope: 'solo' }), '单人收集']);
  if (['13', '14'].includes(part)) {
    const tool =
      {
        13.04: 'age',
        13.07: 'tablet',
        13.09: 'forge',
        14.05: 'fuel',
        14.07: 'settle',
        14.08: 'luck',
        14.09: 'supply',
        14.11: 'craft',
      }[key] || (part === '13' ? 'age' : 'settle');
    related.push([toTool('expedition', { tool }), '远征试算']);
  }
  return related.map(([href, title]) => [
    href + (href.includes('?') ? '&' : '?') + 'from=S' + key.replace('.', ''),
    title,
  ]);
}

export const toolHome = (slug) =>
  slug === 'collection' ? toTool('library', { t: 'F01', scope: 'solo' }) : home + slug + '/';
