// Use only public lookup keys in links. Draft plans and notes remain local.
import { toTool, home } from './shared.mjs';

export const tools = [
  ['skills', '职业配点', '十四职 · 896 个盘位'],
  ['buddies', '伙伴与配队', '取得、信赖与同行'],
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
  return related;
}

export const toolHome = (slug) => home + slug + '/';
