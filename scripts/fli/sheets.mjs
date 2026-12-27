import assert from 'node:assert/strict';
import { isSpoiler, selection, tableUrl } from '../../src/lib/fli/shared.mjs';

export const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
// A small static extract stays readable without JavaScript. The link opens
// the complete list with precisely the same preset and spoiler boundary.
export function selectRows(table, entry) {
  const [sid, serial, query, column, shown, hidden, total] = entry;
  const hits = table.rows.filter(selection(table, query, Number(column)));
  const visible = hits.filter(row => !isSpoiler(row));
  assert.deepEqual([visible.length, hits.length - visible.length, hits.length],
    [+shown, +hidden, +total], `${sid} 附表 ${serial} / ${query} 预选结果变化`);
  return { visible, hits };
}

export function sheetPreview(entry, table, label, guarded) {
  const { visible, hits } = selectRows(table, entry);
  const rows = guarded ? hits : visible;
  const [sid, , query, column, , hidden] = entry;
  const href = tableUrl(table.origin, query, +column, sid);
  const scope = query === '全表' ? '' : query.replaceAll('+', '、');
  const title = label || table.name;
  const name = [table.origin, title, title.endsWith(' · ' + scope) ? '' : scope].filter(Boolean).join(' · ');
  const fields = table.cols.filter(i => !table.hd[i].match(/链接|网址|页面|原址|原表|原始路径/)).slice(0, 5);
  const count = Math.min(5, rows.length);
  const suffix = !guarded && +hidden ? `，另有 ${hidden} 条涉及后期剧情` : '';
  const note = rows.length > count ? `展示前 ${count} 条，共 ${rows.length} 条` : `共 ${count} 条`;
  const records = rows.slice(0, count).map(row => '<li><dl>' + fields.map(i => {
    const text = row[i];
    if (!text || text === '—' || /^https?:/.test(text)) return '';
    return `<div><dt>${escape(table.hd[i])}</dt><dd>${escape(text)}</dd></div>`;
  }).join('') + '</dl></li>').join('');
  return `<details class="fli-sheet" data-pagefind-ignore data-sheet="${table.origin}" data-count="${hits.length}">` +
    `<summary>${escape(name)}</summary><p>${note}${suffix}。<a class="fli-open" href="${escape(href)}">查看完整附表与关联条目 →</a></p>` +
    (records ? '<ol>' + records + '</ol>' : '') + '</details>';
}

export function sheetsFor(input, page) {
  const groups = new Map();
  const entries = input.entries.filter(row => row[0] === page.sid);
  const buttons = input.book.ids.get(page.sid.toLowerCase()).find('button[data-table]').toArray();
  for (const [i, entry] of entries.entries()) {
    const [, serial, query] = entry;
    const owner = /^B\d\d$/.test(query) && (input.baseline.chapters[page.sid].anchors.includes(query) || (page.sid === 'S1306' && query === 'B50')) ? query : 'end';
    const guarded = page.level === '终章折叠' || owner === 'B50';
    const label = input.book.$(buttons[i]).text();
    const html = sheetPreview(entry, input.book.tables[serial], label, guarded);
    groups.set(owner, (groups.get(owner) ?? '') + html);
  }
  return owner => {
    const html = groups.get(owner);
    if (!html) return '';
    groups.delete(owner);
    return `<div data-pagefind-ignore class="fli-sheets"><p>${owner === 'end' ? '随篇查阅' : '人物资料'} · 相关记录</p>${html}</div>`;
  };
}
