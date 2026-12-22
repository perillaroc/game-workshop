import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
const dataDirectory = (base, id) => path.join(base, 'scripts/guides/data', id);

export function readOctopathData(name, base = root) {
  return JSON.parse(read(path.join(dataDirectory(base, 'octopath-traveler-0'), name)));
}

export const games = {
  sky: { id: 'trails-in-the-sky-1st-chapter', manuscript: 'Trails in the Sky 1st Chapter/空之轨迹1st_角色培养攻略.md' },
  houses: { id: 'fire-emblem-three-houses', manuscript: 'Fire Emblem Three Houses/全角色培养攻略（完整版）.md' },
};

export function locations(key, base = root) {
  if (!Object.hasOwn(games, key)) throw new Error('未知手册 ' + key);
  const { id, manuscript } = games[key];
  const hub = '/games/' + id + '/';
  return {
    key, id, hub, guide: hub + 'guide/',
    source: path.resolve(base, '../../games', manuscript),
    pages: path.join(base, 'src/content/docs', hub, 'guide'),
    archive: dataDirectory(base, id),
    output: path.join(base, '.workshop-demo/guide-inventory', id),
    dist: path.join(base, 'dist', hub),
  };
}

export const normalize = text => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
export const read = file => normalize(readFileSync(file, 'utf8'));
export const digest = text => createHash('sha256').update(text).digest('hex');

// Keep the migration manifests intact for rollback. A reviewed new edition
// pins only changed counts and the two independent hashes of a retained page.
export function reviewedGuide(site) {
  const load = name => JSON.parse(read(path.join(site.archive, name + '.json')));
  const book = load('content-inventory');
  const { files } = load('file-baseline');
  if (site.key === 'houses') {
    const edition = load('edition');
    book.sha256LF = edition.sha256LF;
    book.publishedBuilds = edition.publishedBuilds;
    Object.assign(book.totals, edition.totals);
    for (const { route, anchor, header } of edition.addedTables ?? []) {
      const section = book.pages.find(p => p.route === route)?.sections.find(s => s.anchor === anchor);
      if (!section || !Array.isArray(header) || !header.length) throw new Error('新增表格位置或表头无效 ' + route + '#' + anchor);
      section.tables.push({ header });
    }
    for (const [route, revision] of Object.entries(edition.retained)) {
      const page = book.pages.find(p => p.route === route);
      const file = files.find(f => f.route === route && !f.managed);
      if (!page || !file) throw new Error('修订清单中有未知保留页 ' + route);
      if (edition.headings?.[route]) page.meta.title = edition.headings[route];
      if (edition.headers?.[route]) {
        const tables = page.sections.flatMap(s => s.tables);
        if (tables.length !== edition.headers[route].length) throw new Error('保留页表头修订不完整 ' + route);
        tables.forEach((table,i) => table.header = edition.headers[route][i]);
      }
      page.bodyHash = revision.bodyHash;
      file.sha256LF = revision.sha256LF;
    }
  }
  return { ...book, files };
}
export const pageName = file => file.replaceAll('\\', '/').replace(/(\/index)?\.mdx?$/, '/');
export const anchorPattern = /^<a id="([a-z0-9-]+)"><\/a>$/;
export const cells = line => line.trim().slice(1, -1).split(/(?<!\\)\|/).map(c => c.trim());
