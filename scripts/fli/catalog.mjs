import assert from 'node:assert/strict';
import path from 'node:path';
import { parse } from 'yaml';
import { read, root } from '../guides/files.mjs';
import { validateRelations } from '../validate-content.mjs';

export const defaultSource = path.resolve(root, '../../games/Fantasy Life i The Girl Who Steals Time');
export const sourceRoot = (env = process.env) => {
  const source = env.FLI_GUIDE_SOURCE ?? defaultSource;
  assert(source.trim(), 'FLI_GUIDE_SOURCE 不能为空');
  return path.resolve(source);
};
export const local = name => new URL(name, import.meta.url);
export const edition = JSON.parse(read(local('edition.json')));
export const id = edition.game;
export const game = parse(read(local('game.yaml')));
export const hub = '/games/' + id + '/';
export const gameFile = 'src/content/games/' + id + '.yaml';
export const pageFile = page => 'src/content/docs' + page.url.slice(0, -1) + '.md';
export const assets = '/guides/fli/';
export const sampleGroup = new Map(Object.entries(edition.samples)
  .flatMap(([name, list]) => list.map(key => [key, name])));
export const tsv = text => text.trimEnd().split('\n').slice(1).map(row => row.split('\t'));

export function parseRoutes(source, config = game) {
  const files = new Set(), ids = new Set();
  const pages = tsv(source).map(([key, file, order, title, level, ...extra], index) => {
    const msg = `routes.tsv 第 ${index + 2} 行 ${key} / ${file}`;
    assert(!extra.length && /^\d\d\.\d\d$/.test(key) && !ids.has(key), msg + ' 节号无效或重复');
    assert(/^[a-z0-9-]+\/[a-z0-9-]+$/.test(file) && !files.has(file), msg + ' 路径无效或重复');
    assert(+order === (index + 1) * 10 && title && ['常规', '局部折叠', '终章折叠'].includes(level), msg);
    const part = key.slice(0, 2);
    const group = config.guideGroups[+part];
    assert(group?.id === file.split('/')[0] && group.label.startsWith(part + '　'), msg + ' 目录归属有误');
    files.add(file);
    ids.add(key);
    return { key, file, order: +order, title, level, part, section: group.label.slice(3),
      sid: 'S' + key.replace('.', ''), url: hub + 'guide/' + file + '/', sample: sampleGroup.get(key) };
  });
  assert.equal(pages.length, 235);
  assert.equal(new Set(pages.map(p => p.part)).size, 16);
  assert.equal(config.guideGroups.length, 16);
  assert.equal(config.guideEntry, pages[0].url);
  assert.deepEqual(pages.map(p => p.key), [...ids].sort(), '请按原书顺序登记');
  validateRelations({ games: [{ id, data: config }], tools: [], links: [],
    docs: pages.map(p => ({ id: p.url.slice(1, -1), data: {
      gameId: id, draft: false, description: p.title, sidebar: { order: p.order },
    } })) });
  return pages;
}
export const pages = parseRoutes(read(local('routes.tsv')));
export const samples = pages.filter(p => p.sample);
assert.equal(samples.length, 18);
export const bySection = new Map(pages.map(p => [p.sid, p]));
