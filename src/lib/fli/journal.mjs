import { createJourney, slots, empty, edition } from './journey.mjs';
import { normalize, tableCode, tableUrl, toTool } from './shared.mjs';
import {
  el,
  block,
  p,
  field,
  btn,
  check,
  select,
  integerField,
  num,
  stats,
  strong,
  data,
  total,
  retry,
  link,
  chapterLink,
  saveFile,
  saveTsv,
} from './ui.mjs';
import { itemRanges, inRange } from './scopes.mjs';

const perPage = 15;
const modeInfo = {
  saved: '仅存于此浏览器。清理网站数据或换设备前，请导出 JSON 备份。',
  blocked: '浏览器阻止存储。本页临时记录，离开前请导出 JSON 备份。',
  full: '存储空间不足。旧记录仍在浏览器，本页修改请立即导出 JSON 备份。',
  changed: '其他页面已更改本旅程。请先导出本页备份，刷新后再预览合并。',
  damaged: '原有记录无法读取，已停止写入。请先下载原始文件，再换一个旅程恢复备份。',
};
const title = (store) => '旅程 ' + store.slot;
const fullTitle = (store) =>
  title(store) +
  ' · ' +
  (store.enabled ? modeInfo[store.current.mode] : '已关闭记录。既有内容保留，仍可导出和阅读。') +
  store.warning;

export async function journal(params) {
  const books = await data('journal/catalog');
  const info = new Map(books.map((x) => [x.key, x]));
  const store = createJourney();
  return (root) => {
    const slot = select(
      'journey-slot',
      slots.map((n) => [n, '旅程 ' + n]),
      store.slot
    );
    const control = btn('', () => {
      store.toggle(!store.enabled);
      render();
    });
    const backup = btn('导出 JSON 备份', () =>
      saveFile(
        '幻想生活i-' +
          title(store) +
          '-' +
          edition +
          (store.current.mode === 'damaged' ? '-原始记录' : '') +
          '.json',
        store.backup(),
        'application/json'
      )
    );
    const prefs = block('folio-tools', field('选择旅程', slot), block('folio-actions', backup, control));
    const notice = el('p', { role: 'status', id: 'journey-storage' });
    const progress = block('journal-progress');
    const file = el('input', { id: 'journey-file', type: 'file', accept: '.json,application/json' });
    const undo = btn('撤销上次合并', () => {
      const report = store.undo();
      if (report) {
        render();
        feedback.textContent =
          '已撤销 ' + report.count + ' 项。' + (report.kept ? '保留合并后手动改过的 ' + report.kept + ' 项。' : '');
      } else warn('撤销失败。请保留原备份并导出当前旅程。');
    });
    const confirm = block('journey-review'),
      feedback = el('p', { role: 'status', id: 'journey-update' });
    const transfer = el(
      'details',
      { id: 'journal-transfer' },
      el('summary', {}, '从离线版或其他旅程导入 JSON'),
      p(
        '先在离线版随身册导出 JSON，在这里选好目标旅程，再选文件。备份只在本机读取。请保留原文件，尤其是来自其他版本的未知条目。'
      ),
      block('folio-tools', field('选择备份文件', file), undo),
      feedback,
      confirm
    );
    const book = select(
      'journal-book',
      books.map((x) => [x.key, x.title + ' · ' + total(x.count)]),
      params.get('book')
    );
    const filter = select('journal-state', [
      ['all', '全部'],
      ['done', '已标记'],
      ['open', '未标记'],
      ['memo', '有笔记或数量'],
      ['archive', '仅留档'],
    ]);
    const scope = select(
      'journal-range',
      [
        ...Object.entries(itemRanges)
          .filter(([k]) => k !== 'archive')
          .map(([k, [name]]) => [k, name]),
      ],
      'solo'
    );
    const scopeField = field('目标范围', scope);
    const q = el('input', {
      id: 'journal-find',
      placeholder: '编号、名称、笔记',
      type: 'search',
      autocomplete: 'off',
    });
    const reveal = check('journal-reveal', '显示后期剧情', false, () => draw(true));
    const body = block('journal-body'),
      rows = block('journal-rows'),
      nav = block('folio-actions');
    const heading = el('h2', { id: 'current-ledger', tabindex: -1 }),
      counts = el('p', { role: 'status' });
    const exportBook = btn('导出本册 TSV', () => {
      const set = info.get(book.value);
      const records = shownOnly();
      saveTsv(title(store) + '-' + set.title, [
        ['随身册', '编号', '名称', '说明', '标记', '数量或进度', '我的笔记'],
        ...records.map((x) => {
          const v = read(x);
          return [set.title, x.id, ...x.title, v.d ? x.kind : '', v.n, v.m];
        }),
      ]);
    });
    const filters = block(
      'folio-tools',
      field('选择随身册', book),
      field('本册筛选', filter),
      scopeField,
      field('在本册查找', q)
    );
    root.replaceChildren(prefs, notice, progress, transfer, filters, body);
    let version = 0,
      serial = 0,
      entries = [],
      page = 1,
      direct = params.get('item');
    const tag = (x) => book.value + '/' + x.id;
    const read = (x) => store.current.items[tag(x)] || empty();
    const disabled = () => !store.enabled || store.current.mode === 'damaged';
    function warn(msg) {
      feedback.textContent = msg;
      status();
    }
    function resetPreview() {
      serial++;
      file.value = '';
      confirm.replaceChildren();
      feedback.textContent = '';
    }
    function status() {
      const current = store.current;
      const items = current.items;
      const tally = (k) =>
        Object.keys(items).reduce((n, tag) => n + Number(tag.startsWith(k + '/') && items[tag].d), 0);
      progress.replaceChildren(
        stats([
          ['已读章节', tally('sections') + ' / 235'],
          ['伙伴加入', tally('team') + ' / 50'],
          ['已交委托', tally('quests') + ' / 169'],
          ['已学配方', tally('recipes') + ' / 1,911'],
        ])
      );
      if (current.place && /^S\d{4}$/.test(current.place)) {
        try {
          progress.append(
            chapterLink(
              current.place,
              '继续阅读 ' + current.place.slice(1, 3) + '.' + current.place.slice(3) + ' →'
            )
          );
        } catch {}
      }
      notice.textContent = fullTitle(store);
      notice.className = current.mode !== 'saved' ? 'exp-warning' : '';
      backup.textContent = current.mode === 'damaged' ? '下载原始记录' : '导出 JSON 备份';
      control.textContent = store.enabled ? '关闭记录' : '启用记录';
      file.disabled = disabled() || current.mode === 'changed';
      undo.disabled = disabled() || !current.last;
    }

    async function inspect(selected) {
      const task = ++serial;
      confirm.replaceChildren();
      if (!selected || disabled()) return;
      feedback.textContent = '正在本机核对文件…';
      if (selected.size > 24 * 1024 * 1024) {
        warn('文件超过 24 MiB，未导入。请核对离线 JSON 备份。');
        return;
      }
      let tags;
      try {
        tags = await data('journal/tags');
      } catch {
        if (task === serial) {
          warn('记录号清单未加载，原记录不变。');
          confirm.replaceChildren(btn('重试', () => inspect(selected)));
        }
        return;
      }
      let plan;
      try {
        const raw = await selected.text();
        if (task !== serial) return;
        plan = store.review(raw, new Set(tags));
      } catch {
        if (task === serial)
          warn('无法读取此备份，请检查 JSON 是否完整且属于幻想生活ｉ（FLi-SC，格式 1）。原记录不变。');
        return;
      }
      feedback.textContent =
        '预览将合入 ' +
        title(store) +
        '。尚未写入。' +
        (plan.version && plan.version !== edition ? '来源版本为 ' + plan.version + '，只按本版已有编号匹配。' : '');
      const apply = btn(
        '确认合并到' + title(store),
        () => {
          const count = store.merge(plan, replace.checked);
          if (!count) {
            warn('本次未合并，已有记录保持不变。请先导出备份，再重新选择文件预览。');
            return;
          }
          render();
          feedback.textContent =
            '已合并 ' +
            count +
            ' 项到' +
            title(store) +
            '。可在离开本页前撤销。' +
            (store.current.mode === 'saved' ? '' : '仅保留在本页，请立即导出备份。');
        },
        { class: 'solid' }
      );
      const overwrite = check('journey-overwrite', '使用文件中非空的内容替换冲突字段', false, canApply);
      const replace = overwrite.querySelector('input');
      function canApply() {
        apply.disabled = !plan.added.length && !plan.place && !(plan.conflicts.length && replace.checked);
      }
      const groups = [
        ['新增', plan.added],
        ['冲突', plan.conflicts],
        ['未知', plan.unknown],
        ['跳过', plan.skipped],
      ];
      const sample = groups
        .filter(([, v]) => v.length)
        .map(([title, set]) =>
          el(
            'details',
            {},
            el('summary', {}, title + ' · 查看前 ' + Math.min(set.length, 20) + ' 项'),
            el(
              'ul',
              {},
              set.slice(0, 20).map((o) => {
                if (typeof o === 'string') return el('li', {}, o.slice(0, 120));
                const v = store.current.items[o.tag];
                const brief = (v) => [v.d ? '已标记' : '未标记', v.n, v.m].filter(Boolean).join(' · ');
                return el('li', {}, strong(o.tag), v ? p('本机　', brief(v)) : null, p('备份　', brief(o.item)));
              })
            )
          )
        );
      confirm.replaceChildren(
        stats(groups.map(([k, v]) => [k, v.length])),
        p(
          '默认只补空白记录，冲突整条保留。未知编号、重复、空记录及不合格式的内容不写入。' +
            (plan.place ? '同时恢复书签。' : '')
        ),
        ...sample
      );
      if (plan.conflicts.length) confirm.append(overwrite);
      confirm.append(block('folio-actions', apply, btn('取消预览', resetPreview)));
      canApply();
    }
    file.onchange = () => inspect(file.files?.[0]);
    function shownOnly() {
      return entries.filter((x) => !x.hidden || reveal.querySelector('input').checked);
    }
    function goal(x) {
      return !x.refOnly && (book.value !== 'inventory' || inRange(scope.value, x.category));
    }
    function matches(x, words) {
      const v = read(x);
      const state = filter.value;
      if (state === 'archive' && !x.refOnly) return false;
      if (state === 'done' && (x.refOnly || !v.d)) return false;
      if (state === 'open' && (x.refOnly || v.d)) return false;
      if (state === 'memo' && !v.m && !v.n) return false;
      if (book.value === 'inventory' && !x.refOnly && state !== 'archive' && !inRange(scope.value, x.category))
        return false;
      if (book.value === 'inventory' && x.refOnly && scope.value !== 'all' && !['memo', 'archive'].includes(state))
        return false;
      return words.every((w) => normalize([x.id, ...x.title, v.n, v.m].join(' ')).includes(w));
    }
    function report(visible) {
      const goals = entries.filter(goal),
        marked = goals.filter((x) => read(x).d).length,
        refs = entries.filter((x) => x.refOnly);
      const kind = goals[0]?.kind;
      const action = kind && goals.every((x) => x.kind === kind) ? kind : '已标记';
      counts.textContent =
        action +
        ' ' +
        total(marked) +
        ' / ' +
        total(goals.length) +
        '　·　筛选显示 ' +
        total(visible) +
        ' 条' +
        (refs.length
          ? '　·　留档已阅 ' + refs.filter((x) => read(x).d).length + ' / ' + refs.length + '，单独记录'
          : '');
    }
    function card(x, index, visible) {
      const value = read(x);
      const done = check('journal-done-' + index, x.kind + '　' + x.title[0], value.d, (e) =>
        change('d', e.target.checked)
      );
      const n = el('input', {
        id: 'journal-number-' + index,
        type: 'text',
        maxlength: 18,
        value: value.n,
        autocomplete: 'off',
        disabled: disabled(),
      });
      const memo = el('textarea', {
        id: 'journal-memo-' + index,
        maxlength: 240,
        rows: 2,
        autocomplete: 'off',
        disabled: disabled(),
        spellcheck: 'false',
      });
      memo.value = value.m;
      done.querySelector('input').disabled = disabled();
      n.oninput = () => change('n', n.value);
      memo.oninput = () => change('m', memo.value);
      function change(key, v) {
        const ok = store.note(tag(x), { ...read(x), [key]: v });
        if (!ok) {
          notice.textContent = '未能更新，请先导出当前旅程。';
          return;
        }
        if (confirm.hasChildNodes()) {
          resetPreview();
          feedback.textContent = '此旅程刚有修改，请重新选择备份预览。';
        }
        if (key === 'd') {
          status();
          report(visible);
        }
        if (notice.textContent !== fullTitle(store)) status();
        if (key === 'd' && ['done', 'open'].includes(filter.value)) draw(false);
      }
      const refs = [link(tableUrl(tableCode(x.i), '', -1, undefined, x.j), x.id + ' · 原表')];
      if (book.value === 'sections' || (book.value === 'inventory' && x.refOnly))
        refs.push(chapterLink(x.id, x.refOnly ? '查阅考证' : '阅读本节'));
      if (book.value === 'team') refs.push(link(toTool('buddies', { id: x.id }), '查看伙伴'));
      if (x.i === 50) refs.push(link(toTool('craft', { recipe: x.id }), '工坊备料'));
      return el(
        'article',
        { class: 'journal-item', 'data-tag': tag(x) },
        block('journal-desc', done, p(x.title[1]), block('folio-actions', refs)),
        field('数量或进度', n),
        field('我的笔记', memo)
      );
    }

    function draw(first = true) {
      const words = normalize(q.value).split(/\s+/);
      const list = shownOnly().filter((x) => matches(x, words));
      if (first) page = 1;
      const max = Math.max(1, Math.ceil(list.length / perPage));
      page = num(page, 1, max);
      report(list.length);
      const index = (page - 1) * perPage;
      rows.replaceChildren(...list.slice(index, index + perPage).map((x, i) => card(x, i, list.length)));
      if (!list.length) rows.append(p('当前筛选没有记录。可调整目标、清空查找，或检查后期剧情开关。'));
      const input = integerField('journal-page', page, 1, max);
      const go = (n) => {
        page = n;
        draw(false);
        heading.focus();
        heading.scrollIntoView({ block: 'start' });
      };
      input.onchange = () => go(input.value);
      nav.replaceChildren(
        btn('上一页', () => go(page - 1), { disabled: page === 1 }),
        field('页码', input),
        p(' / ' + max + ' 页'),
        btn('下一页', () => go(page + 1), { disabled: page === max })
      );
      nav.hidden = max === 1;
    }
    async function render() {
      const task = ++version;
      resetPreview();
      status();
      const name = book.value;
      scopeField.hidden = name !== 'inventory';
      heading.textContent = info.get(name).title;
      body.replaceChildren(el('p', { role: 'status' }, '正在读取随身册…'));
      let list;
      try {
        list = await data('journal/' + name);
      } catch {
        if (version === task) retry(body, render);
        return;
      }
      if (task !== version) return;
      entries = list;
      const archive = filter.querySelector('option[value=archive]');
      archive.hidden = archive.disabled = !entries.some((x) => x.refOnly);
      if (archive.disabled && filter.value === 'archive') filter.value = 'all';
      reveal.hidden = !entries.some((x) => x.hidden);
      if (direct) {
        const row = entries.find((x) => x.id === direct);
        if (row) {
          q.value = direct;
          if (name === 'inventory' && !goal(row)) scope.value = 'all';
        }
        direct = null;
      }
      const help = el(
        'p',
        { class: 'muted' },
        '每册分别计数。按编号登记，同名物可独立记。导出本册包含所有未遮挡的记录，不受当前查找条件影响。'
      );
      if (name === 'inventory')
        help.textContent =
          '按物号记录见过的条目。单人实收不含联机、外部条件和九条留档。查旧笔记可选“仅留档”。取得装备请另记在武具与工具册。';
      body.replaceChildren(
        block('folio-line', heading, exportBook),
        help,
        block('folio-line', counts, reveal),
        rows,
        nav
      );
      draw(true);
    }
    slot.onchange = () => {
      store.select(slot.value);
      q.value = '';
      filter.value = 'all';
      render();
    };
    book.onchange = () => {
      q.value = '';
      filter.value = 'all';
      scope.value = 'solo';
      reveal.querySelector('input').checked = false;
      render();
    };
    filter.onchange = scope.onchange = () => draw(true);
    q.oninput = () => draw(true);
    render();
  };
}
