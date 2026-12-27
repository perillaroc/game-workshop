import type { APIRoute } from 'astro';
import handbook from '../../../data/octopath-handbook.json';

// Use the handbook links so folded sections keep the same bookmark as the printed index.
export const GET: APIRoute = () => {
  const entries: [string, string, string][] = [];
  for (const actor of [...handbook.companions, ...handbook.jobs]) {
    entries.push([actor.name, actor.href.split('#')[0], '培养路线 · 技能、装备与出场队伍']);
  }
  for (const team of handbook.formations) {
    entries.push([team.number, team.href, team.stage === '1.8' ? '通关后阵容（含剧透）' : '开战站位 · ' + team.label]);
  }
  for (const section of Object.values(handbook.sections)) {
    if (section.number !== section.title) continue;
    if (section.href.includes('/appendix/equipment/')) entries.push([section.number, section.href, '装备 · 取得条件与使用人选']);
    if (section.href.includes('/appendix/masteries/')) entries.push([section.number, section.href, '技能精粹 · 效果、来源与配装']);
  }
  return Response.json(entries);
};
