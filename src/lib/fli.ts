import manifest from '../data/fli/manifest.json';

export const fliId = manifest.gameId;
export const fliHub = '/games/' + fliId + '/';
export const fliPages = manifest.pages;
export const fliWalks = manifest.walks;
export const fliVolumes = [
  { id: 'B', number: '一', name: '本篇旅程', aside: '开局、执照与第一次安家' },
  { id: 'C', number: '二', name: '培养与建设', aside: '主角、队伍、住宅与工坊' },
  { id: 'D', number: '三', name: '诸岛与无垠大陆', aside: '踏上大陆，寻找神祠与委托人' },
  { id: 'E', number: '四', name: '通关后与呼噜大陆', aside: '装备熟成与梦境经营' },
  { id: 'F', number: '五', name: '全书附录', aside: '按物号查阅，按目标盘点' },
];
export function fliHref(key: string) {
  const page = fliPages.find(p => p.key === key);
  if (!page) throw new Error('找不到试读章节 ' + key);
  return page.url;
}
