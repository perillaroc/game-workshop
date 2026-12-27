import { layout, layouts } from './plans.mjs';
import { resources, toTool } from './shared.mjs';
import {
  el,
  block,
  p,
  select,
  strong,
  tables,
  grid,
  field,
  facts,
  chapterLink,
  tableLink,
  link,
  total,
  stats,
} from './ui.mjs';

const gold = (n) => total(+n) + ' 金币';
export async function island(params) {
  const db = await tables(321, 322, 323, 324, 325);
  return (root) => {
    const selectPlan = select(
      'layout',
      db[322].map((r) => [r[0], r[0] + '　' + r[1]]),
      params.get('plan')
    );
    const method = select(
      'furnish',
      [
        ['make', '按原料自制'],
        ['buy', '直接购买成品'],
      ],
      params.get('method')
    );
    const budget = el('section', { 'aria-label': '本期估算' }),
      more = block('island-extra');
    const compare = grid(
      '六图对照 · 金币仅算本次增建，距离按规划格数',
      ['方案', '户 / 田', '桥 / 梯', '台椅自制', '改购台椅', '工会到家', '逐户', '巡田'],
      layouts.map((n) => {
        const { row: r, all, purchase } = layout(db, n);
        return [
          link(toTool('island', { plan: n }), n + '　' + r[1]),
          r[3] + ' / ' + r[4],
          r[6] + ' / ' + r[7],
          total(all),
          total(purchase),
          r[21],
          r[23],
          r[24],
        ];
      })
    );
    root.replaceChildren(
      block('folio-tools', field('施工图', selectPlan), field('新增台椅', method)),
      budget,
      more,
      el('h2', {}, '方案比较'),
      compare,
      p('P1 至 P3 同址延伸。甲、乙、丙各按一座岛的独立预算计算。三案的可选展位共用一套展品。'),
      block(
        'folio-actions',
        chapterLink('06.07', '住宅与入住'),
        chapterLink('07.05', '一期落脚'),
        chapterLink('08.09', '木工备料'),
        tableLink('F22', '六图明细'),
        tableLink('F25', '分期新增')
      )
    );
    function update() {
      const plan = selectPlan.value;
      const { row: r, phase, last, keys, furnishing, all, fixed, garden, raw, paid, purchase } = layout(db, plan);
      const buy = method.value === 'buy',
        charge = buy ? paid : raw;
      const url = resources + '1504' + 'bcdefg'[layouts.indexOf(plan)] + '.svg';
      const links = block(
        'folio-actions',
        link(toTool('craft', { plan, method: method.value }), '按本期增量备料 →', 'solid'),
        chapterLink(r[2], r[2] + ' 施工详解'),
        link(url, '打开原图')
      );
      const title = plan + '　' + r[1];
      const basis = last
        ? '沿用 ' + last[0] + ' 的 ' + phase[5] + ' 处设施，原有台椅不再计费。'
        : '首户剧情另记，首张南国石制长椅用赠品。';
      budget.replaceChildren(
        stats([
          ['本期合计', gold(buy ? purchase : all)],
          ['设施含扩建', gold(fixed)],
          [buy ? '台椅成品' : '台椅原料', gold(charge)],
          ['庭院原料', gold(garden)],
        ]),
        el('p', { role: 'status' }, strong(title), '　', basis, '买入和自制只计所选一项。'),
        links
      );
      const locations = db[321].filter((x) => x[1] === plan);
      const walking = db[323].filter((x) => x[1] === plan);
      const details = block(
        'island-info',
        el('h2', {}, '本期施工'),
        p(phase[6]),
        facts([
          ['房屋与农田', r[3] + ' 户，' + r[4] + ' 田，' + r[5] + ' 馆'],
          ['道路', r[6] + ' 桥，' + r[7] + ' 梯，水面 ' + r[17] + ' 格，高台 ' + r[18] + ' 格'],
          ['返岛至工会', r[19] + ' 格'],
          [
            '工会出发',
            '工作台 ' + r[20] + ' 格，小屋 ' + r[21] + ' 格' + (r[22] === '—' ? '' : '，艺术馆 ' + r[22] + ' 格'),
          ],
          ['往返', '逐户 ' + r[23] + ' 格' + (r[24] === '—' ? '' : '，巡田 ' + r[24] + ' 格')],
          ['可通行', r[26] + ' 格' + (r[27] === '—' ? '' : '，加展后 ' + r[27] + ' 格')],
          ['选配展位', +r[14] ? r[14] + ' 黄金碎片，另计' : '不安排展位'],
        ]),
        p('尺寸、门廊、站位与四向步行距离均为图纸推算。放样后请按实际地形、碰撞和操作提示复查。')
      );
      more.replaceChildren(
        block(
          'island-split',
          el(
            'figure',
            {},
            el('a', { href: url }, el('img', { src: url, alt: title + ' 放样图，打开大图查看建筑编号和门前站位' })),
            el('figcaption', {}, '北向上，左上角为原点。深色点为操作站位。')
          ),
          details
        ),
        grid(
          '台椅、庭院与展位',
          ['本期', '位置', '物件', '取得与配方', '直接用料'],
          furnishing.map(({ status, row: t, rid }) => [
            status,
            t[4],
            t[5],
            rid === '—' ? t[14] : [t[15], el('br'), link(toTool('craft', { recipe: rid }), rid + ' 备料')],
            t[16],
          ])
        ),
        p('本期预算另计图纸、搬迁、改建及自行采集带来的价差。'),
        el(
          'details',
          {},
          el('summary', {}, '建筑占地、门廊与操作站位 · ' + locations.length + ' 处'),
          grid(
            '按位置号查施工',
            ['位置', '工程', '状态', '左上格', '宽 × 深', '门廊', '站位', '入住房客'],
            locations.map((x) => [
              x[0],
              chapterLink(x[4], x[2]),
              keys.has(x[0].slice(plan.length + 1)) ? '本期' : '沿用',
              x[6] + ',' + x[7],
              x[8] + ' × ' + x[9],
              x[11],
              x[14],
              x[16],
            ])
          )
        ),
        el(
          'details',
          {},
          el('summary', {}, '道路转角、回路与距离'),
          grid(
            '各路线经过的门前格',
            ['回路', '距离', '经过', '转角'],
            walking.map((x) => [x[2], x[4], x[7], x[8]])
          ),
          tableLink('C41', '逐步行走', plan, 0)
        )
      );
    }
    selectPlan.onchange = method.onchange = update;
    update();
  };
}
