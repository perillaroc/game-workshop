import assert from 'node:assert/strict';
import path from 'node:path';
import { read, root } from '../scripts/guides/files.mjs';
import { hub, pages } from '../scripts/fli/catalog.mjs';
import { browserTest, fits } from './guide-browser.mjs';
import { tableCode, toTool } from '../src/lib/fli/shared.mjs';
const project = process.env.GUIDE_PROJECT || root;
const snapshots = process.env.FLI_SCREENSHOTS;
const readData = (code) => JSON.parse(read(path.join(project, 'public/guides/fli/data', code + '.json')));
const rows = (n) => readData(tableCode(n)).rows;
const chapter = (key) => pages.find((r) => r.key === key).url;
const shot = async (page, name) => {
  if (snapshots) await page.screenshot({ path: path.join(snapshots, name + '.png') });
};

import { workshop, packRows, bill } from '../src/lib/fli/craft-model.mjs';
import { layouts, layout } from '../src/lib/fli/plans.mjs';
const db = Object.fromEntries([44, 50, 56, 67, 322, 324, 325].map((n) => [n, rows(n)]));
const book = workshop(db);
assert.equal(book.recipe.size, 2006);
assert.equal(book.mats.size, 1911);
const orders = (ids) => {
  const m = new Map();
  for (const id of ids) m.set(id, 1 + (m.get(id) || 0));
  return m;
};
for (const id of book.mats.keys()) {
  const result = bill(book, orders([id]));
  assert.equal(result.loops.size, 0, id);
  assert(
    result.result.every((x) => Number.isFinite(x.net) && x.need > 0),
    id
  );
}
for (const set of db[67]) {
  const result = bill(book, orders(packRows(set)));
  for (const [i, c] of ['金币', '甘栗', '女神草', '女神果实'].entries())
    assert.equal(result.cash.get(c) || 0, +set[12 + i], set[0] + c);
}
for (const id of layouts) {
  const x = layout(db, id);
  const plan = orders(x.orders.map((x) => x.rid));
  assert.equal(bill(book, plan).cash.get('金币') + x.fixed, x.all, id);
  const choices = new Map(x.orders.filter((y) => y.bench).map((y) => [y.row[5], '']));
  const buy = bill(book, plan, { choices });
  assert.equal(buy.cash.get('金币') + x.fixed, x.purchase, id);
  assert.deepEqual(
    [x.all, x.purchase],
    [+x.row[13] - Number(x.last?.[13] || 0), +x.row[29] - Number(x.last?.[29] || 0)]
  );
}
const chair = orders(['R09-001']);
const stock = (n, m) =>
  new Map([
    ['软木方材', n],
    ['软木原木', m],
  ]);
const one = bill(book, chair, { inventory: stock(1, 0) });
assert.equal(one.result.find((x) => x.name === '软木原木').net, 1);
const two = bill(book, orders(['R09-001', 'R09-001']), { inventory: stock(1, 1) });
assert.equal(two.result.find((x) => x.name === '软木原木').net, 4);
assert.equal(bill(book, chair, { inventory: new Map([['南国椅子', 1]]) }).result.length, 1);
assert.equal(bill(book, chair, { supply: new Map([['软木原木', '']]) }).raw.length, 1);
const alternate = bill(book, orders(['R09-282']), { supply: new Map([['傀儡树原木', 'Z35-026']]) });
assert.deepEqual([...alternate.cash], [['甘栗', 27]]);
await browserTest(async (open) => {
  const p = await open([390, 844]);
  await p.goto(chapter('01.11'));
  for (const k of ['06.07', '07.05', '08.09']) {
    await p
      .locator('.fli-more a[href^="' + chapter(k) + '"]')
      .first()
      .click();
    await p.waitForURL('**' + chapter(k) + '*');
  }
  await p.getByRole('link', { name: '工坊备料 →', exact: true }).first().click();
  await p.locator('#order-recipe').waitFor();
  assert.equal(await p.locator('#order-recipe option').count(), 2006);
  const bar = p.locator('#fli-craft');
  await p.getByLabel('已有 软木方材').fill('1');
  await p.getByLabel('已有 软木方材').press('Tab');
  assert.match(await bar.locator('.craft-purchases').innerText(), /软木原木 × 1/);
  await fits(p);
  await p.fill('#recipe-find', '魔法靴');
  const boots = await p.locator('#order-recipe option').allTextContents();
  assert.equal(boots.length, 5);
  assert.deepEqual(
    boots.filter((s) => s.endsWith(' · 魔法靴')),
    ['R10-253 · 铁匠 · 魔法靴', 'R11-231 · 裁缝 · 魔法靴']
  );
  await p.fill('#recipe-find', 'R09-443');
  assert.match(await bar.innerText(), /只供查阅/);
  await p.fill('#recipe-find', '无结果_xyz');
  assert.equal(await bar.locator('.craft-needs').innerText(), '');
  await p.goto(toTool('island'));
  const amount = p.locator('.folio-stats dd').first();
  await amount.waitFor();
  for (const id of layouts) {
    await p.selectOption('#layout', id);
    const x = layout(db, id);
    for (const method of ['make', 'buy']) {
      await p.selectOption('#furnish', method);
      const value = method === 'buy' ? x.purchase : x.all;
      assert.equal((await amount.innerText()).replaceAll(',', ''), value + ' 金币', id);
      await fits(p);
    }
  }
  await p.selectOption('#layout', 'P1');
  assert.equal(await p.locator('a.solid').evaluate((a) => getComputedStyle(a).color), 'rgb(255, 248, 228)');
  await shot(p, 'island-phone');
  await p.getByText('按本期增量备料 →').click();
  await amount.waitFor();
  assert.equal(await amount.innerText(), '3,910');
  await p.selectOption('#order-method', 'make');
  assert.equal(await amount.innerText(), '3,450');
  await p.getByLabel('已有 实木工作台').fill('1');
  await p.getByLabel('已有 实木工作台').press('Tab');
  assert.equal(await amount.innerText(), '3,000');
  await p.selectOption('#order-plan', 'P2');
  assert.equal(await amount.innerText(), '58,150');
  assert.equal(await p.locator('.craft-products input').count(), 1);
  await p.selectOption('#order-plan', 'P3');
  assert.equal(await amount.innerText(), '119,300');
  await p.selectOption('#order-plan', 'B');
  await fits(p);
  await p.selectOption('#order-mode', 'pack');
  await p.selectOption('#order-pack', 'I1');
  await fits(p);
  const download = p.waitForEvent('download');
  await p.getByText('另存本次清单').click();
  assert.match((await download).suggestedFilename(), /\.tsv$/);
  await p.setViewportSize({ width: 1440, height: 960 });
  await p.goto(toTool('island', { plan: 'B' }));
  await p.locator('.island-split img').evaluate((img) => img.decode());
  await p.locator('.island-split').scrollIntoViewIfNeeded();
  await shot(p, 'island-wide');
});
console.log('六张图纸、24 套整单、2,006 条配方及住宅到木工走读通过。');
