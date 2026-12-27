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
  assert.deepEqual(errors, []);
  console.log('375 / 1440 配装、来源与历史、双攻换队、战前替补、装备与精粹反查、角色搜索通过。');
} finally {
  await browser.close();
  await server.stop();
}
