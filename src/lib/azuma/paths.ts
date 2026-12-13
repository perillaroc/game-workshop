export const azumaId = 'rune-factory-guardians-of-azuma';
export const hub = '/games/' + azumaId + '/';
export const guide = hub + 'guide/';
export const choices = hub + 'spoilers/choices/';
export const entry = guide + 'start/first-day/';
export const resume = guide + 'reference/quests/resume/';
export const dataRoot = '/guides/azuma/data/';
export const reading = [
  ['入门与速查', 'start'], ['一周目主线', 'story'], ['四村经营', 'villages'],
  ['生产与经济', 'production'], ['主角培养与战斗', 'hero'], ['同伴培养', 'characters'],
  ['配队与轮换', 'teams'], ['交往与家庭', 'relationships'], ['地图与收集', 'maps'],
  ['通关后与挑战', 'postgame'], ['资料图鉴', 'reference'],
] as const;
export const shortcuts = [
  ['同伴培养', '33 位同伴与魔物', 'characters/compare', 'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-2a8 6 0 0 1 16 0v2'],
  ['配队轮换', '20 套阵容', 'teams/compare', 'M9 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M6 20v-2a6 5 0 0 1 12 0v2M5 6a3 3 0 0 0 0 6M19 6a3 3 0 0 1 0 6M2 19v-2l2-2M22 19v-2l-2-2'],
  ['地图收集', '按地区找漏项', 'maps/checklist', 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17'],
  ['料理备料', '按份数算缺口', 'reference/cooking/batch', 'M2 10h20c0 6-4 10-10 10S2 16 2 10zm6 12h8M8 7C10 5 7 4 9 2m4 5c2-2-1-3 1-5m3 5c2-2-1-3 1-5'],
  ['村庄建设', '四村布局与材料', 'villages/layouts', 'M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7'],
  ['技能预算', '专用点与通用点', 'hero/skills', 'M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M4 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0m12 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 7l3 3m7-3-3 3m-2 5v3m-2 2a2 2 0 1 0 4 0 2 2 0 1 0-4 0'],
] as const;
