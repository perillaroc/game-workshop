export const fieldGuides = {
  'trails-in-the-sky-1st-chapter': 'sky',
  'fire-emblem-three-houses': 'houses',
} as const;
export type Edition = typeof fieldGuides[keyof typeof fieldGuides];
export function editionFor(id: string): Edition | undefined {
  return Object.hasOwn(fieldGuides, id) ? fieldGuides[id as keyof typeof fieldGuides] : undefined;
}

export function shortcuts(edition: Edition): [string, string][] {
  return edition === 'sky' ? [
    ['柏斯 · 黄玉之盾', 'progress/bose/#party-now-2'],
    ['奥利维尔 · 同线回路', 'characters/olivier/#c6-1-1'],
    ['全部地区', 'progress/'], ['八人培养', 'characters/'],
    ['魔法反查', 'basics/roles-and-orbments/#arts-by-goal'],
    ['宝箱与委托', 'appendix/collectibles-and-clear-save/#collect-by-region'],
  ] : [
    ['苍月 · 第 13 章', 'summary/teams/?chapter=13#am'],
    ['杜笃 · 训练与归队', 'blue-lions/dedue/#dedue'],
    ['学级与出击', 'summary/teams/#academy'], ['人物名册', 'characters/'],
    ['招募与外传', 'reference/recruitment/'], ['个人习得', 'reference/learnsets/'],
  ];
}
