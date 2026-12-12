import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { areas, cast, guide, sentinelId } from '../src/lib/sentinels.mjs';
import { read, root, digest } from '../scripts/guides/files.mjs';
import { compileSentinels, syncSentinels } from '../scripts/guides/sentinels.mjs';
import { activate, browserTest, fits } from './guide-browser.mjs';

const hub = '/games/' + sentinelId + '/';
const itinerary = guide + 'itinerary/';
const snapshot = 'src/data/sentinels-guide.json';
const book = JSON.parse(read(snapshot));
assert.equal(book.pages.length, 30);
const pages = new Set();
const anchors = new Set();
const links = [];
let folds = 0;
for (const { file, sha256LF } of book.pages) {
  assert.equal(digest(read(path.join('src/content/docs', guide, file))), sha256LF);
  const url = guide + file.replace(/(\/index)?\.mdx$/, '/');
  pages.add(url);
  const $ = load(read(path.join('dist', url, 'index.html')));
  assert.equal($('main h1').length, 1, url);
  assert.equal($('meta[data-pagefind-filter]').attr('content'), sentinelId);
  assert.equal($('main details[open]').length, 0);
  folds += $('main details').length;
  for (const el of $('.handbook-heading[id], .sl-markdown-content a[id], .sentinel-record[id]')) {
    const key = $(el).attr('id');
    assert(!anchors.has(key), key);
    anchors.add(key);
  }
  for (const a of $('.sl-markdown-content a[href]:not(.sl-anchor-link)')) {
    const dest = new URL($(a).attr('href'), 'https://test.local' + url);
    if (dest.origin === 'https://test.local') links.push(dest);
  }
}
assert.equal(folds, 98);
assert.equal([...anchors].filter(a => a.startsWith('rem-')).length, 98);
assert.equal([...anchors].filter(a => /^wave-\d/.test(a)).length, 30);
assert.equal([...anchors].filter(a => /^file-\d/.test(a)).length, 250);
assert.equal([...anchors].filter(a => /^event-\d/.test(a)).length, 315);
assert.equal(anchors.size, 771 + 4); // plus four machine generation headings
assert.equal(links.length, 2426);
for (const link of links) assert(pages.has(link.pathname) && anchors.has(link.hash.slice(1)), link.href);

// Recover all chapters without the original .md. Use a scratch catalog with no other games.
const base = mkdtempSync(path.join(root, '.workshop-demo/sentinels-test-'));
try {
  mkdirSync(path.join(base, 'src/content/games'), { recursive: true });
  mkdirSync(path.join(base, 'src/data'));
  writeFileSync(path.join(base, 'src/content/games', sentinelId + '.yaml'), read('src/content/games/' + sentinelId + '.yaml'));
  writeFileSync(path.join(base, snapshot), read(snapshot));
  const sync = () => syncSentinels({ base, env: {} });
  assert.equal(sync(), undefined);
  for (const page of book.pages) assert.equal(read(path.join(base, 'src/content/docs', guide, page.file)), page.text);
  const first = path.join(base, 'src/content/docs', guide, book.pages[0].file);
  writeFileSync(first, '手动修改');
  assert.throws(sync, /生成页被手改/);
  assert.equal(read(first), '手动修改');
  assert.throws(() => compileSentinels('<a id="home"></a>\n\n# test\n\n<a id="home"></a>\n\n# duplicate'), /重复锚点/);
} finally {
  rmSync(base, { recursive: true, force: true, maxRetries: 3 });
}

await browserTest(async open => {
  const area = guide + 'destruction/area-1/#wave-1-02';
  const file = guide + 'analysis/files/#file-226';
  for (const size of [[375, 812], [820, 1024], [1366, 900]]) {
    const page = await open(size, { colorScheme: size[0] === 820 ? 'dark' : 'light' });
    await page.goto('/games/');
    await activate(page.locator('a.game-card[href="' + hub + '"]'));
    await fits(page);
    assert.equal(await page.locator('.person').count(), cast.length);
    assert.equal(await page.locator('.wave').count(), areas.length * 10);
    assert.equal(await page.locator('#guide-index a').count(), pages.size);
    const first = page.locator('.dusk nav a').first();
    assert.equal(await first.innerText(), '推荐游玩顺序');
    assert.equal(await first.getAttribute('href'), itinerary);
    assert.equal(await page.locator('#guide-index a').first().getAttribute('href'), itinerary);
    assert(await first.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
    await activate(first);
    await fits(page);
    const order = page.locator('.sl-markdown-content');
    assert.equal(await order.locator('details').count(), 0);
    assert.equal(await order.locator('h2').count(), 5);
    assert.match(await order.locator('p').first().innerText(), /七场教学.*1-1.*1-5.*南 03.*南 02/);
    assert(await order.locator('p').first().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
    await activate(order.locator('a[href="#order-2-5"]'));
    await activate(order.locator('a[href$="#rem-minami-04"]'));
    assert(page.url().endsWith('remembrance/minami/#rem-minami-04'));
    await activate(page.locator('.handbook-heading a[href="' + itinerary + '"]'));
    assert(page.url().endsWith(itinerary));
    await page.goto(hub);
    if (size[0] < 840) await activate(page.locator('.mobile-shortcuts a[href="#archive"]'));
    const form = page.locator('form[data-sentinel-lookup]');
    const field = form.getByRole('textbox');
    await field.fill('250');
    assert(!(await field.evaluate(input => input.checkValidity())));
    await field.fill('226');
    await activate(form.getByRole('button'));
    await page.waitForURL('**' + file);
    await fits(page);
    const record = page.locator('#file-226:target');
    await record.waitFor();
    assert(await record.evaluate(el => el.getBoundingClientRect().top > 60 && el.getBoundingClientRect().top < innerHeight));
    assert.match(await record.innerText(), /冬坂出击/);
    await activate(record.locator('a'));
    assert(page.url().endsWith(area));
    await fits(page);
    await activate(page.locator('main a[href$="#rem-amiguchi-02"]').first());
    const details = page.locator('main details').nth(1);
    assert(!(await details.evaluate(d => d.open)));
    await activate(details.locator('summary'));
    assert.match(await details.innerText(), /连廊/);
    await activate(page.locator('main a[href$="#wave-1-02"]').first());
    await activate(page.locator('main a[href$="#file-226"]').last());
    assert(page.url().endsWith(file));
    await form.getByRole('combobox').selectOption('event');
    await field.fill('0');
    assert(!(await field.evaluate(input => input.checkValidity())));
    await field.fill('7');
    await activate(form.getByRole('button'));
    await page.waitForURL('**/analysis/events/#event-007');
    await field.fill('315');
    await activate(form.getByRole('button'));
    await page.waitForURL('**/analysis/events/#event-315');
    assert.match(await page.locator('#event-315:target').innerText(), /通关存档/);
    await fits(page);
    await page.goto(hub);
    await activate(page.locator('.machine[aria-label^="网口愁"]'));
    assert(page.url().endsWith('pilots/generation-4/#pilot-amiguchi'));
    await fits(page);
    await page.close();
  }

  const page = await open();
  await page.goto(guide + 'remembrance/#itinerary');
  await page.waitForURL('**' + itinerary);
  await page.goto(guide + 'introduction/#start');
  assert.equal(await page.locator('#start:target').count(), 1);
  await page.goto('/');
  await activate(page.locator('a.game-card[href="' + hub + '"]'));
  const indexed = await page.evaluate(async game => {
    const index = await import('/pagefind/pagefind.js');
    const { results } = await index.search(null, { filters: { game } });
    return Promise.all(results.map(async result => (await result.data()).url));
  }, sentinelId);
  assert.deepEqual(new Set(indexed), new Set([hub, ...pages]));
  await activate(page.locator('workshop-search .trigger'));
  await page.getByRole('searchbox').fill('网口愁');
  const result = page.locator('workshop-search li').filter({ has: page.locator('a.page-result[href*="/remembrance/amiguchi/"]') }).first();
  await result.locator('summary').first().waitFor();
  assert(!(await result.locator('p').isVisible()));
  await result.locator('summary').first().click();
  assert(await result.locator('p').isVisible());
  await result.locator('a.page-result').click();
  await page.waitForURL('**/remembrance/amiguchi/');
});
console.log('十三机兵防卫圈：30 篇攻略、推荐顺序与旧书签、快照恢复、全书跳转、三档尺寸下的查询与站内搜索通过。');
