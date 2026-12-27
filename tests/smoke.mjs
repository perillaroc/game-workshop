import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { preview } from 'astro';
import { chromium } from 'playwright';
import { testValidation } from './validation.mjs';

const project = process.argv[2];
await testValidation(project);
const server = await preview({ root: project, server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const options = {};
  if (process.env.CHROMIUM_PATH) options.executablePath = process.env.CHROMIUM_PATH;
  else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge';
  browser = await chromium.launch(options);
  const origin = 'http://127.0.0.1:' + server.port;
  const page = await browser.newPage({ baseURL: origin, viewport: { width: 1280, height: 850 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const games = {
    'tide-atlas': ['first-chart', 'survey/harbor', 'survey/return'],
    'ember-relay': ['departure', 'trail/lanterns', 'trail/handover'],
  };
  const gameDirectories = readdirSync(path.join(project, 'dist/games'), { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.deepEqual(gameDirectories, Object.keys(games).sort(), 'Unexpected game pages in the demo');
  assert(!existsSync(path.join(project, 'dist/guides/fli')), 'Production resources in the demo');
  const chapter = (id, name) => '/games/' + id + '/guide/' + name + '/';
  for (const [id, names] of Object.entries(games)) {
    const zone = '/games/' + id + '/';
    await page.goto('/');
    await page.locator('main a[href="' + zone + '"]').first().click();
    await page.getByRole('link', { name: '开始阅读' }).click();
    for (const [n, name] of names.entries()) {
      await page.waitForURL(url => url.pathname === chapter(id, name), { waitUntil: 'domcontentloaded' });
      const sidebar = page.locator('#starlight__sidebar');
      await sidebar.locator('[aria-current="page"]').waitFor({ state: 'attached' });
      const entries = await sidebar.locator('a[href*="/guide/"]').evaluateAll(links => links.map(a => a.pathname));
      assert.deepEqual(entries, names.map(item => chapter(id, item)));
      assert.equal(await sidebar.locator('[aria-current="page"]').getAttribute('href'), chapter(id, name));
      const pagination = page.locator('.pagination-links a');
      const expected = [names[n - 1], names[n + 1]].filter(Boolean).map(item => chapter(id, item));
      assert.deepEqual(await pagination.evaluateAll(links => links.map(a => a.pathname)), expected);
      if (names[n + 1]) await pagination.last().click();
    }
    assert.equal((await page.request.get(zone + 'guide/unpublished/')).status(), 404);
  }
  console.log('Home, both game zones, sidebars, pagination and draft exclusion passed.');

  async function openSearch(url) {
    await page.goto(url);
    await page.getByRole('button', { name: '搜索', exact: true }).click();
    return page.getByRole('dialog');
  }
  async function expectHits(term, urls) {
    const field = page.getByRole('searchbox', { name: '搜索关键词' });
    await field.fill(term);
    const state = urls.length ? '找到 ' + urls.length + ' 条结果' : '没有找到匹配的结果。';
    await page.getByRole('status').filter({ hasText: state }).waitFor();
    const links = await page.locator('dialog .page-result').evaluateAll(items => items.map(a => a.pathname).sort());
    assert.deepEqual(links, [...urls].sort(), term);
  }
  const tide = chapter('tide-atlas', 'survey/harbor');
  const ember = chapter('ember-relay', 'trail/lanterns');
  for (const url of ['/', '/games/tide-atlas/', '/tools/tide-ruler/', tide]) {
    await page.goto(url);
    const notice = page.locator('footer .license-notice[data-pagefind-ignore]');
    assert.ok(await notice.isVisible(), 'Missing license notice on ' + url);
    assert.equal(await notice.getByRole('link', { name: 'MIT 许可证' }).getAttribute('href'), 'https://opensource.org/license/mit');
  }
  await page.locator('footer').getByRole('link', { name: '许可范围' }).click();
  await page.waitForURL('/about/#license');
  assert.equal(await page.locator('#license').textContent(), '许可范围');
  console.log('MIT license notices and scope link passed.');

  const themeButton = page.getByRole('button', { name: '深色模式', exact: true });
  async function expectTheme(theme) {
    await page.locator('html[data-theme="' + theme + '"]').waitFor({ state: 'attached' });
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), theme);
    assert.equal(await page.getByRole('combobox', { name: '选择主题', includeHidden: true }).count(), 0);
    assert.equal(await page.getByText('跟随系统', { exact: true }).count(), 0);
    assert.equal(await themeButton.getAttribute('aria-pressed'), String(theme === 'dark'));
    assert.equal(await themeButton.getAttribute('title'), theme === 'dark' ? '切换到浅色模式' : '切换到深色模式');
    const icon = theme === 'dark' ? 'sun' : 'moon';
    assert(await themeButton.locator('svg:visible').evaluate((svg, name) => svg.classList.contains(name), icon));
  }
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expectTheme('dark');
  const background = () => page.locator('body').evaluate(body => getComputedStyle(body).backgroundColor);
  const dark = await background();
  await page.emulateMedia({ colorScheme: 'light' });
  await expectTheme('light');
  assert.notEqual(await background(), dark);
  await themeButton.click();
  await expectTheme('dark');
  assert.equal(await background(), dark);
  await page.reload();
  await expectTheme('dark');
  await page.goto(tide);
  await expectTheme('dark');
  await themeButton.press('Space');
  await expectTheme('light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectTheme('dark');
  await themeButton.click();
  await expectTheme('light');
  await page.goto('/tools/tide-ruler/');
  await expectTheme('light');
  await themeButton.click();
  await expectTheme('dark');
  await page.goto('/games/tide-atlas/');
  await expectTheme('dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expectTheme('light');
  console.log('System theme changes, manual overrides and shared portal and guide preferences passed.');

  await openSearch(tide);
  assert.ok(await page.getByRole('radio', { name: '本游戏' }).isChecked());
  await expectHits('信标', [tide]);
  await page.getByRole('radio', { name: '全站' }).check();
  await expectHits('信标', [tide, ember]);
  await expectHits('drydockdraft', []);
  await expectHits('foldledger', ['/tools/route-notebook/']);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '搜索');
  await openSearch('/games/ember-relay/');
  await expectHits('tidemarker', []);
  await expectHits('foldledger', ['/tools/route-notebook/']);
  await openSearch('/games/tide-atlas/');
  await expectHits('tidemarker', ['/tools/tide-ruler/']);
  await expectHits('foldledger', ['/tools/route-notebook/']);
  await openSearch('/');
  await expectHits('信标', [tide, ember]);
  await page.locator('dialog li a').first().click();
  await page.waitForURL(url => [tide, ember].includes(url.pathname));
  console.log('Chinese full-text search, scope switching, shared tools and keyboard navigation passed.');

  await page.setViewportSize({ width: 390, height: 844 });
  for (const url of ['/', '/games/tide-atlas/', tide]) {
    await page.goto(url);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow on ' + url);
  }
  await themeButton.click();
  await expectTheme('dark');
  await page.locator('button[popovertarget="starlight__sidebar"]').click();
  assert.ok(await page.locator('#starlight__sidebar a[aria-current="page"]').isVisible());
  assert.equal(await themeButton.count(), 1);
  await page.goto('/');
  await expectTheme('dark');
  assert.equal((await page.request.get('/a-missing-chapter/')).status(), 404);
  assert.deepEqual(errors, []);
  console.log('Mobile layout, deep URLs and 404 passed.');
} finally {
  if (browser) await browser.close();
  await server.stop();
}
