import { pageModel, snapshot } from './pages.mjs';

export const plain = text => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('**', '');
export function shieldPlans(book) {
  const section = book.index['party-now-2'];
  const olivier = book.index['c6-1-1'];
  const { rows } = section.tables[1];
  const plan = (id, label, condition) => {
    const row = rows.find(r => r.cells[0].includes(condition));
    if (!row) book.fail(section.line, '缺少分配方案 ' + condition);
    return { id, label, line: row.line, cells: row.cells.map(plain) };
  };
  const plans = [plan('early', '未开箱／孔位不足', '未开箱'), plan('shield-olivier', '给奥利维尔', '高阶地系'),
    plan('shield-scherazard', '给雪拉扎德', '雪拉防护')];
  const loss = olivier.lines.find(l => l.raw.startsWith('**黄玉之盾缺失'));
  const caution = section.lines.find(l => l.raw.startsWith('两位法师一起'));
  if (!loss || !caution || rows.length !== plans.length) book.fail(section.line, '请核对黄玉之盾的替代与资源说明');
  return { plans, loss: plain(loss.raw), caution: plain(caution.raw).split('。')[0] + '。',
    guide: book.site.guide, row: section.tables[0].rows[3].cells[1], slots: olivier.tables[1].rows.map(r => r.cells[1]) };
}

export function skySnapshot(book) {
  const shield = shieldPlans(book);
  return snapshot(book, [
    pageModel(book, 'progress-2', 'Shield', '地区行程', { ...shield, actor: false }),
    pageModel(book, 'c6', 'Shield', '人物培养', { ...shield, actor: true }),
  ]);
}
