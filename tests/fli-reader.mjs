import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import path from 'node:path';
import { load } from 'cheerio';
import { read, root } from '../scripts/guides/files.mjs';
import { assets, game, hub, id, pages, samples } from '../scripts/fli/catalog.mjs';
import { loadBaseline } from '../scripts/fli/inventory.mjs';
import { manifestPath } from '../scripts/fli/compile.mjs';
import { browserTest, fits } from './guide-browser.mjs';

const preview = process.env.GUIDE_PROJECT || root;
const dist = path.join(preview, 'dist');
const manifest = JSON.parse(read(path.join(root, manifestPath)));
const baseline = loadBaseline();
const href = key => pages.find(p => p.key === key).url;
const html = (url, output = dist) => load(read(path.join(output, url, 'index.html')));
const urls = pages.map(p => p.url);
const shots = process.env.FLI_SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
async function capture(p, file) {
  if (shots) await p.screenshot({ path: path.join(shots, file + '.png') });
}
assert(existsSync(path.join(dist, hub, 'index.html')), '请先运行 pnpm fli:build');
const gameDirectory = path.join(root, 'src/content/games');
const expectedHubs = readdirSync(gameDirectory).filter(name => /\.ya?ml$/.test(name))
  .filter(name => parse(read(path.join(gameDirectory, name))).published)
  .map(name => '/games/' + path.parse(name).name + '/').sort();
for (const url of ['/', '/games/']) {
  const $ = html(url);
  assert.equal($(`.game-card a[href="${hub}"]`).length, 1);
  assert.equal($(`.game-card .card-start[href="${game.guideEntry}"]`).length, 1);
  const hubs = $('.game-card').toArray().map(card => $(card).attr('href') ?? $(card).find('h3 a').attr('href'));
  assert.deepEqual(hubs.sort(), expectedHubs, url + ' 游戏目录与发布清单不符');
}
const home = html(hub);
if (existsSync(path.join(dist, 'sitemap-0.xml'))) {
  const sitemap = load(read(path.join(dist, 'sitemap-0.xml')), { xml: true });
  const listed = sitemap('url > loc').toArray().map(el => new URL(sitemap(el).text()).pathname);
  assert.deepEqual(listed.filter(link => link === hub || link.startsWith(hub + 'guide/')).sort(), [hub, ...urls].sort());
}
assert.equal(home('h1').length, 1);
assert.equal(home('.fli-volume').length, 5);
assert.equal(home('#routes details').length, 6);
assert.deepEqual(home('#guide-index a[href^="/games/"]').toArray().map(a => a.attribs.href), urls);
for (const key of ['guide-index', 'reading', 'tools', 'routes',
  ...Array.from({ length: 16 }, (_, i) => 'part-' + String(i).padStart(2, '0'))]) {
  assert.equal(home('#' + key).length, 1, key);
}
for (const [i, route] of manifest.walks.entries()) {
  const links = home('#routes details').eq(i).find('a[href^="/games/"]').toArray().map(a => a.attribs.href);
  assert.deepEqual(links, route.stages.flatMap(s => s.keys.map(href)));
}
assert.equal(home('#routes li').length, 60);
assert.equal(home('#routes a[href^="/games/"]').length, 624);
let anchors = 0;
const illustrations = new Set([home('.fli-cover img').attr('src')]);
for (const [i, p] of pages.entries()) {
  const ch = baseline.chapters[p.sid];
  const $ = html(p.url);
  assert.equal($('h1').length, 1);
  assert.equal($('.fli-reader').attr('data-fli'), p.key);
  assert.equal($('.fli-head').attr('id'), p.sid.toLowerCase());
  assert.equal($('.pagination-links a[rel=prev]').attr('href'), urls[i - 1]);
  assert.equal($('.pagination-links a[rel=next]').attr('href'), urls[i + 1]);
  assert.deepEqual($('.sidebar-content a[href*="/guide/"]').toArray().map(a => a.attribs.href), urls);
  assert.equal($('.sidebar-content a[href$="#guide-index"]').length, 1);
  assert.equal($('.fli-reader figure img').length, ch.assets.length);
  for (const img of $('.fli-art img')) {
    assert(img.attribs.src.startsWith(assets) && img.attribs.alt && img.attribs.width && img.attribs.height);
    assert.equal($(img).parent().attr('href'), img.attribs.src);
    illustrations.add(img.attribs.src);
  }
  assert.equal($('.fli-reader .fli-scroll[role=region][tabindex="0"][aria-label] table').length, ch.tables + (p.sid === 'S1505' ? 6 : 0));
  assert.equal($('.fli-sheet').length, ch.entries);
  assert.equal($('.fli-sheet a.fli-open').length, ch.entries);
  assert.equal($('.fli-refs a').length, ch.references);
  assert.equal($('.fli-spoiler').length, ch.spoilers);
  assert.equal($('.fli-spoiler [id],.fli-spoiler[open]').length, 0);
  assert.equal($('.fli-reader [src^="data:"], .fli-reader [href$=".md"]').length, 0);
  assert.equal($('.fli-citation').length, 0);
  for (const key of ch.anchors) {
    assert.equal($('#' + key).length, 1, p.key + ' #' + key);
    anchors++;
  }
}
console.log('五卷、235 节书序、六路 624 次到达、' + anchors + ' 个章节落点核对通过。');

async function indexed(page) {
  await page.goto(hub);
  assert.equal(illustrations.size, 386);
  const broken = await page.evaluate(async paths => {
    const failures = [];
    for (const src of paths) {
      const img = new Image();
      img.src = src;
      try {
        await img.decode();
        if (!img.naturalWidth || !img.naturalHeight) failures.push(src);
      } catch { failures.push(src); }
    }
    return failures;
  }, [...illustrations]);
  assert.deepEqual(broken, []);
  console.log('封面及 385 幅插图均可解码。');
  const scope = await page.evaluate(async game => {
    const index = await import('/pagefind/pagefind.js');
    const { results } = await index.search(null, { filters: { game } });
    return Promise.all(results.map(async item => {
      const result = await item.data();
      return { url: result.url, leak: /尤利娅|黑暗巨龙|破坏时间齿轮/.test(JSON.stringify(result)) };
    }));
  }, id);
  assert.deepEqual(scope.map(x => x.url).sort(), [hub, ...urls].sort());
  assert.deepEqual(scope.filter(x => x.leak), []);
  await page.locator('workshop-search .trigger').click();
  const query = page.getByLabel('搜索关键词');
  await query.fill('劳拉');
  const hit = page.locator('workshop-search .results a[href*="/buddies/paladins/"]').first();
  await hit.waitFor();
  await hit.click();
  await page.waitForURL('**/buddies/paladins/**');
  console.log('Pagefind 本作范围 236 页，搜索“劳拉”可到人物篇，受保护的人名与结局未被索引。');
}

async function layout(open, width, height, scale = 1) {
  const p = await open([width, height], { deviceScaleFactor: scale, hasTouch: width < 600 });
  for (const url of [hub, ...(width === 390 || process.env.FLI_ALL_LAYOUTS ? urls : samples.map(p => p.url))]) {
    await p.goto(url);
    await fits(p);
    const issues = await p.evaluate(() => {
      const issues = [];
      for (const el of document.querySelectorAll('.fli-reader figure, .fli-scroll, .fli-more, .fli-hub, .fli-head, .fli-cover, .fli-volume a')) {
        const rect = el.getBoundingClientRect();
        if (rect.width && (rect.left < -1 || rect.right > innerWidth + 1)) issues.push(el.className);
      }
      return issues;
    });
    assert.deepEqual(issues, [], width + ' ' + url);
    if (url === hub && [1440, 390].includes(width)) await capture(p, 'hub-' + width);
    if (url === href('07.10') && width === 1440) await capture(p, 'island');
  }
  await p.close();
  console.log(width + ' × ' + height + '，像素比 ' + scale + '，目录与正文无页面横向溢出。');
}

async function belowBar(p, locator) {
  const value = await locator.evaluate(el => {
    const y = el.getBoundingClientRect().top;
    const edge = document.querySelector('header.header')?.getBoundingClientRect().bottom ?? 0;
    return { y, edge, height: innerHeight };
  });
  assert(value.y >= value.edge - 1 && value.y < value.height - 5, p.url() + ' ' + JSON.stringify(value));
}

async function follow(p, key, hash = '') {
  await p.goto(href(key) + hash);
  await p.evaluate(() => document.fonts.ready.then(() => true));
  await fits(p);
}
async function gates(open, javascript) {
  const p = await open([390, 844], { javaScriptEnabled: javascript });
  for (const [key, target] of [['01.28', 'E149'], ['04.06', 'B50']]) {
    const url = href(key) + '#' + target;
    const hide = async () => {
      const block = p.locator('.fli-spoiler');
      await block.locator(':scope > summary').waitFor();
      assert.equal(await block.evaluate(d => d.open), false, url);
      await belowBar(p, block.locator(':scope > summary'));
      assert.equal(await p.locator('[data-landing="' + target + '"]').isVisible(), false);
    };
    await follow(p, key, '#' + target);
    await hide();
    if (javascript) {
      await p.waitForFunction(() => document.activeElement?.matches('.fli-spoiler > summary'));
      if (key === '01.28') await capture(p, 'spoiler');
    } else await p.locator('.fli-spoiler > summary').focus();
    await p.keyboard.press('Enter');
    await p.locator('.fli-spoiler[open]').waitFor();
    if (javascript) {
      await p.waitForFunction(id => document.activeElement?.getAttribute('data-landing') === id, target);
      await belowBar(p, p.locator('[data-landing="' + target + '"]'));
    }
    await p.reload();
    await hide();
    await p.goto(hub);
    await p.goBack();
    await hide();
    if (javascript) {
      await p.locator('.fli-spoiler > summary').click();
      await p.locator('.fli-spoiler[open]').waitFor();
      await p.goto(hub);
      await p.goBack();
      await hide();
    }
  }
  await follow(p, '01.03');
  for (const fragment of ['Bp15', 'Bp16', 'Bp17']) {
    await p.locator('.fli-choices a[href="#' + fragment + '"]').click();
    await p.waitForURL('**/#' + fragment);
    await belowBar(p, p.locator('#' + fragment));
    await p.locator('#' + fragment + ' a[href="#night"]').click();
    await p.waitForURL('**/#night');
    await belowBar(p, p.locator('#night'));
  }
  if (!javascript) {
    await follow(p, '07.10');
    const figure = p.locator('a.fli-art').first();
    const path = await figure.getAttribute('href');
    assert(path.startsWith(assets));
    await figure.click();
    await p.waitForURL('**' + path);
    assert.equal(await p.locator('svg').count(), 1);
    await p.goBack();
    const sources = p.locator('.fli-refs');
    await sources.locator('summary').click();
    assert(await sources.locator('a').first().isVisible());
    await p.locator('.fli-head nav a[href$="#guide-index"]').click();
    await p.locator('#guide-index').waitFor();
    await p.locator('#routes summary').first().click();
    assert(await p.locator('#routes details[open] a').first().isVisible());
  }
  await p.close();
  console.log((javascript ? '启用' : '禁用') + '脚本，三路汇合、剧透直达、刷新、后退均正常。');
}

async function interact(p, mobile) {
  await follow(p, '07.10');
  const art = p.locator('a.fli-art').first();
  const dialog = p.locator('dialog.fli-viewer');
  const preview = dialog.locator('img');
  if (mobile) await art.tap();
  else { await art.focus(); await p.keyboard.press('Enter'); }
  await dialog.waitFor();
  const width = () => preview.evaluate(el => el.getBoundingClientRect().width);
  const fitted = await width();
  assert(fitted > 150);
  assert(await dialog.evaluate(el => el.matches(':modal')));
  if (!mobile) await capture(p, 'diagram');
  await dialog.locator('[data-change=in]').click();
  assert(await width() > fitted);
  await dialog.locator('[data-change=fit]').click();
  assert(Math.abs(await width() - fitted) < 2);
  if (mobile) await dialog.getByRole('button', { name: '关闭' }).tap();
  else await p.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  if (!mobile) assert(await art.evaluate(el => el === document.activeElement));
  assert(await art.evaluate(el => el.getBoundingClientRect().bottom > 0 && el.getBoundingClientRect().top < innerHeight));

  await follow(p, '04.03', '#B01');
  await belowBar(p, p.locator('#B01'));
  await p.locator('#B01 a[href$="#shrine-02"]').first().click();
  await p.waitForURL('**/shrines/#shrine-02');
  await belowBar(p, p.locator('#shrine-02'));
  const pathTable = p.locator('#shrine-02 ~ .fli-scroll').first();
  if (mobile) assert(await pathTable.evaluate(el => el.scrollWidth === el.clientWidth), '神祠短表应完整显示');
  if (mobile) await capture(p, 'shrine');
  await p.locator('#shrine-02 + p a[href$="#B01"]').click();
  await p.waitForURL('**/paladins/#B01');
  await p.locator('#B01 .fli-sheet summary').first().focus();
  await p.keyboard.press('Space');
  assert(await p.locator('#B01 .fli-sheet[open] li').first().isVisible());
  await follow(p, '05.04');
  await p.locator('.fli-more a[href$="#B15"]').click();
  await p.waitForURL('**/paladins/#B15');
  assert.match(await p.locator('#B15 h2').innerText(), /希尔达/);

  for (const key of ['P35-1523', 'P40-0098']) {
    await follow(p, '15.05', '#' + key);
    const item = p.locator('#' + key);
    await p.locator('#' + key + '[open]').waitFor();
    assert.match(await item.locator('summary').innerText(), /女神广场/);
    assert(await item.locator('a').count() >= 2);
    await belowBar(p, item);
  }
  if (mobile) {
    await follow(p, '05.04');
    const scroll = p.locator('.fli-scroll').first();
    await scroll.focus();
    assert(await scroll.evaluate(el => el.scrollWidth > el.clientWidth));
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => document.querySelector('.fli-scroll').scrollLeft > 0);
    assert.equal(await p.evaluate(() => scrollX), 0);
    await fits(p);
  } else {
    // Complement the narrow reflow viewport with real 2× visual zoom.
    await follow(p, '07.10');
    const session = await p.context().newCDPSession(p);
    await session.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
    assert.equal(await p.evaluate(() => visualViewport.scale), 2);
    await fits(p);
    await session.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
    await session.detach();
  }
}

await browserTest(async open => {
  const desktop = await open([1440, 900]);
  await indexed(desktop);
  await interact(desktop, false);
  await desktop.close();
  const mobile = await open([390, 844], { colorScheme: 'dark' });
  await interact(mobile, true);
  await mobile.close();
  console.log('桌面键盘和手机触控，放大与返回、人物与神祠互查、首领队、同名物号和长表通过。');
  await gates(open, true);
  await gates(open, false);
  for (const size of [[320, 640], [390, 844], [820, 1180], [1440, 900], [720, 450, 2]]) await layout(open, ...size);
}, preview);
