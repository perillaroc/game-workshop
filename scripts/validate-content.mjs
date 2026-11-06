import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { slug } from 'github-slugger';
import { parse as parseYaml } from 'yaml';

const stableId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const markdown = /\.(?:md|mdx|markdown|mdown|mkdn|mkd|mdwn)$/;
const report = (record, message) => { throw new Error(`${record.filePath ?? record.id}: ${message}`); };

function unique(map, key, source, what) {
  if (map.has(key)) report(source, `${what}重复（${key}），另一来源：${map.get(key)}`);
  map.set(key, source.filePath ?? source.id);
}

export function isOverview(filePath) {
  return /(?:^|[\\/])index\.[^.]+$/i.test(filePath ?? '');
}

export function guideDirectory(doc) {
  const root = `games/${doc.data.gameId}/guide`;
  const sourcePath = '/' + (doc.filePath ?? '').replaceAll('\\', '/');
  const prefix = '/' + root + '/';
  const position = sourcePath.indexOf(prefix);
  if (position >= 0) return sourcePath.slice(position + prefix.length).split('/').slice(0, -1).join('/');
  const relative = doc.id.slice(root.length + 1);
  return isOverview(doc.filePath) ? relative : relative.split('/').slice(0, -1).join('/');
}

function checkExternalUrl(value, record) {
  if (!URL.canParse(value)) report(record, `无效网址：${value}`);
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol)) report(record, `入口需要 HTTP(S) 地址：${value}`);
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (/(^|\.)(localhost|test|invalid|example|example\.(org|com|net))$/.test(host) ||
      /^(127\.|0\.0\.0\.0$|\[::1\]$)/.test(host)) {
    report(record, `公开入口使用了本地或测试地址：${value}`);
  }
}

function checkAsset(asset, record, publicRoot) {
  if (typeof asset !== 'string' || !/^\/(?!\/)/.test(asset) || /[?#\\]/.test(asset)) {
    report(record, `本地资源须填写 public 下的站内路径：${asset}`);
  }
  const absolute = path.resolve(publicRoot, '.' + asset);
  const relative = path.relative(publicRoot, absolute);
  if (relative.startsWith('..') || path.isAbsolute(relative) || !existsSync(absolute) || !statSync(absolute).isFile()) {
    report(record, `找不到本地资源：${asset}`);
  }
}

function checkGuide(game, docs) {
  const orders = new Map();
  const groups = new Map();
  for (const group of game.data.guideGroups ?? []) {
    if (!group?.id || group.id.includes('\\') || group.id.split('/').some(part => !part || part === '.' || part === '..') ||
        !group.label?.trim() || !Number.isInteger(group.order)) {
      report(game, 'guideGroups 需要有效的相对目录 id、label 和整数 order');
    }
    if (groups.has(group.id)) report(game, `guideGroups 重复：${group.id}`);
    groups.set(group.id, group);
  }
  const used = new Set();
  for (const doc of docs) {
    const directory = guideDirectory(doc);
    let ancestor = directory;
    while (ancestor && !used.has(ancestor)) {
      const group = groups.get(ancestor);
      if (!group) report(doc, `所属目录未配置 guideGroups：${ancestor}`);
      used.add(ancestor);
      ancestor = ancestor.split('/').slice(0, -1).join('/');
      unique(orders, `${ancestor}#${group.order}`, { filePath: `${game.filePath} (guideGroups.${group.id})` }, '同级顺序');
    }
    if (!isOverview(doc.filePath)) {
      const order = doc.data.sidebar?.order;
      if (!Number.isInteger(order)) report(doc, '已发布普通章节需要整数 sidebar.order');
      unique(orders, `${directory}#${order}`, doc, '同级顺序');
    }
  }
  if (game.data.guideEntry !== undefined && !docs.some(doc => `/${doc.id}/` === game.data.guideEntry)) {
    report(game, `guideEntry 须指向本游戏已发布章节：${game.data.guideEntry}`);
  }
}

/** Shared by the command-line preflight and Astro page generation. */
export function validateRelations({ games, docs, tools, links }, publicRoot = path.resolve('public')) {
  const byId = new Map(games.map(game => [game.id, game]));
  const urls = new Map();
  const indexedEndpoints = new Map();
  const publicGamesWithContent = new Set();
  const gameDocs = new Map();
  for (const game of games) {
    unique(urls, `/games/${game.id}/`, game, '页面地址');
    if (game.data.cover) checkAsset(game.data.cover, game, publicRoot);
  }
  for (const doc of docs) {
    unique(urls, `/${doc.id}/`, doc, '攻略地址');
    const { gameId, draft, description } = doc.data;
    const game = byId.get(gameId);
    if (!game) report(doc, `引用的游戏不存在：${gameId}`);
    const root = `games/${gameId}/guide`;
    if (doc.id !== root && !doc.id.startsWith(root + '/')) report(doc, 'gameId 与攻略目录不匹配');
    if (typeof draft !== 'boolean') report(doc, '每篇攻略须显式填写布尔值 draft');
    if (draft) continue;
    if (!game.data.published) report(doc, `非草稿攻略属于未发布游戏：${gameId}`);
    if (!description?.trim()) report(doc, '已发布攻略需要 description');
    if (doc.data.pagefind === false) report(doc, '公开攻略应纳入站内搜索，请移除 pagefind: false');
    if (doc.data.sidebar?.hidden) report(doc, '公开攻略应进入本游戏目录，请移除 sidebar.hidden');
    if (!gameDocs.has(gameId)) gameDocs.set(gameId, []);
    gameDocs.get(gameId).push(doc);
    publicGamesWithContent.add(gameId);
  }
  for (const item of [...tools, ...links]) {
    const { published, games: ids } = item.data;
    if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) report(item, 'games 需要至少一个不重复的游戏 ID');
    for (const id of ids) {
      const game = byId.get(id);
      if (!game) report(item, `引用的游戏不存在：${id}`);
      if (published && !game.data.published) report(item, `公开记录关联了未发布游戏：${id}`);
      if (published) publicGamesWithContent.add(id);
    }
  }
  for (const tool of tools) {
    unique(urls, `/tools/${tool.id}/`, tool, '页面地址');
    const { delivery, status, published, links: targets = {}, screenshots = [] } = tool.data;
    for (const image of screenshots) checkAsset(image.src, tool, publicRoot);
    if (!published) continue;
    if (!tool.body?.trim()) report(tool, '公开工具缺少说明正文');
    for (const target of Object.values(targets)) checkExternalUrl(target, tool);
    if (status === 'released' || status === 'beta') {
      if (delivery !== 'desktop' && !targets.open) report(tool, 'Web 入口缺少 links.open');
      if (delivery !== 'web' && !targets.releases) report(tool, '桌面下载入口缺少 links.releases');
    }
    for (const target of [targets.open, targets.releases].filter(Boolean)) {
      indexedEndpoints.set(new URL(target).href, tool.filePath);
    }
  }
  for (const link of links.filter(entry => entry.data.published)) {
    checkExternalUrl(link.data.url, link);
    unique(indexedEndpoints, new URL(link.data.url).href, link, '收录入口');
  }
  for (const game of games) {
    if (game.data.published && !publicGamesWithContent.has(game.id)) report(game, '公开游戏至少需要一个可访问的内容入口');
    checkGuide(game, gameDocs.get(game.id) ?? []);
  }
}

function readSources(name, contentRoot) {
  const dir = path.join(contentRoot, name);
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir, { recursive: true, withFileTypes: true });
  const records = [];
  const ids = new Map();
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const filePath = path.join(entry.parentPath, entry.name);
    const relative = path.relative(dir, filePath).split(path.sep).join('/');
    const isDocument = name === 'docs' || name === 'tools';
    const supported = name === 'docs' ? markdown : isDocument ? /\.md$/ : /\.ya?ml$/;
    if (!supported.test(relative)) continue;
    if (name === 'docs' && entry.name.startsWith('_')) continue;
    if (name !== 'docs' && relative.includes('/')) throw new Error(`${filePath}: 记录须放在集合根目录`);
    const stem = relative.replace(/\.[^.]+$/, '');
    if (name !== 'docs' && !stableId.test(stem)) throw new Error(`${filePath}: 文件名须使用稳定小写 ID`);
    let id = stem.split('/').map(part => slug(part)).join('/');
    if (name === 'docs') id = id.replace(/\/index$/, '');
    unique(ids, id, { filePath }, '集合 ID 或路径');
    const source = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    try {
      const frontmatter = isDocument ? /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(source) : undefined;
      if (isDocument && (!frontmatter || frontmatter.index !== 0)) throw new Error('缺少 YAML frontmatter');
      const data = parseYaml(isDocument ? frontmatter[1] : source);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('需要 YAML 对象');
      if ('slug' in data) throw new Error('首版禁止覆盖 slug');
      if (name !== 'docs' && 'id' in data) throw new Error('记录 ID 取自文件名，请移除重复的 id 字段');
      if (name === 'docs' && ('prev' in data || 'next' in data)) {
        throw new Error('翻页由本游戏章节顺序生成，请移除 frontmatter 的 prev/next');
      }
      if (name === 'docs' && (!relative.startsWith(`games/${data.gameId}/guide/`) || !id.split('/').every(Boolean))) {
        throw new Error('gameId 与攻略目录不匹配，或无法生成有效路径');
      }
      records.push({ id, data, filePath, body: isDocument ? source.slice(frontmatter[0].length) : undefined });
    } catch (cause) {
      throw new Error(`${filePath}: ${cause.message}`);
    }
  }
  return records;
}

export function validateSources(contentRoot = path.join('src', 'content'), publicRoot = path.resolve('public')) {
  const catalog = Object.fromEntries(['games', 'docs', 'tools', 'links'].map(key => [key, readSources(key, contentRoot)]));
  validateRelations(catalog, publicRoot);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    validateSources();
    console.log('内容路径、发布状态和引用校验通过。');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
