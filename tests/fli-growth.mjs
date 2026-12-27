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

import { points, skillList, ranks } from '../src/lib/fli/skills-model.mjs';
const db = Object.fromEntries([0, 1, 2, 19, 20, 23, 319, 320].map((i) => [i, rows(i)]));
const roles = db[0];
for (const r of roles) {
  const route = skillList(db[2], r[1]),
    plan = points(route, 500, 6);
  assert.equal(plan.used, 500);
  assert.equal(plan.learned.size, 64);
  assert.equal(new Set(route.map((s) => s.x + ',' + s.y)).size, 64);
  assert.equal(points(route, 0, 6).learned.size, 0);
  assert(points(route, 500, 0).learned.size < 64);
  for (const [step, s] of plan.result.entries()) {
    const raw = db[2].find((row) => row[0] === s.code);
    assert(s.x >= 1 && s.x <= 17 && s.y >= 1 && s.y <= 14);
    assert(s.routeRank >= 0);
    assert.equal(s.step, step + 1);
    assert.equal(s.spent, +raw[13]);
    assert.equal(s.minLevel, +db[1].find((l) => +l[4] >= s.spent)[0]);
    assert.equal(points(route, s.spent - 1, 6).result.length, step);
    assert.equal(points(route, s.spent, s.routeRank).result.length, step + 1);
    assert.equal(plan.why(s), '已选');
  }
}
assert.equal(ranks.length, 7);
assert.equal(db[319].length, 50);
for (const [id, name] of db[319]) {
  assert.equal(db[19].find((x) => x[0] === id)[2], name);
  for (const k of [23, 320]) assert.equal(db[k].find((x) => x[0] === id)[1], name);
  assert.equal(db[20].filter((x) => x[0] === id).length, 5);
}
await browserTest(async (open) => {
  const p = await open();
  await p.goto(chapter('02.04'));
  await p.getByRole('link', { name: '试算技能点' }).first().click();
  const change = async (selector, value) => {
    await p.fill(selector, value);
    await p.locator(selector).press('Tab');
  };
  await change('#skill-level', '100');
  await p.selectOption('#skill-rank', '6');
  for (const j of roles.keys()) {
    await p.selectOption('#skill-job', String(j));
    assert.equal(await p.locator('.skill-plot button[aria-pressed=true]').count(), 64);
    assert.match(await p.locator('.skill-meter').innerText(), /500/);
    await fits(p);
  }
  await p.selectOption('#skill-job', '0');
  await p.selectOption('#skill-rank', '0');
  assert.match(await p.locator('#fli-skills [role=status]').innerText(), /心灵手巧/);
  await p.selectOption('#skill-rank', '6');
  await change('#skill-limit', '9');
  assert.match(await p.locator('#fli-skills [role=status]').innerText(), /还差 1 点/);
  await change('#skill-limit', '500');
  await p.getByText('清空配点', { exact: true }).click();
  await p.locator('[data-cell=B2]').click();
  assert.match(await p.locator('.skill-details').innerText(), /先选 B1/);
  await p.locator('[data-cell=B1]').click();
  await p.getByText('加入配点', { exact: true }).click();
  assert.equal(await p.locator('.skill-plot button[aria-pressed=true]').count(), 1);
  await p.getByText('移除此格及依赖项', { exact: true }).click();
  assert.equal(await p.locator('.skill-plot button[aria-pressed=true]').count(), 0);
  await change('#skill-level', '42');
  await p.getByText('按原书顺序配点', { exact: true }).click();
  await p.locator('.skill-rows').scrollIntoViewIfNeeded();
  await shot(p, 'skills-wide');
  await p.setViewportSize({ width: 360, height: 800 });
  await fits(p);
  await p.goto(toTool('buddies'));
  await p.locator('#member h3').waitFor();
  assert.equal(await p.locator('#buddy-name option').count(), 50);
  for (const [id, name] of db[319]) {
    await p.selectOption('#buddy-name', id);
    if (id === 'B50') {
      assert(!(await p.locator('body').innerText()).includes(name));
      await p.getByText('展开片尾伙伴').click();
    }
    assert((await p.locator('#member h3').innerText()).includes(name), id);
    assert.equal(await p.locator('#member tbody tr').count(), 5);
    await fits(p);
  }
  await p.selectOption('#buddy-name', 'B01');
  await p.selectOption('#buddy-star', '1');
  assert.match(await p.locator('#member').innerText(), /500 女神草/);
  await p.selectOption('#team-target', 'E129');
  assert.match(await p.locator('.team-result').innerText(), /10 人/);
  await p.selectOption('#team-scene', '首领');
  assert.match(await p.locator('.team-result').innerText(), /免随机替补/);
  await p.selectOption('#team-scene', '采集');
  assert.match(await p.locator('.team-result').innerText(), /独行/);
  await p.selectOption('#team-scene', '制作');
  await p.locator('.team-result').getByText('阿栎', { exact: true }).click();
  assert.equal(await p.locator('#buddy-name').inputValue(), 'B36');
  await fits(p);
  await shot(p, 'buddy-phone');
});
console.log('十四职逐格点数、门槛、重置，50 人取得、信赖、轮住及四类同行走读通过。');
