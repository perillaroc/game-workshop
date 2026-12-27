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

import { inRange } from '../src/lib/fli/scopes.mjs';
const regions = readData('maps/areas');
assert.equal(regions.length, 62);
const points = new Map(),
  all = rows(301),
  groups = rows(348);
const d = [rows(101), rows(109)];
for (const r of regions) {
  const zone = readData('maps/' + r.id);
  assert.equal(zone.points.length, r.count);
  const db = d[+r.id.startsWith('R')];
  for (const pin of zone.points) {
    const row = db[pin.index];
    assert.equal(row[0], pin.key);
    assert.equal(row[1], zone.id);
    assert.equal(pin.x, row[6] === '—' ? null : +row[6]);
    assert.equal(pin.y, row[7] === '—' ? null : +row[7]);
    points.set(pin.key, pin);
  }
}
assert.equal(points.size, 3757);
assert.equal([...points.values()].filter((x) => x.x !== null).length, 3719);
assert.equal([...points.values()].filter((x) => x.x === null && x.detail).length, 38);
assert.equal(readData('maps/figures').length, 385);
assert.equal(new Set(all.map((r) => r[0])).size, 4237);
assert.equal(groups.length, 20);
for (const r of groups) {
  assert.equal(all.filter((x) => x[4] === r[1]).length, +r[3], r[1]);
  assert.equal(inRange('solo', r[1]), r[2] === '实收');
}
assert.equal(all.filter((x) => inRange('solo', x[4])).length, 3069);
await browserTest(async (open) => {
  const p = await open([390, 844]);
  const loads = [];
  p.on('request', (r) => {
    if (r.url().includes('/guides/fli/data/')) loads.push(r.url().split('/').pop());
  });
  await p.goto(chapter('11.03'));
  await p.locator('.fli-context a[href*="/atlas/"]').first().click();
  await p.locator('#atlas-layer').waitFor();
  assert.deepEqual(loads.sort(), ['R02.json', 'areas.json']);
  await p.selectOption('#atlas-layer', '神祠');
  await p.fill('#atlas-find', 'S02');
  await p.locator('[data-point=S02]').click();
  await p.locator('.atlas-plot').getByText('放大', { exact: true }).click();
  assert.match(await p.locator('.folio-panel').innerText(), /悲伤神祠/);
  await fits(p);
  await p.locator('.folio-panel a').last().click();
  await p.waitForURL('**' + chapter('11.03') + '*');
  await p.goBack();
  await p.locator('[data-point=S02][aria-pressed=true]').waitFor();
  assert.equal(await p.locator('#atlas-find').inputValue(), 'S02');
  assert.equal(await p.locator('#atlas-layer').inputValue(), '神祠');
  await p.selectOption('#atlas-area', 'H01');
  await p.locator('#atlas-layer option[value=text]').waitFor({ state: 'attached' });
  await p.selectOption('#atlas-layer', 'text');
  assert.equal(await p.locator('.atlas-list button').count(), 38);
  assert.equal(await p.locator('.atlas-pin:visible').count(), 0);
  assert.match(await p.locator('.folio-panel').innerText(), /仅文字/);
  await p.selectOption('#atlas-area', 'M39');
  await p.locator('.atlas-figures img').first().waitFor();
  assert.match(await p.locator('.atlas-region').innerText(), /台座/);
  await p.getByText(/查看全书图册/).click();
  await p.fill('#atlas-title', '10.12');
  assert.equal(await p.locator('.atlas-wall figure').count(), 2);
  await fits(p);
  await p.route('**/maps/M11.json', (r) => r.fulfill({ status: 503 }), { times: 1 });
  await p.selectOption('#atlas-area', 'M11');
  await p.getByText('重试', { exact: true }).click();
  await p.locator('#atlas-layer').waitFor();
  await p.setViewportSize({ width: 1440, height: 950 });
  await p.locator('.atlas-work').scrollIntoViewIfNeeded();
  await shot(p, 'atlas-wide');
  await p.goto(toTool('library', { t: 'F01', scope: 'solo' }));
  await p.locator('#item-range').waitFor();
  assert.equal(await p.locator('#item-range').inputValue(), 'solo');
  await p.selectOption('#item-range', 'archive');
  assert.equal(await p.locator('.folio-results tbody tr').count(), 9);
  await p.getByText('二十组物号的取舍与计数').click();
  await p.getByText('查看本组').first().waitFor();
  assert.equal(await p.locator('.item-criteria dt').count(), 20);
  await fits(p);
});
console.log('62 个入口和区域、3,719 个点位、38 条文字提示、385 张图、20 组 4,237 个物号核对通过。');
