import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'astro';
import data from '../src/data/octopath-handbook.json' with { type: 'json' };

const server = await preview({ server: { host: '127.0.0.1', port: 0 } });
const baseURL = 'http://127.0.0.1:' + server.port;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } :
  (process.platform === 'win32' && !existsSync(chromium.executablePath()) ? { channel: 'msedge' } : {}));
const errors = [];
const stage = n => data.formations.find(f => f.number === n).href;
const guide = '/games/octopath-traveler-0/guide/';
async function open(width, options = {}) {
  const page = await browser.newPage({ baseURL, viewport: { width, height: 844 }, ...options });
  page.setDefaultTimeout(6500);
  page.on('pageerror', err => errors.push(err.message));
  return page;
}
async function fits(page, selector) {
  const node = page.locator(selector);
  await node.waitFor();
  const excess = await node.evaluate(el => Math.max(document.documentElement.scrollWidth - innerWidth,
    el.scrollWidth - el.clientWidth, el.getBoundingClientRect().right - innerWidth));
  assert.ok(excess <= 1, page.url() + ' ' + selector + ' 溢出 ' + excess);
}
async function kit(page, actor, number) {
  const id = number.replaceAll('.', '-');
  await page.locator('[data-formation="section-' + id + '"] [data-member="' + actor + '"]').click();
  const selector = '#kit-' + id + '-' + actor;
  await fits(page, selector);
  assert.equal(new URL(page.url()).hash, selector);
  return page.locator(selector);
}
try {
  for (const width of [375, 1440]) {
    const page = await open(width);
    await page.goto(stage('1.2.3'));
    const seat = await kit(page, 'c02', '1.2.3');
    assert.match(await seat.innerText(), /弗恩[\s\S]*BP传递/);
    await seat.locator('.full-training').click();
    await fits(page, '.source-context');
    assert.equal(await page.locator('.manual-decisions').isVisible(), false);
    assert.ok(await page.locator('.party-stage[data-stage="1.2"]').evaluate(el => el.open));
    assert.equal(await page.locator('.party-index [aria-current="location"]').getAttribute('data-formation'), 'section-1-2-3');
    assert.equal(await page.locator('.learn-steps li').count(), 5);
    await page.locator('.source-context').getByText('回到 1.2.3 第四列').click();
    await fits(page, '#kit-1-2-3-c02');
    await page.goBack();
    await fits(page, '.source-context');
    await page.goForward();
    await fits(page, '#kit-1-2-3-c02');
    await page.locator('[data-stage-panel="1.2.3"] .build-links a').first().click();
    await fits(page, '#list-section-1-2-3 table');
    await page.goto(stage('1.7.1'));
    const attacker = await kit(page, 'c14', '1.7.1');
    await attacker.locator('.full-training').click();
    await fits(page, '.source-context');
    assert.match(await page.locator('.source-context').innerText(), /第三列前排[\s\S]*巴鲁杰罗/);
    const row = page.locator('.party-index [data-formation="section-1-7-2"]');
    await row.getByText('本队配置').click();
    await fits(page, '#kit-1-7-2-c14');
    assert.match(await page.locator('#kit-1-7-2-c14').innerText(), /第一列前排[\s\S]*利夏尔/);
    await page.goto(stage('1.5.4'));
    const replacement = page.locator('[data-stage-panel="1.5.4"] .stage-fold').filter({ hasText: '已招亚芬' });
    await replacement.locator('summary').first().click();
    await replacement.getByRole('link', { name: '亚芬', exact: true }).first().click();
    assert.equal(await page.locator('.party-index li').count(), 0);
    await fits(page, '.party-change');
    assert.match(await page.locator('.party-change').innerText(), /替下第四列后排埃斯佩路/);
    await page.locator('.party-change a').click();
    await page.locator('[data-stage-panel="1.5.4"]:visible').waitFor();
    assert.equal(await page.locator('[data-stage-panel="1.5.4"] [data-member="c24"]').count(), 0);
    await page.close();
  }
  const page = await open(375);
  for (const [item, target] of [['狼弓', '#kit-1-2-3-c03'], ['接二连三', '#kit-1-7-2-c27']]) {
    await page.goto(data.sections[item].href);
    const uses = page.locator('.build-uses[data-item="' + item + '"]');
    await uses.locator('summary').click();
    await uses.locator('a[href$="' + target + '"]').click();
    await fits(page, target);
  }
  await page.getByRole('button', { name: '搜索', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('searchbox').fill('斯蒂娅');
  const first = dialog.locator('.page-result').first();
  assert.equal(await first.getAttribute('href'), guide + 'characters/c02/');
  await first.click();
  await page.locator('.manual-decisions').waitFor();
  assert.equal(await page.locator('.source-context').isVisible(), false);
  assert.equal(await page.locator('.party-index li[data-formation]').count(), 32);
  await page.close();
  // Manual opening leaves the URL at the team, yet sharing should address the exact seat.
  const keyboard = await open(375, { colorScheme: 'dark' });
  await keyboard.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async value => { window.shared = value; } }, configurable: true,
    });
  });
  const teamURL = new URL(stage('1.2.3'), baseURL);
  const seatId = '#kit-1-2-3-c02';
  const seatURL = new URL(seatId, teamURL).href;
  await keyboard.goto(teamURL.href);
  assert.equal(await keyboard.locator('html').getAttribute('data-theme'), 'dark');
  const seatBody = keyboard.locator(seatId);
  const row = keyboard.locator('[data-stage-panel="1.2.3"] .seat[data-seat="c02"]');
  await row.locator('summary').press('Space');
  await seatBody.getByRole('button', { name: '复制配置链接' }).press('Enter');
  await seatBody.getByText('已复制', { exact: true }).waitFor();
  assert.equal(await keyboard.evaluate(() => window.shared), seatURL);
  assert.equal(keyboard.url(), teamURL.href);
  await keyboard.goto(seatURL);
  await fits(keyboard, seatId);
  await row.locator('summary').press('Space');
  assert.equal(await seatBody.isVisible(), false);
  await keyboard.locator('#board-section-1-2-3 a[data-member=c02]').press('Enter');
  await fits(keyboard, seatId);
  await keyboard.keyboard.press('Tab');
  assert.ok(await seatBody.locator('.full-training').evaluate(el => el === document.activeElement));
  await keyboard.keyboard.press('Enter');
  await keyboard.locator('.source-context').waitFor();
  const swap = keyboard.locator('.route-sections a[href="#gear-c02"]');
  await swap.press('Enter');
  await fits(keyboard, '#gear-c02');
  const gear = keyboard.locator('#gear-c02');
  assert.ok(await gear.evaluate(el => el.previousElementSibling.getBoundingClientRect().top >=
    document.querySelector('.training-shortcuts').getBoundingClientRect().bottom - 1));
  await gear.getByRole('button', { name: '复制换装链接' }).click();
  await gear.getByText('已复制', { exact: true }).waitFor();
  const withSource = await keyboard.evaluate(() => window.shared);
  assert.equal(withSource, baseURL + guide + 'characters/c02/?formation=section-1-2-3#gear-c02');
  const incoming = await open(320);
  await incoming.goto(withSource);
  await fits(incoming, '#gear-c02');
  assert.match(await incoming.locator('.source-context').innerText(), /1\.2\.3 · 第四列前排/);
  await incoming.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await incoming.getByRole('link', { name: '精粹', exact: true }).first().click();
  await fits(incoming, '#mastery-c02');
  await incoming.locator('#mastery-c02 build-share button').click();
  const field = incoming.locator('#mastery-c02 build-share input');
  await field.waitFor();
  assert.equal(await field.inputValue(), withSource.replace('#gear-', '#mastery-'));
  assert.ok(await field.evaluate(e => document.activeElement === e && e.readOnly && e.selectionEnd === e.value.length));
  await incoming.goBack();
  await fits(incoming, '#gear-c02');
  await incoming.goForward();
  await fits(incoming, '#mastery-c02');
  await incoming.close();
  await keyboard.close();
  // The new index augments full-text search. Native skills still link into the character guide.
  const find = await open(375);
  for (const [term, target] of [['狼弓', data.sections['狼弓'].href], ['BP 传递', data.sections['BP传递'].href],
    ['商人主角', guide + 'protagonist/merchant/'], ['1.8.4', stage('1.8.4')], ['岚月长刀', guide + 'characters/c14/#skill-岚月长刀']]) {
    await find.goto(stage('1.2.3'));
    await find.getByRole('button', { name: '搜索', exact: true }).click();
    const dialog = find.getByRole('dialog');
    await dialog.getByRole('searchbox').fill(term);
    const result = term === '岚月长刀' ? dialog.getByRole('link', { name: term, exact: true }).first() :
      dialog.locator('.page-result').first();
    assert.equal(decodeURI(await result.getAttribute('href')), target, term);
    await result.click();
    await find.waitForURL(new URL(target, baseURL).href);
    if (term === '岚月长刀') await find.locator('.training-skill[open] #skill-岚月长刀').waitFor();
    if (term === '狼弓' || term === 'BP 传递') {
      await find.locator('.build-uses[data-item="' + term.replace(' ', '') + '"] summary').waitFor();
    }
  }
  await find.goto(stage('1.8.4').split('#')[0] + '#action-section-1-8-4');
  const notes = find.locator('#action-section-1-8-4');
  assert.ok(await notes.evaluate(el => el.closest('details').open));
  await notes.getByText('查看出处').click();
  const origin = find.locator('#sources-section-1-8-4');
  assert.ok(await origin.evaluate(el => el.closest('details').open));
  await find.goBack();
  await notes.waitFor();
  assert.equal(new URL(find.url()).hash, '#action-section-1-8-4');
  await find.close();

  const large = await open(320);
  for (const [href, selector] of [
    [stage('1.8.4').split('#')[0], '#list-section-1-8-4'],
    [stage('1.2.3').split('#')[0], seatId],
    [guide + 'characters/c02/?formation=section-1-2-3', '#gear-c02'],
    [guide + 'protagonist/merchant/?formation=section-1-4-3', '#mastery-merchant'],
  ]) {
    await large.goto(href + selector);
    await large.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await large.evaluate(() => {
      for (const fold of document.querySelectorAll('.party-stage, .ot-build details')) fold.open = true;
      document.querySelector(':target').scrollIntoView();
    });
    await fits(large, selector);
    const overflow = await large.locator('.party-index *, .ot-build *, .formation *, .training-shortcuts').evaluateAll(nodes =>
      nodes.filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 2).map(e => e.className + ' ' + e.textContent.slice(0, 28)));
    assert.deepEqual(overflow, [], href);
    assert.ok(await large.locator(selector).evaluate(el => {
      const sticky = document.querySelector('.training-shortcuts')?.getBoundingClientRect().bottom ?? 0;
      return el.getBoundingClientRect().top >= Math.max(0, sticky) - 1;
    }), href);
  }
  await large.close();

  const plain = await open(320, { javaScriptEnabled: false });
  await plain.goto(stage('1.2.3'));
  const seat = await kit(plain, 'c02', '1.2.3');
  assert.match(await seat.innerText(), /黄金绿叶/);
  assert.equal(await plain.locator('build-share button:visible').count(), 0);
  await seat.locator('.full-training').click();
  await fits(plain, '#route-c02');
  assert.ok(await plain.locator('.manual-decisions').isVisible());
  await plain.locator('.route-sections a[href="#gear-c02"]').click();
  await fits(plain, '#gear-c02');
  await plain.locator('#gear-c02').getByText('气势额带', { exact: true }).first().click();
  await plain.locator('.build-uses[data-item="气势额带"] summary').click();
  await plain.locator('.build-uses[data-item="气势额带"] a[href$="#gear-c02"]').click();
  await fits(plain, '#gear-c02');
  await plain.close();
  assert.deepEqual(errors, []);
  console.log('320 / 375 / 1440 配装往返、变阵、分享、键盘、深色、200% 字号、无脚本、反查与搜索通过。');
} finally {
  await browser.close();
  await server.stop();
}
