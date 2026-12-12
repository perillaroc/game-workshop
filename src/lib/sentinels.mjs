export const sentinelId = '13-sentinels-aegis-rim';
export const guide = '/games/' + sentinelId + '/guide/';

// Keep the selection-screen order, independent of the order of the machines.
export const cast = [
  { key: 'kurabe', name: '鞍部十郎', number: 13 },
  { key: 'fuyusaka', name: '冬坂五百里', number: 15 },
  { key: 'yakushiji', name: '药师寺惠', number: 23 },
  { key: 'sekigahara', name: '关之原瑛', number: 11 },
  { key: 'gouto', name: '乡登莲也', number: 22 },
  { key: 'minami', name: '南奈津乃', number: 17 },
  { key: 'miura', name: '三浦庆太郎', number: 19 },
  { key: 'hijiyama', name: '比治山隆俊', number: 12 },
  { key: 'ogata', name: '绪方稔二', number: 10 },
  { key: 'kisaragi', name: '如月兔美', number: 16 },
  { key: 'amiguchi', name: '网口愁', number: 20 },
  { key: 'takamiya', name: '鹰宫由贵', number: 21 },
  { key: 'shinonome', name: '东云谅子', number: 14 },
].map(person => ({
  ...person,
  generation: person.number < 13 ? 1 : person.number < 16 ? 2 : person.number < 20 ? 3 : 4,
}));

export const areas = [1, 2, 3];
export const archives = {
  file: { title: '秘密文件', page: 'files', min: 0, max: 249 },
  event: { title: '事件回想', page: 'events', min: 1, max: 315 },
};
