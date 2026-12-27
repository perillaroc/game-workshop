import assert from 'node:assert/strict';
import path from 'node:path';
import { load } from 'cheerio';
import { markdownToHtml } from 'satteri';
import { assets, bySection, pages, hub } from './catalog.mjs';
import { bodyOf } from './inventory.mjs';
import { escape as e, sheetsFor } from './sheets.mjs';
import { related } from './reading.mjs';

export const artName = image => image.code + path.posix.extname(image.path);
const byNumber = new Map(pages.map(p => [p.key, p]));
const labelFor = (page, number) => page.key + ' · 表 ' + number;

function diagram(image, raw, alt, eager) {
  const file = artName(image);
  assert(raw, '插图文件缺失 ' + file);
  const url = assets + file;
  const size = Buffer.isBuffer(raw) ? [raw.readUInt32BE(16), raw.readUInt32BE(20)] :
    raw.match(/viewBox=["']([^"']+)/)?.[1].split(/[,\s]+/).slice(-2).map(Number);
  assert(size?.length === 2 && size.every(n => n > 0 && Number.isFinite(n)), file + ' 插图尺寸');
  if (typeof raw === 'string') {
    assert(!/<(?:script|foreignObject)\b|\bon\w+\s*=|(?:href|src)\s*=\s*["'](?!#)/i.test(raw), file + ' 包含交互或外部资源');
  }
  const [w, h] = size.map(Math.round);
  return `<figure id="fig-${image.code}" tabindex="-1"><a class="fli-art" href="${url}" aria-label="放大插图　${e(alt)}">` +
    `<img src="${url}" width="${w}" height="${h}" alt="${e(alt)}"${eager ? '' : ' loading="lazy"'}>` +
    '<span aria-hidden="true">＋ 放大</span></a><figcaption>' + e(alt) + '</figcaption></figure>';
}

// Real IDs stay *outside* closed details. Otherwise fragment navigation opens
// the spoiler before the reader has chosen to reveal it, even without scripts.
function guard(content, label) {
  const $ = load(content, null, false);
  let aliases = '';
  for (const node of $('[id]')) {
    const key = node.attribs.id;
    aliases += `<span class="fli-gate" id="${key}"></span>`;
    $(node).removeAttr('id').attr({ 'data-landing': key, tabindex: '-1' });
  }
  return '<div class="fli-warning" data-pagefind-ignore>' + aliases +
    `<details class="fli-spoiler"><summary>涉及剧情　·　${e(label)}</summary>` + $.html() + '</details></div>';
}

function linkTo(key, label, target) {
  const page = byNumber.get(key);
  assert(page, '关联章节不存在 ' + key);
  return `<a href="${page.url}${target ? '#' + target : ''}">${e(label)}</a>`;
}

function references(refs) {
  const links = refs.map(([, , , label, url]) => {
    assert.equal(new URL(url).protocol, 'https:');
    return `<li><a href="${e(url)}">${e(label)}</a> <small>${e(new URL(url).hostname)}</small></li>`;
  });
  return `<details class="fli-refs" data-pagefind-ignore><summary>资料依据 · ${links.length} 处</summary><ol>` +
    links.join('') + '</ol></details>';
}

function reviewArticle(raw) {
  const article = raw.split('\n').slice(1).join('\n').replace('在离线书中复查。', '在附表中复查。');
  const $ = load(markdownToHtml(article, { features: { gfm: true, rawHtml: false } }).html, null, false);
  const route = key => key === 'home' ? hub : bySection.get(key.toUpperCase()).url + '#' + key;
  $('a[href^="index.html#"]').each((_, node) => {
    const key = node.attribs.href.split('#')[1];
    $(node).attr('href', route(key));
  });
  for (const [i, el] of $('h2,h3').toArray().entries()) {
    el.name = el.name === 'h2' ? 'h3' : 'h4';
    $(el).attr('id','review-topic-'+i);
  }
  const back = (key, name) => '<a href="' + e(route(key)) + '">' + e(name) + '</a>';
  const nav = (label, args) => '<nav class="fli-more" aria-label="' + label + '">' +
    args.map(pair=>back(...pair)).join('') + '</nav>';
  $.root().prepend(nav('考证相关章节',[['home','专区'],['s1505','物品总目'],['s1213','衣装'],['s1214','陈列与设计'],['s1305','女神果实'],['s1511','完成度']]));
  $.root().append(nav('结束考证',[['s1505','回到 15.05 节首']]));
  assert.equal($('a[href^="/games/"]').length,16);
  assert.equal($('a[href^="https:"]').length,101);
  assert.equal($('table').length,6);
  decorateTables($, {key:'物品考证'});
  return '<div class="fli-supplement">' + $.html() + '</div>';
}

function items(rows, reviewText) {
  const groups = [['armor', '防具', 'P31-'], ['squares', '工会广场', '广场'],
    ['fruit', '女神果实·彩', 'P40-0212'], ['coin', '旅行币', 'P40-0219']];
  const list = groups.map(([key, heading, pattern]) => {
    const matches = rows.filter(([id, name]) => id.startsWith(pattern) || name.endsWith(pattern));
    const records = matches.map(row => {
      const [id, name] = row;
      const citations = [9, 10, 14, 17].filter(i => row[i].startsWith('https://'))
        .map(i => `<a href="${e(row[i])}">${({ 9: '单品页', 10: '主要依据', 14: '对照页', 17: '补充依据' })[i]}</a>`);
      return `<details id="${id}" class="fli-item"><summary>${id}　${e(name)} · ${e(row[11])}</summary>` +
        `<p>${e(row[6])}${e(row[7])}</p><p><strong>容易混淆的记录</strong>　${e(row[13])}</p>` +
        `<p>异名　${e(row[16])}</p><p>${citations.join(' · ')}</p></details>`;
    });
    return `<h3 id="item-review-${key}">${heading}</h3>` + records.join('');
  });
  return `<section class="fli-review"><h2 id="item-review">九条物品记录考证</h2>` +
    reviewArticle(reviewText) +
    '<p id="item-review-list">九个物号，七个名称。全部保留供查阅，不计入单人收集目标。点物号查看证据。</p>' +
    '<div id="item-review-records">' + list.join('') + '</div>' +
    '<p id="item-review-languages">每项依次列出繁中、日、韩、英、法、西、德、意名称，简中名见条目标题。</p>' +
    '<p id="item-review-sources">2026 年 12 月 27 日资料补订。出处随各条列出。名录中出现的物品不一定存在可用的取得途径。</p></section>';
}

const numbered = (sid, page) => ({
  S0103: { 1: 'Bp15', 2: 'Bp16', 3: 'Bp17' },
  S0120: { 0: 'Bp44' }, S0124: { 0: 'Bp52' }, S0128: { 1: 'Bp63', 3: 'Bp65' },
})[sid]?.[page];

function paperBreaks(page, index, owner) {
  if (page.sid === 'S0103' && index === 0) {
    return '<nav class="fli-choices" aria-label="选择开局" data-pagefind-ignore>' +
      '<a href="#Bp15">战斗开局</a><a href="#Bp16">采集开局</a><a href="#Bp17">制作开局</a></nav>';
  }
  if (owner === 'Bp15' || owner === 'Bp16') {
    return '<p class="fli-join"><a href="#night">完成这条路线，跳到第一晚 →</a></p>';
  }
  return '';
}

function decorateTables($, page) {
  $('table').each((i, element) => {
    const table = $(element);
    const header = table.find('thead th').attr('scope', 'col');
    assert(header.length, page.key + ' 缺表头');
    table.find('tbody tr').each((_, row) => {
      const first = $(row).children('td').first();
      assert.equal($(row).children().length, header.length, page.key + ' 表格缺列');
      first.replaceWith('<th scope="row">' + first.html() + '</th>');
    });
    const label = labelFor(page, i + 1) + '　' + header.toArray().slice(0, 3).map(h => $(h).text()).join('、');
    table.wrap(`<div class="fli-scroll" tabindex="0" role="region" aria-label="${e(label)}"></div>`);
  });
}

export function render(page, input, raw, art) {
  const { sid, key } = page;
  const ch = input.baseline.chapters[sid];
  const lookup = new Map(Object.entries(input.baseline.chapters).map(([k, c]) => [c.file, bySection.get(k)]));
  const sheets = sheetsFor(input, page);
  const end = page.level === '终章折叠';
  const toc = [];
  let nHeading = 0, nFigure = 0;
  const parts = bodyOf(raw).split('<!-- 分页 -->').map((part, i) => {
    const buddy = part.match(/<!-- 人物 (B\d\d) -->/)?.[1];
    const warning = part.match(/<!-- 剧情 (.*?) -->/)?.[1] ??
      (buddy === 'B50' ? '末位魔法师的身份' : part.includes('<!-- 片尾 -->') ? '片尾后的变化' : null);
    const paper = numbered(sid, i);
    const source = part.replace(/<!-- (.*?) -->/g, (_, text) => {
      if (!/^E\d{3}/.test(text)) return '';
      return text.split(' ').map(k => `<span class="fli-landmark" id="${k}" tabindex="-1"></span>`).join('');
    }).trim();
    const html = markdownToHtml(source, { features: { gfm: true, rawHtml: true } }).html;
    const $ = load(html, null, false);
    for (const el of $('*')) {
      if (/^t[dh]$/.test(el.name) && /^text-align: (right|left|center)$/.test(el.attribs.style ?? '')) {
        $(el).attr('data-align', el.attribs.style.split(' ')[1]).removeAttr('style');
      }
      assert(/^(p|span|h[23]|blockquote|b|strong|em|ul|ol|li|img|table|thead|tbody|tr|th|td|a|br)$/.test(el.name) &&
        Object.keys(el.attribs).every(attr => /^(class|id|tabindex|src|alt|title|align|data-align|href|start)$/.test(attr)),
      `${key} 需要复核的原稿标记 ${el.name}`);
    }
    for (const el of $('a')) {
      const rel = path.posix.join(path.posix.dirname(ch.file), decodeURIComponent(el.attribs.href));
      const target = lookup.get(rel);
      assert(target, `${key} 未登记的链接 ${rel}`);
      $(el).attr('href', target.url);
    }
    for (const el of $('img')) {
      const image = ch.assets[nFigure++];
      const alt = el.attribs.alt;
      assert(image && alt.startsWith(image.code.slice(0, 2) + '.' + image.code.slice(2)), key + ' 图号错位');
      const fig = diagram(image, art.get(artName(image)), alt, nFigure === 1 && !end && !warning);
      assert($(el).parent().is('p') && $(el).parent().contents().length === 1, key + ' 原图位置');
      $(el).parent().replaceWith(fig);
    }
    for (const el of $('h2, h3')) {
      const text = $(el).text();
      const shrine = sid === 'S1118' && text.match(/^S(\d{2})\s/)?.[1];
      const anchor = shrine ? 'shrine-' + shrine : sid === 'S0103' && text.startsWith('三路汇合') ? 'night' :
        'read-' + (++nHeading);
      $(el).attr('id', anchor);
      if (el.name === 'h2' && !warning && !end) toc.push([anchor, text]);
    }
    const owner = buddy ?? paper;
    if (owner === 'Bp17') $('h2').first().after('<p class="fli-join"><a href="#night">已完成制作，跳到第一晚 →</a></p>');
    const body = $.html() + (buddy ? sheets(buddy) : sid === 'S1306' && warning ? sheets('B50') : '') + paperBreaks(page, i, owner);
    const block = owner ? `<div class="fli-segment" tabindex="-1" id="${owner}">${body}</div>` : body;
    return warning ? guard(block, warning) : block;
  });
  let area = parts.join('\n') + sheets('end') + references(input.refs.filter(row => row[0] === sid));
  if (end) area = guard(area, page.title);
  const $ = load(area, null, false);
  // The antagonist is also named in the prologue and reference rows. Keep
  // those passages intact, but do not turn them into search previews.
  for (const el of $('p,tr,figcaption')) {
    if ($(el).text().includes('黑暗巨龙')) $(el).attr('data-pagefind-ignore', '');
  }
  decorateTables($, page);
  if (page.part === '12') {
    for (const el of $('tbody th[scope=row]')) {
      const q = $(el).text().trim().match(/^(Q\d{3})\s/);
      if (!q || $('#' + q[1]).length || $(el).closest('.fli-spoiler').length) continue;
      $(el).parent().attr({id:q[1],tabindex:'-1'});
      $(el).wrapInner('<a href="' + hub + 'library/?t=D23&c=-10&q=' + q[1] + '&from=' + sid + '"></a>');
    }
  }
  if (sid === 'S1505') {
    const ids = new Set(input.review.map(r => r[0]));
    for (const node of $('th[scope=row],td')) {
      const id = $(node).text().trim();
      if (ids.has(id)) $(node).html(`<a href="#${id}">${id}</a>`);
    }
    toc.push(['item-review', '九条物品记录考证']);
    $.root().append(items(input.review, input.reviewText));
  }
  if (sid === 'S1118') {
    $('#shrine-02').after(`<p>${linkTo('04.03', '查看劳拉的技能与装备 →', 'B01')}</p>`);
  }
  if (sid === 'S0403') {
    $('#B01 h2').first().after(`<p>${linkTo('11.18', '查看悲伤神祠的路线图 →', 'shrine-02')}</p>`);
  }
  const named = related[key] ?? [];
  const more = named.length ? '<nav class="fli-more" data-pagefind-ignore aria-label="相关章节"><strong>接着读</strong>' +
    named.map(args => linkTo(...args)).join('') + '</nav>' : '';
  const body = `<div class="fli-reader" data-fli="${key}">\n${$.html()}${more}\n</div>`.replace(/\n\s*\n/g, '\n');
  return { body, toc };
}
