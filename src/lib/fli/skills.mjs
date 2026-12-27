import { points, ranks, skillList } from './skills-model.mjs';
import {
  el,
  btn,
  block,
  p,
  select,
  integerField,
  num,
  strong,
  total,
  tables,
  grid,
  field,
  stats,
  chapterLink,
  tableLink,
  saveTsv,
} from './ui.mjs';

const ns = 'http://www.w3.org/2000/svg';
function board(route, focus) {
  const plot = block('skill-plot');
  const lines = document.createElementNS(ns, 'svg');
  lines.setAttribute('aria-hidden', 'true');
  plot.append(lines);
  const buttons = new Map();
  for (const s of route) {
    const parent = route.find((v) => v.cell === s.parent);
    if (parent) {
      const path = document.createElementNS(ns, 'line');
      for (const [i, point] of [parent, s].entries()) {
        path.setAttribute('x' + (i + 1), ((point.x - 0.5) / 17) * 100 + '%');
        path.setAttribute('y' + (i + 1), ((point.y - 0.5) / 14) * 100 + '%');
      }
      lines.append(path);
    }
    const button = btn(s.cell, () => focus(s), { 'data-cell': s.cell });
    button.style.gridArea = s.y + ' / ' + s.x;
    buttons.set(s.cell, button);
    plot.append(button);
  }
  return {
    buttons,
    view: el(
      'div',
      { class: 'skill-scroll', tabindex: 0, role: 'region', 'aria-label': '完整技能盘，可横向滚动' },
      plot
    ),
  };
}

export async function skills(params) {
  const db = await tables(0, 1, 2);
  const professions = db[0];
  return (root) => {
    const job = select(
      'skill-job',
      professions.map((r, i) => [i, r[1]]),
      num(params.get('job'), 0, 13)
    );
    const level = integerField('skill-level', 30, 1, 100);
    const rank = select(
      'skill-rank',
      ranks.map((name, i) => [i, name]),
      2
    );
    const limit = integerField('skill-limit', 0, 0, 500);
    const picker = select('skill-pick', []);
    const meter = block('skill-meter'),
      panel = block('skill-details'),
      rows = block('skill-set');
    const note = el('p', { role: 'status' }),
      links = block('folio-actions'),
      path = block('skill-rows');
    const config = block(
      'folio-tools',
      field('职业', job),
      field('当前等级', level),
      field('职业阶级', rank),
      field('可用点数上限', limit)
    );
    const clear = btn('清空配点', () => {
      manual = [];
      active = route[0];
      refresh();
    });
    const automatic = btn(
      '按原书顺序配点',
      () => {
        manual = null;
        refresh(true);
      },
      { class: 'solid' }
    );
    const download = btn('另存配点表', () =>
      saveTsv(professions[+job.value][1] + '配点', [
        ['职业', '等级', '阶级', '步骤', '盘位', '技能', '用点', '累计', '效果'],
        ...plan.result.map((s, i) => [
          professions[+job.value][1],
          level.value,
          ranks[rank.value],
          i + 1,
          s.cell,
          s.name,
          s.cost,
          s.spent,
          s.text,
        ]),
      ])
    );
    root.replaceChildren(
      config,
      block('folio-actions', automatic, clear, download),
      meter,
      note,
      p('实心为已选，虚线为可选。连线沿用原书的规划接续，实际相邻条件请以游戏面板为准。'),
      path,
      rows,
      links
    );
    let route,
      active,
      plot,
      manual = null,
      plan;
    function refresh(move = false) {
      const xp = db[1][num(level.value, 1, 100) - 1];
      const budget = num(limit.value, 0, +xp[4]);
      plan = points(route, budget, +rank.value, manual);
      const { learned, result, left, used, skipped } = plan;
      const last = skipped[0];
      if (manual !== null) manual = [...learned];
      if (move) active = last?.s ?? route[result.length] ?? route.at(-1);
      const text = manual === null ? '原书顺序' : '自选顺序';
      const status = last
        ? (manual ? '已移去不满足条件的格子。' : '下一格 ') +
          last.s.cell +
          ' ' +
          last.s.name +
          '，' +
          last.reason +
          '。'
        : learned.size === 64
          ? '全盘已学满。'
          : '点选盘位查看技能和学习条件。';
      note.textContent = text + '　' + status;
      meter.replaceChildren(
        stats([
          ['等级累计点数', xp[4]],
          ['已安排', used],
          ['可用余点', left],
          ['已选盘位', learned.size + ' / 64'],
          ['累计经验', total(+xp[1])],
        ])
      );
      download.disabled = !learned.size;
      rows.replaceChildren(
        grid(
          '配点顺序和效果',
          ['步', '盘位', '技能', '点数', '累计', '效果'],
          result.map((s, i) => [i + 1, s.cell, s.name, s.cost, s.spent, s.text])
        )
      );
      rows.hidden = !learned.size;
      describe();
    }
    function describe() {
      for (const s of route) {
        const b = plot.buttons.get(s.cell),
          reason = plan.why(s);
        b.setAttribute('aria-pressed', String(plan.learned.has(s.cell)));
        b.setAttribute('aria-current', String(active === s));
        b.toggleAttribute('data-ready', !reason);
        b.title = s.cell + ' ' + s.name + ' · ' + s.cost + ' 点 · ' + (reason || '可选');
        b.setAttribute('aria-label', b.title);
      }
      picker.value = active.cell;
      const learned = plan.learned.has(active.cell);
      const reason = plan.why(active);
      const action = btn(
        learned ? '移除此格及依赖项' : '加入配点',
        () => {
          manual = learned ? [...plan.learned].filter((k) => k !== active.cell) : [...plan.learned, active.cell];
          refresh();
          panel.querySelector('button').focus({ preventScroll: true });
        },
        { disabled: !learned && !!reason }
      );
      panel.replaceChildren(
        field('查看盘位', picker),
        el('h3', {}, active.cell + '　' + active.name),
        p(active.text),
        p(strong(active.cost + ' 点'), '　·　' + active.kind),
        p('前置 ' + active.parent + '　·　门槛 ' + active.gate),
        p('原书第 ' + active.step + ' 步，按序至少 ' + active.minLevel + ' 级。'),
        p(strong(reason || '本格可以学习')),
        block('folio-actions', action)
      );
      if (active.note !== '—') panel.append(p(active.note));
    }
    function levelChanged() {
      const n = num(level.value, 1, 100);
      level.value = n;
      limit.max = db[1][n - 1][4];
      limit.value = limit.max;
      refresh(manual === null);
    }
    function choose() {
      const role = professions[+job.value];
      route = skillList(db[2], role[1]);
      active = route[0];
      manual = null;
      picker.replaceChildren(...route.map((s) => new Option(s.cell + '　' + s.name, s.cell)));
      plot = board(route, (s) => {
        active = s;
        describe();
      });
      path.replaceChildren(plot.view, panel);
      links.replaceChildren(
        chapterLink(role[4], role[1] + '培养'),
        chapterLink(role[5], '同职伙伴'),
        tableLink('C02', '64 格详表', role[1], 2),
        tableLink('C03', '全部试炼', role[1], 2),
        tableLink('C01', '等级与点数')
      );
      levelChanged();
      requestAnimationFrame(() => {
        plot.view.scrollLeft = (plot.view.scrollWidth - plot.view.clientWidth) / 2;
      });
    }
    picker.onchange = () => {
      active = route.find((s) => s.cell === picker.value);
      describe();
    };
    job.onchange = choose;
    level.onchange = levelChanged;
    rank.onchange = () => refresh(manual === null);
    limit.onchange = () => {
      limit.value = num(limit.value, 0, +limit.max);
      refresh(manual === null);
    };
    choose();
  };
}
