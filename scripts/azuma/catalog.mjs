import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export const config = file => readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
export const edition = JSON.parse(config('edition.json'));
export const game = parse(config('game.yaml'));
export const id = edition.gameId;
export const hub = '/games/' + id + '/';
export const guide = hub + 'guide/';
export const v2 = JSON.parse(config('v2-baseline.json'));
export const rows = file => config(file).trimEnd().split('\n').slice(1).map(line => line.split('\t'));
export const legacy = rows('legacy-checks.tsv');
export const routes = rows('routes.tsv').map(([key, file, order, title, level]) => {
  const spoiler = key === 'C1';
  const href = (spoiler ? hub : guide) + file.replace(/\/index$/, '') + '/';
  return { key, file, order: Number(order), title, level, href, spoiler };
});
export const pages = routes.filter(r => !r.spoiler);
export const locationOf = new Map(routes.map(r => [r.key, r]));
export const docFile = r => 'src/content/docs/games/' + id + '/guide/' + r.file + '.md';
export const sections = game.guideGroups.filter(g => !g.id.includes('/'));
