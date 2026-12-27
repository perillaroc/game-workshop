// F48 defines the counting rules. A row in F01 is a candidate ID, not a
// unique name. Never merge equipment, alternate forms or currencies by label.
export const itemRanges = {
  all: ['全部物号', null],
  solo: ['单人实收', ['本篇', '终局', '外观', '交往', '设施与设计']],
  extra: ['试炼与梦境', ['试炼', '梦境']],
  optional: ['联机、更新与外部条件', ['联机取得', '更新', '外部条件']],
  archive: ['九条留档', ['留档']],
};
export const inRange = (scope, category) =>
  !Object.hasOwn(itemRanges, scope) || !itemRanges[scope][1] || itemRanges[scope][1].includes(category);
