import assert from 'node:assert/strict';
import path from 'node:path';
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { load } from 'cheerio';
import { browserTest, fits } from './guide-browser.mjs';
import { siteUrl } from '../scripts/site-url.mjs';
import { read, root, digest } from '../scripts/guides/files.mjs';
import { id, hub, pages, assets } from '../scripts/fli/catalog.mjs';
import { tools, toolHome } from '../src/lib/fli/routes.mjs';
import { manifestPath, verifyManifest } from '../scripts/fli/compile.mjs';
import { asTsv } from '../src/lib/fli/shared.mjs';

const project = process.env.GUIDE_PROJECT || root;
const dist = path.resolve(project, 'dist');
const site = siteUrl();
const origin = site && new URL(site).origin;
const relative = (p) => p.split(path.sep).join('/');
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => {
    const file = path.join(f.parentPath, f.name);
    return { file, key: relative(path.relative(dist, file)), bytes: statSync(file).size };
  });
const largest = files.sort((a, b) => b.bytes - a.bytes)[0];
assert(largest.bytes < 25 * 1024 * 1024, largest.key);
let bytes = 0,
  handbook = 0,
  count = 0;
for (const { file, key, bytes: size } of files) {
  bytes += size;
  const ours = key.startsWith(hub.slice(1)) || key.startsWith(assets.slice(1));
  if (ours) {
    handbook += size;
    count++;
  }
  assert(!/\.(zip|pdf|7z|tar|mdx?|log)$/i.test(key) || !ours, key);
  const bad =
    /FLiPrivateNote_7102|SYNTHETIC_TEST|game-workshop-devel|工作资料[\\/]|分阶段任务清单\.md|Web集成方案[\\/]|[a-z]:[\\/]+(?:users|project)[\\/]|file:\/\/\/[A-Za-z]:/i;
  assert(!bad.test(readFileSync(file, 'utf8')), key + ' 含本机路径或测试记录');
}
console.log(
  'dist',
  files.length,
  '个文件',
  bytes,
  '字节，最大',
  largest.key,
  largest.bytes,
  '字节。专区与本作静态目录',
  count,
  '个文件',
  handbook,
  '字节。'
);
const pageUrls = [
  ...new Set([hub, ...pages.map((x) => x.url), ...tools.map(([key]) => toolHome(key).split('?')[0])]),
];
assert.equal(pageUrls.length, 244);
const pageKeys = new Set(pageUrls.map((url) => url.slice(1) + 'index.html'));
assert.deepEqual(
  new Set(files.filter((f) => f.key.startsWith(hub.slice(1)) && f.key.endsWith('.html')).map((x) => x.key)),
  pageKeys
);
const printed = path.join(dist, 'sitemap-0.xml');
if (origin) assert(existsSync(printed), '缺少站点地图');
if (existsSync(printed)) {
  const sitemap = load(read(printed), { xml: true });
  const listed = sitemap('url > loc')
    .toArray()
    .map((el) => new URL(sitemap(el).text()))
    .filter((u) => u.pathname.startsWith(hub));
  assert.deepEqual(listed.map((u) => u.pathname).sort(), pageUrls.slice().sort());
  if (origin) assert(listed.every((u) => u.origin === origin));
}
for (const url of pageUrls) {
  const $ = load(read(path.join(dist, url, 'index.html')));
  if (origin) assert.equal($('link[rel=canonical]').attr('href'), origin + url, url);
  for (const a of $('a[href]')) {
    const href = a.attribs.href;
    if (href.startsWith(hub)) assert(pageUrls.includes(href.split(/[?#]/)[0]), href);
  }
}
const manifest = verifyManifest(JSON.parse(read(path.join(project, manifestPath))));
for (const [source, hash] of Object.entries(manifest.files))
  if (source.startsWith('public/')) {
    const file = path.join(dist, source.slice(7));
    assert.equal(digest(readFileSync(file)), hash, source);
  }
const { tables } = JSON.parse(read(path.join(project, 'src/data/fli/tables.json')));
for (const { code } of tables) {
  const t = JSON.parse(read(path.join(dist, assets, 'data', code + '.json')));
  const actual = readFileSync(path.join(dist, assets, 'download', code + '.tsv'), 'utf8');
  assert.equal(actual, asTsv([t.hd, ...t.rows]), code);
}
console.log('244 个公开页面、规范路径、静态资源摘要和 222 份无脚本附表通过。');

await browserTest(async (open) => {
  const page = await open([390, 844]);
  const route = pages.find((x) => x.key === '02.04').url;
  await page.goto(route, { waitUntil: 'networkidle' });
  const entry = await page.evaluate(() => {
    const resources = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
    return resources.map((r) => ({ path: new URL(r.name).pathname, bytes: r.encodedBodySize }));
  });
  assert(
    entry.every(
      (r) =>
        !r.path.startsWith('/guides/fli/data/') &&
        !r.path.startsWith('/guides/fli/find/') &&
        !r.path.startsWith('/pagefind/') &&
        !/\.(pdf|zip)$/.test(r.path)
    )
  );
  console.log(
    '02.04 首屏',
    entry.length,
    '次请求，未压缩响应体',
    entry.reduce((n, x) => n + x.bytes, 0),
    '字节。'
  );
  const visit = async (width, theme) => {
    const p = await open([width, 850], { colorScheme: theme });
    for (const [slug] of tools) {
      await p.goto(toolHome(slug));
      await p.locator('.folio section').first().waitFor();
      await p.waitForFunction(() => !document.querySelector('.folio [aria-busy=true]'));
      await p.locator('.folio select').first().waitFor();
      assert.equal(await p.locator('.folio-alert').count(), 0, slug);
      await fits(p);
      const missing = await p
        .locator('.folio')
        .evaluate((root) =>
          [...root.querySelectorAll('select,input,textarea')]
            .filter((e) => !e.labels?.length && !e.getAttribute('aria-label'))
            .map((e) => e.id)
        );
      assert.deepEqual(missing, [], slug);
    }
    await p.close();
  };
  await visit(320, 'light');
  await visit(820, 'dark');
  const index = await page.evaluate(async (game) => {
    const api = await import('/pagefind/pagefind.js');
    const { results } = await api.search(null, { filters: { game } });
    const urls = await Promise.all(results.map(async (r) => (await r.data()).url));
    const privateText = await api.search('"FLiPrivateNote_7102"');
    return { urls, hits: privateText.results.length };
  }, id);
  assert.deepEqual(index.urls.sort(), [hub, ...pages.map((p) => p.url)].sort());
  assert.equal(index.hits, 0);
  console.log('工具窄屏与深色布局、表单名称、Pagefind 236 个入口及个人内容隔离通过。');
}, project);

const previousGames = [
  ['13-sentinels-aegis-rim', '鞍部'],
  ['octopath-traveler-0', '猎人'],
  ['fire-emblem-engage', '刻印'],
  ['fire-emblem-three-houses', '希尔凡'],
  ['rune-factory-guardians-of-azuma', '伊吕波'],
  ['trails-in-the-sky-1st-chapter', '约修亚'],
];
await browserTest(async (open) => {
  const p = await open();
  await p.goto('/');
  const results = await p.evaluate(async (entries) => {
    const api = await import('/pagefind/pagefind.js');
    return Promise.all(
      entries.map(async ([game, word]) => {
        const { results } = await api.search(word, { filters: { game } });
        return results[0] ? (await results[0].data()).url : '';
      })
    );
  }, previousGames);
  for (const [i, [game, term]] of previousGames.entries()) {
    const start = '/games/' + game + '/';
    assert(results[i].startsWith(start), term + ' 返回了其他游戏的页面');
    await p.goto(start);
    await p.locator('main h1').first().waitFor();
    const link = results[i];
    assert.equal((await p.goto(link)).status(), 200);
    await p.locator('main h1').waitFor();
    await fits(p);
  }
  console.log('原有六个专区的首页、Pagefind 本作结果与阅读页通过。');
}, project);
