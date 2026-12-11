import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { preview } from 'astro';
import { chromium } from 'playwright';

const data = JSON.parse(readFileSync(new URL('../src/data/octopath-handbook.json', import.meta.url)));
const hub = '/games/octopath-traveler-0/';
const stage = hub + 'guide/teams/six-to-eight/';
const seven = stage + '#section-1-2-2';
const eightPair = stage + '#section-1-2-3-4';
const character = hub + 'guide/characters/c10/';
const source = character + '?formation=section-1-2-2#section-5-9';
const screenshots = process.env.OCTOPATH_PREVIEW_DIR;
if (screenshots) await mkdir(screenshots, { recursive: true });

async function capture(page, filename) {
  if (screenshots) await page.screenshot({ path: path.join(screenshots, filename), animations: 'disabled' });
}

async function fits(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url());
}

async function selected(page, number) {
  const panel = page.locator('stage-guide[data-ready] [data-stage-panel="' + number + '"]:visible');
  await panel.waitFor();
  assert.equal(await page.locator('[data-stage-panel]:visible').count(), 1);
  assert.equal(await page.locator('.compact-picker').inputValue(), number);
  const id = 'section-' + number.replaceAll('.', '-');
  assert.equal(await page.locator('#starlight__sidebar [aria-current="location"]').getAttribute('data-stage-formation'), id);
  return panel;
}

async function pairVisible(page, id) {
  const panel = await selected(page, '1.2.3');
  await panel.locator('details[open]').filter({ has: page.locator('[id="' + id + '"]') }).waitFor();
  assert.ok(await page.evaluate(id => {
    const top = document.getElementById(id).getBoundingClientRect().top;
    return top >= (document.querySelector('header.header')?.getBoundingClientRect().bottom ?? 0) && top < innerHeight;
  }, id), page.url());
}

async function activate(locator, touch) {
  if (touch) await locator.tap();
  else { await locator.focus(); await locator.press('Enter'); }
}

const server = await preview({ server: { host: '127.0.0.1', port: 0 } });
const baseURL = 'http://127.0.0.1:' + server.port;
const errors = [];
let browser;
try {
  const options = {};
  if (process.env.CHROMIUM_PATH) options.executablePath = process.env.CHROMIUM_PATH;
  else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge';
  browser = await chromium.launch(options);
  for (const [width, height, columns] of [[360, 800, 2], [768, 1024, 4], [1440, 900, 4]]) {
    const touch = width < 1000;
    const page = await browser.newPage({ baseURL, viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme: 'light' });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(hub);
    await activate(page.locator('#party-stages a[href="' + stage + '"]'), touch);
    await page.locator('stage-guide[data-ready]').waitFor({ state: 'attached' });
    await activate(page.locator('a[data-choice="1.2.2"]'), touch);
    const panel = await selected(page, '1.2.2');
    const board = panel.locator('.formation');
    assert.equal(await board.locator('ol').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), columns);
    assert.deepEqual(await board.locator('li').evaluateAll(items => items.map(li => [...li.querySelectorAll('dt')].map(dt => dt.textContent))), Array(4).fill(['前排', '后排']));
    assert.equal(await page.locator('#starlight__sidebar [data-stage-member="c10"]').getAttribute('href'), source);
    assert.equal(await page.locator('#starlight__sidebar a[href="' + hub + '#guide-index"]').count(), 1);
    await fits(page);
    await activate(board.getByRole('link', { name: '皮乌斯' }), touch);
    await page.waitForURL(baseURL + source);
    const back = page.locator('training-navigation[data-has-source] [data-return]');
    assert.equal(await back.evaluate(link => link.href), baseURL + seven);
    const canonical = new URL(await page.locator('link[rel="canonical"]').getAttribute('href'), page.url());
    assert.equal(canonical.pathname + canonical.search + canonical.hash, character);
    await activate(page.getByRole('navigation', { name: '培养速查' }).getByRole('link', { name: '战斗技能' }), touch);
    if (touch) await page.locator('mobile-starlight-toc .display-current').filter({ hasText: '自有战斗技能' }).waitFor();
    const skill = page.locator('.training-skill').filter({ has: page.getByText('恢复魔法', { exact: true }) });
    const summary = skill.locator('summary');
    if (await skill.evaluate(el => el.open)) await activate(summary, touch);
    await activate(summary, touch);
    assert.match(await skill.innerText(), /12 SP[\s\S]+整排前卫或整排后卫/);
    await summary.evaluate(el => el.scrollIntoView({ block: 'center' }));
    assert.ok(await back.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), '读战技时应能直接操作返回入口 ' + width);
    await fits(page);
    if (width === 360) {
      await page.locator('#section-5-9-3').evaluate(el => el.scrollIntoView({ block: 'start' }));
      await page.locator('mobile-starlight-toc .display-current').filter({ hasText: '自有战斗技能' }).waitFor();
      await capture(page, '05-手机-皮乌斯战技与返回.png');
    }
    await activate(back, touch);
    await page.waitForURL(baseURL + seven);
    await selected(page, '1.2.2');
    if (width === 768) await capture(page, '05-平板-返回七人阵容.png');
    await page.goBack();
    assert.equal(await back.evaluate(link => link.href), baseURL + seven);
    await page.goForward();
    await selected(page, '1.2.2');
    await page.goto(eightPair);
    await pairVisible(page, 'section-1-2-3-4');
    await page.reload();
    await pairVisible(page, 'section-1-2-3-4');
    if (width === 1440) await capture(page, '05-桌面-八人搭档详解.png');
    if (width === 360) {
      await page.locator('button[popovertarget="starlight__sidebar"]').tap();
      await page.locator('#starlight__sidebar [data-stage-formation="section-1-2-2"]').tap();
      await selected(page, '1.2.2');
      assert.ok(!await page.locator('#starlight__sidebar').evaluate(el => el.matches(':popover-open')));
    }
    await page.close();
  }
  console.log('手机、平板、桌面完成七人队 → 皮乌斯战技 → 来源阵容，八人搭档书签刷新可见。');

  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 900 } });
  page.on('pageerror', e => errors.push(e.message));
  for (const query of ['', '?formation=unknown', '?formation=section-1-2-1', '?formation=section-1-2-2&formation=other']) {
    await page.goto(character + query);
    const reverse = page.getByRole('navigation', { name: '培养速查' }).getByRole('link', { name: '阵容与搭档' });
    await reverse.click();
    assert.equal(new URL(page.url()).hash, '#party-index-title');
    assert.equal(await page.locator('.party-index a.party-name[href="' + seven + '"]').count(), 1);
  }
  await page.goto(hub + 'guide/teams/pair-04/');
  await pairVisible(page, 'section-1-2-3-4');
  await page.locator('a[data-choice="1.2.2"]').click();
  await page.goBack();
  await pairVisible(page, 'section-1-2-3-4');
  await page.goForward();
  await selected(page, '1.2.2');

  const indexed = await page.evaluate(async () => {
    const index = await import('/pagefind/pagefind.js');
    const { results } = await index.search(null, { filters: { game: 'octopath-traveler-0' } });
    return Promise.all(results.map(async hit => (await hit.data()).url));
  });
  const expected = [...data.stages, ...data.companions].map(entry => entry.href.split('#')[0]);
  for (const route of expected) assert.deepEqual(indexed.filter(url => new URL(url, baseURL).pathname === route), [route]);

  const search = page.getByRole('dialog');
  const input = search.getByRole('searchbox');
  await page.getByRole('button', { name: '搜索', exact: true }).click();
  assert.ok(await search.getByRole('radio', { name: '本游戏' }).isChecked());
  await input.fill('艾丝蒂尔');
  await search.getByRole('status').filter({ hasText: /找到 \d+ 条结果|没有找到匹配/ }).waitFor();
  for (const href of await search.locator('.page-result').evaluateAll(links => links.map(a => a.pathname))) assert.ok(href.startsWith(hub));
  await search.getByRole('radio', { name: '全站' }).check();
  await search.locator('.page-result[href*="/games/trails-in-the-sky-1st-chapter/"]').first().waitFor();
  await search.getByRole('radio', { name: '本游戏' }).check();
  await input.fill('按需要切换补给与防护');
  const pair = search.locator('li').filter({ has: page.locator('.page-result[href="' + stage + '"]') })
    .getByRole('link', { name: /1\.2\.3\.4.*斯蒂娅／弗恩/ });
  const pairId = decodeURIComponent(new URL(await pair.getAttribute('href'), baseURL).hash.slice(1));
  await pair.click();
  await search.waitFor({ state: 'hidden' });
  await pairVisible(page, pairId);
  await page.goto(source);
  await page.getByRole('button', { name: '搜索', exact: true }).click();
  await input.fill('恢复魔法');
  await search.getByRole('status').filter({ hasText: /找到 \d+ 条结果/ }).waitFor();
  const person = search.locator('li').filter({ has: page.locator('.page-result[href="' + character + '"]') });
  while (!await person.count()) {
    const shown = await search.locator('.page-result').count();
    await search.getByRole('button', { name: '显示更多结果' }).click();
    await search.locator('.page-result').nth(shown).waitFor();
  }
  const healing = person.getByRole('link', { name: '恢复魔法', exact: true });
  await healing.click();
  await page.locator('.training-skill[open] [id="skill-恢复魔法"]').waitFor();
  assert.equal(new URL(page.url()).search, '?formation=section-1-2-2');
  await page.locator('training-navigation [data-return]').click();
  await page.waitForURL(baseURL + seven);
  console.log('八个阶段和 35 名人物各有一个 Pagefind 条目，两个搜索范围、折叠战技和搭档详解跳转通过。');

  await page.setViewportSize({ width: 320, height: 740 });
  const longest = data.formations.reduce((a, b) => a.label.length >= b.label.length ? a : b);
  const actor = data.companions.find(a => a.openingPositions.some(seat => seat.formation === longest.id));
  const [personPath, anchor] = actor.href.split('#');
  await page.goto(personPath + '?formation=' + longest.id + '#' + anchor);
  assert.equal(await page.locator('training-navigation[data-has-source] [data-return]').textContent(), '返回' + longest.label);
  await page.locator('.training-shortcuts a').first().click();
  await page.locator('mobile-starlight-toc .display-current').filter({ hasText: '自有战斗技能' }).waitFor();
  const skillHeading = page.getByRole('heading', { name: /自有战斗技能/ });
  assert.ok(await skillHeading.evaluate(el => el.getBoundingClientRect().top >= document.querySelector('.training-shortcuts').getBoundingClientRect().bottom));
  await fits(page);
  await page.goto(stage + '#section-1-2-3-5');
  await selected(page, '1.2.3');
  const table = page.locator('[data-stage-panel="1.2.3"] details[open] table').first();
  assert.ok(await table.evaluate(el => {
    el.scrollLeft = 80;
    return el.scrollWidth > el.clientWidth && el.scrollLeft > 0;
  }));
  await fits(page);
  const plain = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 360, height: 800 }, hasTouch: true });
  await plain.goto(eightPair);
  assert.equal(await plain.locator('[data-stage-panel]:visible').count(), 3);
  assert.ok(await plain.locator('#section-1-2-3-4').evaluate(el => el.closest('details').open));
  await plain.locator('[data-stage-panel="1.2.2"] .formation').getByRole('link', { name: '皮乌斯' }).tap();
  await plain.locator('.training-shortcuts a[href="#party-index-title"]').tap();
  await plain.locator('.party-index a.party-name[href="' + seven + '"]').tap();
  await plain.waitForURL(baseURL + seven);
  assert.deepEqual(errors, []);
  console.log('来源反查、旧跳转与历史、320 像素表内滚动、关闭 JavaScript 后的书签与往返通过。');
} finally {
  if (browser) await browser.close();
  await server.stop();
}
