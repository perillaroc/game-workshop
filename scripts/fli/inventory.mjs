import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { load } from 'cheerio';
import { digest, read } from '../guides/files.mjs';
import { bySection, edition, hub, local, pages, sourceRoot, tsv } from './catalog.mjs';

const work = '工作资料/阶段F/';
const baseFile = local('inputs.json');
const sum = (rows, index) => rows.reduce((n, row) => n + Number(row[index]), 0);
const same = (a, b, note) => assert(JSON.stringify(a) === JSON.stringify(b), note);
export const bodyOf = markdown => markdown.split('\n---\n')[0].split('\n').slice(1).join('\n').trim();

export function sourcePath(root, relative) {
  const filename = path.resolve(root, relative);
  assert(relative && !path.isAbsolute(relative) && filename.startsWith(root + path.sep),
    '原稿路径越界 ' + relative);
  return filename;
}

export function readImage(root, rel) {
  const absolute = sourcePath(root, rel);
  assert(existsSync(absolute), '缺少图稿 ' + rel);
  if (rel.endsWith('.png')) {
    const data = readFileSync(absolute);
    assert.equal(data.readUInt32BE(0), 0x89504e47, 'PNG 图稿无效 ' + rel);
    return data;
  }
  const svg = read(absolute);
  assert(rel.endsWith('.svg') && /<svg\b/.test(svg), 'SVG 图稿无效 ' + rel);
  return svg;
}

function readSheet(root, relative) {
  const file = sourcePath(root, relative);
  const rows = tsv(read(file));
  assert(rows.length && rows.every(row => row.length === rows[0].length), '缺列 ' + relative);
  return rows;
}

// The printed book and the website have separate layouts. Keep only stable source
// landmarks, never the printed page wrappers, inline scripts or embedded images.
function readBook(root) {
  const raw = read(path.join(root, 'index.html'));
  const tag = '<script type="application/json" id="dataset">';
  const start = raw.indexOf(tag);
  assert(start > 0, 'index.html 缺少附表');
  const tables = JSON.parse(raw.slice(start + tag.length, raw.indexOf('</script>', start)));
  const $ = load(raw.slice(0, start).replace(/src="data:image\/[^"]+"/g, 'src=""'));
  const supplement = load(read(path.join(root, '九项物品考证.html')));
  const sheet = readSheet(root, work + '19-逐行关联检查.tsv');
  assert.equal(sheet.length, 222);
  assert.equal(sum(sheet, 2), 61396);
  const index = new Map(sheet.map(row => [row[0], row]));
  assert.equal(index.size, Object.keys(tables).length);
  const counts = {};
  for (const [serial, table] of Object.entries(tables)) {
    const key = 'CDEF'[Math.floor(+serial / 100)] + serial.padStart(2, '0').slice(-2);
    const row = index.get(key);
    assert(row && key === table.origin && row[1] === table.name &&
      Number(row[2]) === table.rows.length && table.rows.every(r => r.length === table.hd.length),
    `附表 ${serial} / ${key} 表号、表名或记录数不符`);
    counts[key] = { serial: +serial, rows: table.rows.length, sha256: digest(JSON.stringify(table)) };
  }
  assert.equal($('article').length, pages.length);
  function indexById(dom) {
    const nodes = new Map();
    for (const el of dom('[id]')) {
      assert(!nodes.has(el.attribs.id), '重复锚点 ' + el.attribs.id);
      nodes.set(el.attribs.id, dom(el));
    }
    return nodes;
  }
  return { $, supplement, tables, audit: sheet, counts, ids: indexById($), reviewIds: indexById(supplement) };
}

export function landmarks({ $, supplement: second, ids, reviewIds }, plan) {
  const result = new Map();
  const targets = new Set();
  const inward = new Map();
  let cross = 0;
  for (const [file, dom] of [['index.html', $], ['九项物品考证.html', second]]) {
    for (const link of dom('a[href^="#"]')) {
      const key = file + link.attribs.href;
      inward.set(key, (inward.get(key) ?? 0) + 1);
    }
  }
  const grouped = Object.fromEntries(pages.map(p => [p.sid, { anchors: [], guarded: [] }]));
  const hubAnchors = { home: '', toc: '#guide-index', how: '#reading', way: '#routes', tools: '#tools' };
  for (const [file, hash, type, owner, url, policy, n] of plan) {
    const key = file + hash;
    assert(!result.has(key) && /^#[A-Za-z0-9-]+$/.test(hash), '锚点重复或格式不符 ' + key);
    const id = hash.slice(1);
    const extra = file === '九项物品考证.html';
    const node = (extra ? reviewIds : ids).get(id);
    assert(node, '锚点缺失 ' + key);
    const section = node.closest('article');
    const current = extra ? 'S1505' : section.attr('id')?.toUpperCase() ?? '专区';
    assert.equal(owner, current, `${key} 应属于 ${current}`);
    assert.equal(Number(n), inward.get(key) ?? 0, key + ' 原页引用次数');
    const hidden = !extra && Boolean(node.closest('details.spoiler').length || section.find('details.endstory').length);
    assert.equal(policy === '先到剧透提示', hidden, key + ' 剧透边界');
    let target;
    if (owner === '专区') {
      const fragment = /^v\d{2}$/.test(id) ? '#part-' + id.slice(1) : hubAnchors[id];
      assert.notEqual(fragment, undefined, key);
      target = hub + fragment;
    } else {
      const anchor = !extra || type === '物号' ? id :
        ['title', 'top'].includes(id) ? 'item-review' : 'item-review-' + id;
      target = bySection.get(owner).url + '#' + anchor;
      const record = grouped[owner];
      if (!record.anchors.includes(anchor)) record.anchors.push(anchor);
      if (hidden) record.guarded.push(anchor);
    }
    assert.equal(url, target, key);
    result.set(key, url);
    targets.add(url);
  }
  for (const key of inward.keys()) assert(result.has(key), '缺少锚点去向 ' + key);
  for (const node of second('a[href^="index.html#"]')) {
    assert(result.has(node.attribs.href), node.attribs.href);
    cross++;
  }
  same([result.size, targets.size, cross, sum(plan, 6)], [869, 868, 16, 3008], '锚点映射或链接数发生变化');
  return grouped;
}

function inputsFor(root, paper, planned, refs, pictures, entries, landmarks, book, planCheck) {
  const { ids, tables } = book;
  const [sid, key, section, title, volume, , , , , , images, citations, file, old] = paper;
  const page = bySection.get(sid);
  assert(page && page.key === key && page.title === title && page.section === section, sid + ' 目录不符');
  const note = sid + ' ' + file;
  const text = read(sourcePath(root, file));
  const body = bodyOf(text);
  const hash = digest(text);
  const doc = ids.get(sid.toLowerCase());
  const heading = text.split('\n')[0].replace(/\s+/g, ' ');
  assert.equal(heading, '# ' + key + ' ' + title, note + ' 大标题不符');
  assert(file.startsWith('正文/' + page.part + '-') && file.endsWith('.md'), note);
  assert.equal(text.split('\n---\n').length, 2, note + ' 资料依据分界');
  assert.equal(doc.attr('data-title'), title, note + ' 离线标题');
  assert.equal(doc.attr('data-vol'), volume, note + ' 分卷');
  assert.equal(doc.find('details.spoiler').length, +planned[15], note + ' 折叠数');
  const level = doc.find('details.endstory').length ? '终章折叠' : +planned[15] ? '局部折叠' : '常规';
  same(planned.slice(0, 17), [key, page.file, String(page.order), title, level, sid, section, paper[5], file,
    old, page.url, images, String(doc.find('table').length), String(entries.length), citations, planned[15],
    page.sample ?? '—'], note + ' 路由、数量或样章不符');
  assert.equal(level, page.level, note);
  if (planCheck) assert.equal(hash, planned[17], note + ' 与规划稿内容不同');

  const figures = [...body.matchAll(/!\[([^\]]+)\]\(([^)]+)\)/g)];
  assert(+images === figures.length && figures.length === pictures.length, note + ' 插图数量不符');
  const assets = pictures.map(([num, owner, , , , , rel, location], i) => {
    const [, caption, raw] = figures[i];
    const code = num.replace('.', '');
    assert(owner === sid && num.startsWith(key) && caption.split('　')[0] === num &&
      location === 'index.html#fig-' + code && landmarks.anchors.includes('fig-' + code), note + ' 图号 ' + num);
    const absolute = sourcePath(root, rel);
    assert.equal(path.resolve(path.dirname(sourcePath(root, file)), decodeURIComponent(raw)), absolute, note + ' ' + rel);
    return { code, path: rel, sha256: digest(readImage(root, rel)) };
  });
  const urls = doc.find('a[href^="https://"]').toArray().map(node => node.attribs.href);
  const sources = text.slice(text.indexOf('\n---\n'));
  assert.equal(urls.length, +citations, note + ' 引用数');
  same(urls, refs.map(r => r[4]), note + ' 出处归属');
  assert.equal([...sources.matchAll(/\]\(https:\/\//g)].length, refs.length, note + ' 引文数量');
  for (const [i, ref] of refs.entries()) {
    assert(ref[0] === sid && +ref[1] === i + 1 && sources.includes('](' + ref[4] + ')'), note + ' 出处 ' + ref[4]);
  }
  const buttons = doc.find('button[data-table]').toArray().map(node => {
    const attrs = node.attribs;
    const table = tables[attrs['data-table']];
    assert(table, note + ' 未知表号 ' + attrs['data-table']);
    return [sid, attrs['data-table'], attrs['data-query'] || '全表', attrs['data-col'] ?? '-1'];
  });
  same(buttons, entries.map(row => row.slice(0, 4)), note + ' 随篇入口或预选项不符');
  const marks = [...body.matchAll(/<!-- (E\d{3}(?: E\d{3})*|人物 B\d{2}) -->/g)]
    .flatMap(m => m[1].replace('人物 ', '').split(' '));
  same(marks, landmarks.anchors.filter(name => /^(E\d{3}|B\d{2})$/.test(name)), note + ' 事件或人物位置不符');
  return { file, volume, sha256: hash, assets, ...landmarks, tables: +planned[12], references: refs.length,
    entries: entries.length, spoilers: +planned[15] };
}

export function inventory(root = sourceRoot(), { planCheck = false } = {}) {
  const book = readBook(root);
  const routing = readSheet(root, 'Web集成方案/章节路由表.tsv');
  const plan = readSheet(root, 'Web集成方案/锚点对照.tsv');
  const marks = landmarks(book, plan);
  const hashes = {};
  const sheet = name => {
    const file = work + name + '.tsv';
    hashes[file] = digest(read(sourcePath(root, file)));
    return readSheet(root, file);
  };
  const volumes = sheet('12-合订页码'), images = sheet('13-全书插图'), refs = sheet('14-全书来源');
  const walks = sheet('15-六路走读'), visits = sheet('16-逐次到达'), entries = sheet('17-全书附表入口');
  const f50 = sheet('数据/50-全书节次与六路阅读记录'), review = sheet('数据/09-候选保留与复查');
  const deliveries = sheet('28-成品清单');
  const reviewText = read(path.join(root, '九项物品考证.md'));
  hashes['九项物品考证.md'] = digest(reviewText);
  hashes[cover] = digest(readImage(root, cover));
  if (planCheck) for (const [file, , , size, expected] of deliveries) {
    const data = readFileSync(sourcePath(root, file));
    assert(data.length === Number(size) && digest(data) === expected, '成品清单不符 ' + file);
  }
  same([volumes.length, f50.length, routing.length, images.length, refs.length, new Set(refs.map(r => r[4])).size,
    entries.length, walks.length, visits.length, review.length, deliveries.length],
  [235, 235, 235, 385, 2001, 775, 1505, 60, 624, 9, 17], '全书总量不符');
  assert.equal(new Set(visits.map(r => r[4])).size, pages.length);
  for (const r of visits) assert(bySection.has(r[4]) && walks.some(w => w[0] === r[0]), '阅读路线 ' + r[0]);
  same(review.map(r => r[0]), marks.S1505.anchors.filter(a => a.startsWith('P')), '九条物号不符');
  const chapters = {};
  for (const [i, page] of pages.entries()) {
    const { sid } = page;
    assert(volumes[i][0] === sid && f50[i][13] === volumes[i][12], sid + ' 节稿路径不符');
    same(f50[i].slice(0, 6), volumes[i].slice(0, 6), sid + ' F50 章节不符');
    const take = (rows, column = 0) => rows.filter(r => r[column] === sid);
    chapters[sid] = inputsFor(root, volumes[i], routing[i], take(refs), take(images, 1),
      take(entries), marks[sid], book, planCheck);
  }
  const files = new Map(Object.entries(chapters).map(([sid, ch]) => [ch.file, sid]));
  const originals = readdirSync(path.join(root, '正文'), { recursive: true })
    .filter(name => name.endsWith('.md')).map(name => '正文/' + name.replaceAll('\\', '/'));
  same(originals.sort(), [...files.keys()].sort(), '正文目录有未登记或缺失的章节');
  for (const [file, sid] of files) {
    const body = bodyOf(read(sourcePath(root, file)));
    for (const [, link] of body.matchAll(/(?<!!)\[[^\]]+\]\(([^)]+)\)/g)) {
      const rel = path.posix.join(path.posix.dirname(file), decodeURIComponent(link));
      assert(files.has(rel), sid + ' 缺少关联章节 ' + rel);
    }
  }
  const baseline = { edition: digest(JSON.stringify(edition)), hashes, chapters, data: book.counts };
  return { baseline, book, audit: book.audit, entries, refs, review, reviewText, plan, visits, walks };
}

export const cover = work + '合订源/归航.svg';
export const loadBaseline = () => JSON.parse(read(baseFile));
export function differences(old, next) {
  const keys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter(key => JSON.stringify(a[key]) !== JSON.stringify(b[key]));
  return [...(old.edition === next.edition ? [] : ['edition.json']),
    ...keys(old.hashes, next.hashes), ...keys(old.chapters, next.chapters).map(sid =>
      sid + ' ' + (next.chapters[sid] ?? old.chapters[sid]).file), ...keys(old.data, next.data)];
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { baseline } = inventory(sourceRoot(), { planCheck: process.argv.includes('--plan') });
  const changes = existsSync(baseFile) ? differences(loadBaseline(), baseline) : ['首次登记'];
  if (changes.length) {
    console.log(changes.join('\n'));
    assert(process.argv.includes('--write'), '请先复核上述差异，更新输入基线需要 --write');
    writeFileSync(baseFile, JSON.stringify(baseline, null, 2) + '\n');
  }
  console.log('幻想生活ｉ · 已核对 235 节、385 幅图、2,001 次引用、222 张附表和 869 条锚点映射。');
}
