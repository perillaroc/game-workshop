export const gameId = 'fire-emblem-fortunes-weave';
export const home = '/games/' + gameId + '/';
export const title = '火焰纹章 万紫千红';
export const aliases = ['万紫千红', '万紫千紅', '萬紫千紅', '万缕千丝', '萬縷千絲', 'FEFW', 'Fortune’s Weave', 'Fire Emblem Fortune’s Weave'];

export function normalize(s: string) {
  return s.normalize('NFKC').toLowerCase().replace(/死将之冢/g,'死将之塚').replace(/祓?禊之?祭坛/g,'祓禊祭坛').replace(/梅古雷兹聚落遗址/g,'梅古雷兹聚落残迹').replace(/試/g, '试').replace(/號/g, '号').replace(/槍/g, '枪').replace(/劍/g, '剑').replace(/術/g, '术').replace(/凱/g, '凯').replace(/遠程聖療/g, '远程圣疗').replace(/[\s’'·‧:：、，。_-]+/g, '');
}
export function isTitle(s: string) {
  return aliases.some(a => normalize(s).replace(/^(?:火焰纹章|火焰紋章|火纹|火紋|ファイアーエムブレム)/, '') === normalize(a));
}
