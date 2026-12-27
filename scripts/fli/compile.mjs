import assert from 'node:assert/strict';
import { load } from 'cheerio';
import { stringify } from 'yaml';
import { digest, read } from '../guides/files.mjs';
import { assets, edition, game, gameFile, id, pageFile, samples, sourceRoot } from './catalog.mjs';
import { cover, differences, inventory, loadBaseline, readImage, sourcePath } from './inventory.mjs';
import { artName, render } from './render.mjs';
import { summaries } from './reading.mjs';

const baseline = loadBaseline();
const prefix = 'src/data/fli/';
export const manifestPath = prefix + 'manifest.json';
const docName = p => prefix + 'guide/' + p.file + '.md';
const imageName = name => prefix + 'art/' + name;
export const overlay = new Map([[prefix + 'game.yaml', gameFile]]);
for (const page of samples) {
  overlay.set(docName(page), pageFile(page));
  for (const img of baseline.chapters[page.sid].assets) {
    const name = artName(img);
    overlay.set(imageName(name), 'public' + assets + name);
  }
}
overlay.set(imageName('voyage.svg'), 'public' + assets + 'voyage.svg');
export const managed = new Set([...overlay.keys(), manifestPath]);

// Keep the preview portable. No absolute paths, offline HTML or unpublished
// manuscripts are copied into the snapshot.
export function loadSamples(root = sourceRoot()) {
  const input = inventory(root);
  const changes = differences(baseline, input.baseline);
  assert(!changes.length, '请先核对原稿变化并更新输入基线\n' + changes.join('\n'));
  const art = new Map(), texts = new Map();
  const addArt = (name, relative, hash) => {
    const data = readImage(root, relative);
    assert.equal(digest(data), hash, '读取期间图片有变化 ' + relative);
    art.set(name, data);
  };
  for (const page of samples) {
    const ch = input.baseline.chapters[page.sid];
    const text = read(sourcePath(root, ch.file));
    assert.equal(digest(text), ch.sha256, '读取期间正文有变化 ' + ch.file);
    texts.set(page.sid, text);
    for (const image of ch.assets) addArt(artName(image), image.path, image.sha256);
  }
  addArt('voyage.svg', cover, baseline.hashes[cover]);
  return { input, art, texts };
}

export function frontmatter(p) {
  const data = {
    title: p.title, description: summaries[p.key], gameId: id, draft: false,
    gameVersion: edition.platform + ' · ' + edition.language + ' · ' + edition.version,
    sidebar: { order: p.order, label: p.key + '　' + p.title },
    handbook: { title: p.title, section: p.section, anchor: p.sid.toLowerCase() },
  };
  assert(data.description, '请填写无剧透摘要 ' + p.key);
  return '---\n# 由书稿生成，更新方法见 scripts/fli/README.md。\n' + stringify(data, { lineWidth: 0 }) + '---\n\n';
}

function verifyPage(page, result, art, targets, links) {
  const { body, toc } = result;
  const ch = baseline.chapters[page.sid];
  const $ = load(body, null, false);
  const total = selector => $(selector).length;
  const check = (selector, count) => assert.equal(total(selector), count, page.key + ' ' + selector);
  check('h1,script,iframe,object,embed,form,button', 0);
  check('.fli-scroll table', ch.tables);
  check('figure img[alt]', ch.assets.length);
  check('.fli-refs a', ch.references);
  check('.fli-sheet', ch.entries);
  check('.fli-spoiler', ch.spoilers);
  check('.fli-spoiler [id]', 0);
  check('details[open]', 0);
  const ids = new Set([page.sid.toLowerCase()]);
  for (const el of $('[id]')) {
    const key = el.attribs.id;
    assert(!ids.has(key), page.key + ' 锚点重复 ' + key);
    ids.add(key);
  }
  for (const key of ch.anchors) assert(ids.has(key), page.key + ' 锚点缺失 ' + key);
  for (const key of ch.guarded.filter(k => k !== page.sid.toLowerCase())) {
    check('#' + key + '.fli-gate', 1);
    check(`.fli-spoiler [data-landing="${key}"]`, 1);
  }
  for (const [anchor] of toc) check('h2#' + anchor, 1);
  for (const el of $('img')) {
    const { src, alt, width, height } = el.attribs;
    assert(src.startsWith(assets) && art.has(src.slice(assets.length)) && alt && +width && +height, page.key + ' 图片 ' + src);
  }
  for (const el of $('a')) {
    const href = el.attribs.href;
    assert(href && !href.includes('\\') && !href.includes('file:'), page.key + ' 非网页链接');
    if (href.startsWith('https://')) continue;
    if (href.startsWith(assets)) assert(art.has(href.slice(assets.length)), href);
    else links.push([page.url, href]);
  }
  targets.set(page.url, ids);
  $('[data-pagefind-ignore]').remove();
  assert(!/尤利娅|黑暗巨龙|破坏时间齿轮/.test($.text() + JSON.stringify(toc) + summaries[page.key]), page.key + ' 公开摘要含剧透');
  assert(!/file:\/\/|[A-Za-z]:\\|工作资料\/|data:image\/|\.md\)/.test(body), page.key + ' 泄露本地输入');
}

const seal = object => ({ ...object, integrity: digest(JSON.stringify(object)) });
export function verifyManifest(manifest, updating = false) {
  const { integrity, ...payload } = manifest;
  assert.equal(seal(payload).integrity, integrity, '幻想生活ｉ快照摘要错误');
  assert(manifest.gameId === id && manifest.schema === 1 && manifest.kind === 'pilot', '未知样章快照');
  const names = Object.keys(manifest.files);
  assert(names.length === overlay.size && names.every(file => overlay.has(file)),
    '生成路径发生变化，请复核迁移清单，旧文件已保留');
  if (!updating) {
    assert.equal(manifest.inputs, digest(JSON.stringify(baseline)), '输入已更新，请重新导入样章');
    assert.deepEqual(manifest.pages.map(p => p.url), samples.map(p => p.url), '样章目录有变化');
    assert.deepEqual(manifest.pages.map(p => p.key), samples.map(p => p.key), '样章节次有变化');
  }
  return manifest;
}

export function compile({ input, texts, art }) {
  const result = new Map(), links = [], targets = new Map(), entries = [];
  const config = { ...game, cover: assets + 'voyage.svg',
    summary: '从第一份职业执照出发，找伙伴、盖房子、布置岛屿。Switch 2 简中单人攻略，五卷精选 18 节试读。' };
  result.set(prefix + 'game.yaml', '# 仅供隔离试读。\n' + stringify(config, { lineWidth: 0 }));
  for (const [name, value] of art) result.set(imageName(name), value);
  for (const page of samples) {
    const { key, sid, url } = page;
    const output = render(page, input, texts.get(sid), art);
    verifyPage(page, output, art, targets, links);
    result.set(docName(page), frontmatter(page) + output.body + '\n');
    entries.push({ key, url, volume: baseline.chapters[sid].volume, toc: output.toc, deferred: output.deferred });
  }
  for (const [url, link] of links) {
    const [dest, hash] = link.split('#');
    const target = targets.get(dest || url);
    assert(target && (!hash || target.has(hash)), `链接没有对应样章或落点 ${url} → ${link}`);
  }
  const files = Object.fromEntries([...result].map(([name, content]) => [name, digest(content)]));
  const sampleKeys = new Map(samples.map(p => [p.sid, p.key]));
  const walks = [...new Set(input.visits.map(row => row[1]))].map(label => {
    const visits = input.visits.filter(row => row[1] === label);
    const keys = new Set(visits.map(row => sampleKeys.get(row[4])).filter(Boolean));
    return { label, keys: [...keys] };
  });
  const manifest = seal({ schema: 1, kind: 'pilot', gameId: id, version: edition.version,
    inputs: digest(JSON.stringify(baseline)), pages: entries, walks, files });
  verifyManifest(manifest);
  result.set(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  return result;
}
