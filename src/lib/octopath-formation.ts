import handbook from '../data/octopath-handbook.json';

export const columnLabels = ['第一列', '第二列', '第三列', '第四列'];
export function formationsFor(memberId: string) {
  return handbook.formations.flatMap(formation => formation.columns.flatMap((pair, column) => {
    const row = pair.findIndex(member => member?.href.endsWith('#' + memberId));
    if (row < 0) return [];
    return [{
      id: formation.id,
      label: formation.label,
      position: columnLabels[column] + ' · ' + (row === 0 ? '前排' : '后排'),
      partner: pair[1 - row],
      detail: formation.pairGuides[column],
    }];
  }));
}
