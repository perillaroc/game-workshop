import { routeKeywords } from '../../scripts/guides/route-keywords.mjs';
import type { Builds } from './houses-builds';

export const fieldGuides = {
  'trails-in-the-sky-1st-chapter': 'sky',
  'fire-emblem-three-houses': 'houses',
} as const;
export type Edition = typeof fieldGuides[keyof typeof fieldGuides];
export function editionFor(id: string): Edition | undefined {
  return Object.hasOwn(fieldGuides, id) ? fieldGuides[id as keyof typeof fieldGuides] : undefined;
}

interface SkyHub {
  actors: { name: string; url: string }[];
  stops: { name: string; title: string; question: string; key: string; url: string; timing?: string; quick: {name:string; href:string}[] }[];
}
interface HousesPanels {
  routes: {
    academy: { groups: { id:string; name:string; team:string[]; duty:string; next:string }[] };
    gear:import('./houses-gear').Gear[];
  };
  characters: { rows:{ id:string; name:string; url:string; paid:boolean; builds:import('./houses-builds').BuildCard[] }[] };
  recruitment: { calendar:import('./houses-reader').CalendarItem[]; profiles:import('./houses-reader').RecruitProfile[] };
  learnsets: { people:{ groups:{ skills:{ name:string; english:string }[] }[] }[] };
}
// These server-only imports are optional so either game can return to its handwritten directory.
const snapshots = import.meta.glob<{ default: { hub: SkyHub; panels: HousesPanels } }>('../data/*-guide.json', { eager: true });
export const itinerary = snapshots['../data/sky-guide.json']?.default.hub;
export const school = snapshots['../data/houses-guide.json']?.default.panels;

// Resolve keywords at build time so the two finders never need the full handbook in the browser.
export function buildKeywords(person: string, id: string): string {
  const entry = (school as unknown as Record<string, { builds: Builds }>)[person];
  const route = entry.builds.routes.find(b => b.id === id);
  if (!route) throw new Error('培养路线缺少正文 ' + person + '/' + id);
  return routeKeywords(entry, route);
}

export function shortcuts(edition: Edition, path = ''): [string, string][] {
  if (edition === 'sky' && itinerary) {
    const relative = (url: string) => url.split('/guide/')[1];
    const stop = itinerary.stops.find(s => s.url.split('#')[0] === path);
    const options: [string, string][] = itinerary.stops.map(s => [s.name, relative(s.url)]);
    if (stop) {
      if (stop.timing) options.push(['获取时点与替代', relative(stop.timing)]);
      for (const q of stop.quick) options.push([q.name, relative(q.href).replace('#', '?from=' + stop.key + '#')]);
    }
    options.push(['魔法反查', 'basics/roles-and-orbments/#arts-by-goal'], ['地区收集', 'appendix/collectibles-and-clear-save/']);
    return options;
  }
  return edition === 'sky' ? [
    ['柏斯 · 黄玉之盾', 'progress/bose/#party-now-2'],
    ['奥利维尔 · 同线回路', 'characters/olivier/#c6-1-1'],
    ['全部地区', 'progress/'], ['八人培养', 'characters/'],
    ['魔法反查', 'basics/roles-and-orbments/#arts-by-goal'],
    ['宝箱与委托', 'appendix/collectibles-and-clear-save/#collect-by-region'],
  ] : [
    ['学院日历', 'summary/teams/#academy'], ['人物名册', 'characters/'],
    ['红花出击', 'summary/teams/?chapter=13#cf'], ['银雪出击', 'summary/teams/?chapter=13#ss'],
    ['苍月出击', 'summary/teams/?chapter=13#am'], ['翠风出击', 'summary/teams/?chapter=13#vw'],
    ['招募条件表', 'reference/recruitment/#trial'],
    ['人物对比', 'characters/#compare'],
    ['弓手对比', 'characters/#bow-pair'],
    ['手册 §11　招募与外传', 'reference/recruitment/'], ['手册 §12　个人习得', 'reference/learnsets/'],
  ];
}
