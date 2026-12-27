import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { load } from 'cheerio';
import { preview } from 'astro';
import { chromium } from 'playwright';
import { readOctopathData } from '../scripts/guides/files.mjs';

const read = relative => readFileSync(new URL('../' + relative, import.meta.url), 'utf8');
const data = JSON.parse(read('src/data/octopath-handbook.json'));
const baseline = readOctopathData('url-baseline.json');
const hub = '/games/octopath-traveler-0/';
const html = route => load(read('dist' + route + 'index.html'));
const items = (selection, attribute) => selection.toArray().map(item => item.attribs[attribute]);
const $hub = html(hub);
assert.deepEqual(items($hub('#party-stages .stages a'), 'href'), data.stages.map(s => s.href));
assert.deepEqual(items($hub('companion-lookup li a'), 'href'), data.companions.map(c => c.href.split('#')[0]));
for (const index of ['protagonist/', 'appendix/equipment/', 'appendix/masteries/']) {
  assert.equal($hub('.quick-panels a[href="' + hub + 'guide/' + index + '"]').length, 1);
}

for (const stage of data.stages) {
  const $ = html(stage.href);
  const route = 'src/content/docs' + stage.href.slice(0, -1);
  assert.ok(data.managedPages.includes(stage.href));
  assert.ok(existsSync(new URL('../' + route + '.mdx', import.meta.url)));
  assert.ok(!existsSync(new URL('../' + route + '.md', import.meta.url)));
  const { headingAnchors, contentAnchors } = baseline.pages[stage.href];
  for (const id of [...headingAnchors, ...contentAnchors]) {
    assert.equal($('main [id="' + id + '"]').length, 1, stage.number + ' 书签 ' + id);
  }
  const choices = [...new Set(stage.groups.flatMap(group => group.entries.map(e => e.number)))];
  const stageFormations = data.formations.filter(formation => formation.stage === stage.number);
  const sidebar = $('#starlight__sidebar');
  assert.deepEqual(items(sidebar.find('[data-stage-formation]'), 'href'), stageFormations.map(f => f.href));
  const members = stageFormations.flatMap(f => f.columns.flat()).filter(Boolean);
  assert.deepEqual(items(sidebar.find('[data-stage-member]'), 'href'), [...new Set(members.map(member => member.href))]);
  assert.equal(sidebar.find('a[href="' + hub + '#guide-index"]').length, 1);
  assert.deepEqual(items($('a[data-choice]'), 'data-choice'), choices);
  assert.deepEqual(items($('.compact-picker option'), 'value'), choices);
  assert.deepEqual(items($('[data-stage-panel]'), 'data-stage-panel').sort(), [...choices].sort());
  for (const number of choices) {
    const section = data.sections[number];
    const panel = $('[data-stage-panel="' + number + '"]');
    assert.equal($('a[data-choice="' + number + '"]').attr('href'), '#' + section.href.split('#')[1]);
    if (section.type === 'note') {
      assert.equal(panel.find('.formation').length, 0);
      assert.match(panel.find('details:not([open]) summary').text(), /剧透/);
      continue;
    }
    const f = data.formations.find(f => f.number === number);
    const board = panel.find('.formation[data-formation="' + f.id + '"]');
    assert.equal(board.prev().attr('class'), 'stage-condition', number);
    const kits = board.next('.team-build');
    assert.equal((kits.length ? kits : board).next().attr('class'), 'stage-tactics', number);
    if (number === '1.7.3') {
      const tactics = panel.find('.stage-tactics');
      assert.equal(tactics.find('table').length, 1);
      assert.match(tactics.find('details:not([open]) > summary').text(), /收尾提示.*剧透/);
      assert.match(tactics.find('details:not([open])').text(), /盾突然升至 99/);
      assert.doesNotMatch(tactics.clone().find('details').remove().end().text(), /盾突然升至 99/);
    }
    if (number === '1.8.1') {
      assert.match(panel.find('details:not([open]) > summary[id$="-替补与拆列"]').text(), /含试炼后剧情/);
    }
    if (kits.length) assert.equal(kits.find('.seat').length, f.columns.flat().filter(Boolean).length);
    assert.ok(board.nextAll('details').length, number);
    assert.equal(board.find('li').length, 4, number);
    for (const [i, pair] of f.columns.entries()) {
      const seats = board.find('li').eq(i).find('dd');
      assert.equal(seats.length, 2);
      for (const [j, member] of pair.entries()) {
        assert.equal(seats.eq(j).text(), member?.name ?? '空位', number);
        const link = seats.eq(j).find('a');
        const href = link.attr('data-profile');
        if (kits.length && member) {
          const target = '#kit-' + number.replaceAll('.', '-') + '-' + member.identity;
          assert.equal(link.attr('href'), target);
          assert.equal(kits.find(target).closest('details').attr('data-seat'), member.identity);
        } else assert.equal(link.attr('href'), href);
        if (member && data.companions.some(actor => actor.identity === member.identity)) {
          const target = new URL(href, 'https://guide.invalid');
          assert.equal(target.search, '?formation=' + f.id, number);
          assert.equal(target.pathname + target.hash, member.href, number);
        } else assert.equal(href, member?.href, number);
      }
    }
    for (const href of [...f.details, ...f.loadouts]) {
      const id = href.split('#')[1];
      assert.ok(panel.find('details [id="' + id + '"], details a[href="' + href + '"], details a[href="#' + id + '"]').length, number + ' ' + href);
    }
  }
  const citations = new Set(items($('main a[href^="http"]'), 'href').map(href => new URL(href).href));
  for (const section of Object.values(data.sections).filter(s => s.stage === stage.number || s.number === stage.number)) {
    for (const match of section.markdown.matchAll(/\]\((https?:\/\/[^\s)]+)\)/g)) {
      assert.ok(citations.has(new URL(match[1]).href), section.number + ' 出处 ' + match[1]);
    }
  }
}
console.log('专区入口、八个阶段的旧书签、36 套站位、详解与原稿出处通过。');

const server = await preview({ server: { host: '127.0.0.1', port: 0 } });
const origin = 'http://127.0.0.1:' + server.port;
let browser;
try {
  const options = {};
  if (process.env.CHROMIUM_PATH) options.executablePath = process.env.CHROMIUM_PATH;
  else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge';
  browser = await chromium.launch(options);
  const context = await browser.newContext({ baseURL: origin, viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const route = number => data.stages.find(s => s.number === number).href;
  const active = page.locator('[data-stage-panel]:visible');
  const choice = number => page.locator('a[data-choice="' + number + '"]');
  async function open(url) {
    await page.goto(url);
    await page.locator('stage-guide[data-ready]').waitFor({ state: 'attached' });
  }
  async function selected(number) {
    await page.locator('stage-guide[data-ready] [data-stage-panel="' + number + '"]:visible').waitFor();
    assert.equal(await active.count(), 1);
    assert.equal(await choice(number).getAttribute('aria-current'), 'true');
    assert.equal(await page.locator('.compact-picker').inputValue(), number);
  }
  async function fits() {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url());
  }

  await page.goto(hub);
  const search = page.getByRole('searchbox', { name: '按名字查同伴' });
  for (const actor of data.companions) {
    await search.fill(actor.name);
    assert.ok(await page.locator('companion-lookup').getByRole('link', { name: actor.name, exact: true }).isVisible());
  }
  for (const stage of data.stages) {
    await page.goto(hub);
    await page.locator('#party-stages a[href="' + stage.href + '"]').click();
    await page.locator('stage-guide[data-ready]').waitFor({ state: 'attached' });
    for (const number of await page.locator('a[data-choice]').evaluateAll(a => a.map(link => link.dataset.choice))) {
      await choice(number).click();
      await selected(number);
      assert.equal(new URL(page.url()).hash, '#' + data.sections[number].href.split('#')[1]);
      if (data.sections[number].type === 'note') {
        const fold = active.locator('details');
        assert.ok(!await fold.evaluate(el => el.open));
        await fold.locator('summary').click();
        assert.ok(await fold.evaluate(el => el.open));
      }
    }
  }
  await open(route('1.5'));
  const groups = page.locator('.choices .group');
  assert.deepEqual(await groups.locator('.group-label').allTextContents(), ['只推一路', '多线伙伴到齐', '竞技场前后', '实战与取剑']);
  assert.deepEqual(await groups.evaluateAll(rows => rows.map(row => row.querySelectorAll('a').length)), [3, 2, 2, 2]);
  await choice('1.5.4').click();
  await choice('1.5.5').click();
  await page.getByRole('button', { name: '复制所选链接' }).click();
  await page.getByRole('status').filter({ hasText: '链接已复制' }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), page.url());
  await page.goBack();
  await selected('1.5.4');
  await page.goForward();
  await selected('1.5.5');

  for (const [suffix, number] of [['#section-1-2-3-4', '1.2.3'], ['#chapter_P08', '1.2.2']]) {
    await open(route('1.2') + suffix);
    await selected(number);
    assert.ok(await page.locator(suffix).evaluate(el => el.closest('details').open));
  }
  await open(hub + 'guide/teams/pair-08/');
  await selected('1.2.2');
  assert.ok(await page.locator('#section-1-2-2-1').evaluate(el => el.closest('details').open));

  await open(route('1.7') + '#section-1-7-4');
  const pairs = active.locator('details').filter({ has: page.getByText('搭档详解', { exact: true }) });
  await pairs.locator('summary').click();
  await pairs.locator('a[href="' + route('1.5') + '#section-1-5-4-2"]').click();
  await selected('1.5.4');
  assert.ok(await page.locator('#section-1-5-4-2').evaluate(el => el.closest('details').open));

  for (const [width, height, columns] of [[320, 740, 2], [390, 844, 2], [768, 1024, 4], [820, 1180, 4], [1024, 768, 4], [1440, 900, 4]]) {
    await page.setViewportSize({ width, height });
    await page.goto(hub);
    await fits();
    await open(route('1.1'));
    const board = active.locator('.formation');
    assert.equal(await board.getByText('空位').count(), 4);
    assert.equal(await board.locator('ol').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), columns);
    await fits();
    await open(route('1.2'));
    for (const [i, number] of ['1.2.1', '1.2.2', '1.2.3'].entries()) {
      await choice(number).click();
      assert.equal(await active.locator('.formation dd a').count(), 6 + i);
      await fits();
    }
    if (width === 390) {
      await active.locator('.formation').getByRole('link', { name: '斯蒂娅' }).click();
      if (await active.locator('.team-build').count()) await active.locator('#kit-1-2-3-c02 .full-training').click();
      assert.equal(new URL(page.url()).pathname + new URL(page.url()).hash, data.companions.find(c => c.name === '斯蒂娅').href);
    }
    await open(route('1.5'));
    if (columns === 2) {
      await page.locator('.compact-picker').selectOption('1.5.9');
      await selected('1.5.9');
    }
    await fits();
  }
  const plain = await browser.newPage({ javaScriptEnabled: false, baseURL: origin });
  await plain.goto(route('1.5'));
  assert.equal(await plain.locator('a[data-choice]:visible').count(), 9);
  assert.equal(await plain.locator('[data-stage-panel]:visible').count(), 9);
  assert.deepEqual(errors, []);
  console.log('35 名同伴查询、36 套阵容切换、剧情折叠、复制与历史导航、旧入口及六个视口通过。');
} finally {
  if (browser) await browser.close();
  await server.stop();
}
