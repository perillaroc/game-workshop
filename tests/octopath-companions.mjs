import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { preview } from 'astro';
import { load } from 'cheerio';
import { chromium } from 'playwright';
import { readOctopathData } from '../scripts/guides/files.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const data = JSON.parse(read('src/data/octopath-handbook.json'));
const baseline = readOctopathData('url-baseline.json');
const directory = '/games/octopath-traveler-0/guide/characters/';
const html = route => load(read('dist' + route + 'index.html'));
const attr = (selection, name) => selection.toArray().map(el => el.attribs[name]);
const compact = text => text.replace(/\s+/g, '');
const plain = markdown => compact(markdown.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('**', ''));
const index = html(directory);
const formations = new Map(data.formations.map(f => [f.id, f]));
assert.equal(index('main [id="section-5-0"]').length, 1);
assert.deepEqual(attr(index('.sl-markdown-content a[href*="/characters/c"]'), 'href'), data.companions.map(actor => actor.href));
assert.equal(new Set(data.companions.map(actor => actor.href.split('#')[0])).size, 35);
let skills = 0, seats = 0, reserves = 0;
for (const actor of data.companions) {
  const route = actor.href.split('#')[0];
  const file = 'src/content/docs' + route.slice(0, -1);
  assert.ok(data.managedPages.includes(route) && existsSync(new URL('../' + file + '.mdx', import.meta.url)));
  assert.ok(!existsSync(new URL('../' + file + '.md', import.meta.url)));
  const $ = html(route);
  assert.equal($('main h1').text(), actor.name);
  assert.equal($('#starlight__sidebar a[aria-current="page"]').text().trim(), actor.name + '培养');
  const anchors = baseline.pages[route];
  for (const id of [...anchors.contentAnchors, ...anchors.headingAnchors]) assert.equal($('main [id="' + id + '"]').length, 1, route + id);
  assert.deepEqual($('.manual-decisions dd').toArray().map(el => compact($(el).text())), [plain(actor.when), plain(actor.firstJP)]);
  const skillId = data.sections[actor.training.battleSkills].href.split('#')[1];
  assert.equal($('.training-shortcuts a').first().attr('href'), '#' + skillId);
  assert.equal($('.sl-markdown-content h2').length, Object.keys(actor.training).length);

  const absolute = href => new URL(href, 'https://guide.invalid' + route).href;
  const links = new Set(attr($('main a[href]'), 'href').map(absolute));
  for (const number of [actor.number, ...Object.values(actor.training)]) {
    for (const [, href] of data.sections[number].markdown.matchAll(/\]\(([^\s)]+)\)/g)) {
      assert.ok(links.has(absolute(href)), number + ' ' + href);
    }
  }
  const cards = $('.training-skill');
  assert.equal(cards.length, actor.skills.length);
  assert.equal(new Set(attr(cards.find('summary[id^="skill-"]'), 'id')).size, actor.skills.length);
  for (const [i, skill] of actor.skills.entries()) {
    const card = cards.eq(i);
    const text = compact(card.text());
    assert.equal(card.find('.skill-name').text(), skill.name);
    assert.equal(card.find('summary').attr('data-pagefind-title'), skill.name);
    assert.equal(card.find('.skill-cost').text(), skill.cost.split('，')[0]);
    assert.ok(text.includes(plain(skill.cost)) && text.includes(plain(skill.effect)), actor.name + ' ' + skill.name);
    for (const advice of skill.advice.split('。').filter(Boolean)) assert.ok(text.includes(plain(advice)), actor.name + ' 学习建议 ' + skill.name);
    assert.equal(card.find('.skill-mastery').text(), skill.mastery.canCreate ? '可从本人制作精粹' : '本人不可制作精粹');
    const sources = attr(card.find('a'), 'href').map(absolute);
    for (const source of skill.sources) assert.ok(sources.includes(absolute(source.href)), actor.name + ' 出处 ' + skill.name);
    skills++;
  }

  const groups = $('.party-stage');
  const expected = data.stages.filter(stage => actor.openingPositions.some(seat => formations.get(seat.formation).stage === stage.number));
  assert.deepEqual(attr(groups, 'data-stage'), expected.map(stage => stage.number));
  assert.equal($('.party-index li[data-formation]').length, actor.openingPositions.length);
  assert.ok(compact($('.party-advice').text()).includes(plain(actor.available)), actor.name);
  for (const seat of actor.openingPositions) {
    const f = formations.get(seat.formation);
    const row = groups.filter('[data-stage="' + f.stage + '"]').find('li[data-formation="' + f.id + '"]');
    assert.equal(row.length, 1);
    assert.equal(row.find('.party-name').attr('href'), f.href);
    assert.equal(row.find('.party-name').text(), f.label);
    assert.equal(row.find('.position').text(), ['第一列', '第二列', '第三列', '第四列'][seat.column - 1] + ' · ' + seat.rank);
    const partner = f.columns[seat.column - 1][seat.rank === '前排' ? 1 : 0];
    assert.equal(row.find('.partner').text(), '同列' + (partner?.name ?? '空位'));
    const partnerHref = row.find('.partner a').attr('href');
    if (partner && data.companions.some(actor => actor.identity === partner.identity)) {
      const target = new URL(partnerHref, 'https://guide.invalid');
      assert.equal(target.pathname + target.hash, partner.href);
      assert.equal(target.search, '?formation=' + f.id);
    } else assert.equal(partnerHref, partner?.href);
    assert.equal(row.find('.tactics').attr('href'), f.pairGuides[seat.column - 1] ?? undefined);
    seats++;
  }
  assert.equal($('.party-empty').length, expected.length ? 0 : 1);
  if (!expected.length) {
    assert.ok($('.party-empty').text().includes(actor.name));
    reserves++;
  }
  for (const id of actor.prebattleVariants) {
    const variant = data.variants[id];
    assert.ok(compact($('.party-advice').text()).includes(plain(variant.condition)));
    for (const target of variant.targets) assert.ok($('.party-advice a[href="' + target.href + '"]').length);
  }
}
assert.deepEqual([skills, seats, reserves], [245, 240, 5]);
console.log('35 份培养摘要、210 个小节、245 项战技、240 条同伴开战记录、5 人替补说明及历史书签通过。');

const server = await preview({ server: { host: '127.0.0.1', port: 0 } });
const baseURL = 'http://127.0.0.1:' + server.port;
let browser;
try {
  const options = {};
  if (process.env.CHROMIUM_PATH) options.executablePath = process.env.CHROMIUM_PATH;
  else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge';
  browser = await chromium.launch(options);
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  async function openDetails(details) {
    if (!await details.evaluate(el => el.open)) await details.locator('summary').click();
  }
  const skill = name => page.locator('.training-skill').filter({ has: page.getByText(name, { exact: true }).and(page.locator('.skill-name')) });
  async function fits() {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url());
  }
  await page.goto(directory + '#section-5-0');
  await page.locator('.sl-markdown-content a[href="' + data.companions[0].href + '"]').click();
  await page.getByRole('navigation', { name: '培养速查' }).getByRole('link', { name: '战斗技能' }).click();
  assert.equal(new URL(page.url()).hash, '#section-5-1-3');
  await openDetails(skill('强化传递'));
  assert.match(await skill('强化传递').innerText(), /0 SP[\s\S]+本人不可制作精粹/);

  await page.goto(directory + 'c10/#section_C10_03');
  await openDetails(skill('恢复魔法'));
  assert.match(await skill('恢复魔法').innerText(), /12 SP[\s\S]+整排前卫或整排后卫/);
  const legacy = await page.locator('#section_C10_03').evaluate(el => el.getBoundingClientRect().top);
  assert.ok(legacy >= 0 && legacy < 900, '旧战技书签应滚到战技小节');
  await page.getByRole('navigation', { name: '培养速查' }).getByRole('link', { name: '阵容与搭档' }).click();
  const seven = page.locator('.party-index li[data-formation="section-1-2-2"]');
  await seven.locator('.tactics').click();
  await page.locator('stage-guide[data-ready] [data-stage-panel="1.2.2"]:visible').waitFor();
  assert.ok(await page.locator('#section-1-2-2-1').evaluate(el => el.closest('details').open));
  await page.goto(directory + 'c24/#party-index-title');
  assert.match(await page.locator('.party-empty').innerText(), /未安排/);
  await page.locator('.party-advice').getByRole('link', { name: /缺埃斯佩路时替补/ }).click();
  await page.locator('stage-guide[data-ready] [data-stage-panel="1.5.4"]:visible').waitFor();

  for (const [width, height] of [[320, 740], [390, 844], [768, 1024], [820, 1180], [1024, 768], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    if (width === 320) {
      for (const actor of data.companions) {
        await page.goto(actor.href.split('#')[0], { waitUntil: 'domcontentloaded' });
        assert.ok(await page.locator('.manual-decisions dd').last().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), actor.name + ' 首屏摘要');
      }
    }
    await page.goto(directory + 'c06/');
    assert.ok(await page.locator('.training-shortcuts a').first().evaluate(el => el.getBoundingClientRect().bottom < innerHeight));
    assert.ok(await page.locator('.manual-decisions dd').last().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
    await fits();
    await page.locator('.training-shortcuts a').first().click();
    const rescue = skill('救护处理');
    await openDetails(rescue);
    assert.match(await rescue.innerText(), /6 SP[\s\S]+恢复单友HP，随后自己退到后排[\s\S]+本人不可制作精粹/);
    assert.ok(await rescue.locator('summary').evaluate(el => {
      const name = el.querySelector('.skill-name').getBoundingClientRect();
      const cost = el.querySelector('.skill-cost');
      return name.left - el.getBoundingClientRect().left < 32 &&
        cost.getBoundingClientRect().height <= parseFloat(getComputedStyle(cost).lineHeight) + 1;
    }), width + ' 像素宽时技能名称应靠左，固定 SP 消耗应在同一行');
    await openDetails(skill('SP传递'));
    assert.match(await skill('SP传递').innerText(), /按当前SP结算/);
    await fits();
    await page.goto(directory + 'c03/#party-index-title');
    await openDetails(page.locator('.party-stage[data-stage="1.2"]'));
    const eight = page.locator('.party-index li[data-formation="section-1-2-3"]');
    assert.equal(await eight.locator('.partner a').innerText(), '斯蒂娅');
    await fits();
  }
  const staticPage = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await staticPage.goto(directory + 'c02/');
  await staticPage.locator('.training-shortcuts a').first().click();
  const native = staticPage.locator('.training-skill').filter({ has: staticPage.locator('.skill-name', { hasText: '强化传递' }) });
  await native.locator('summary').focus();
  await staticPage.keyboard.press('Enter');
  assert.ok(await native.evaluate(el => el.open));
  await native.locator('summary').tap();
  assert.ok(!await native.evaluate(el => el.open));
  assert.deepEqual(errors, []);
  console.log('目录选人、两个来源的技能卡、旧战技书签、搭档详解、替补变阵和六种视口通过。');
} finally {
  if (browser) await browser.close();
  await server.stop();
}
