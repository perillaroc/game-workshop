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

// Reference totals captured from the original 2.2.0 reader. The optional
// direct comparison is confined to the author's offline source directory.
import { sourceRoot } from '../scripts/fli/catalog.mjs';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
const tests = [
  ['age', 'half', '载入配料'],
  ['age', 'full', '载入配料'],
  ['tablet', null, '六处配方'],
  ['tablet', null, '全不选'],
  ['forge', '套16', '载入套单'],
  ['fuel', null, '本机示例'],
  ['settle', 'slip', '载入示例'],
  ['settle', 'cash', '载入示例'],
  ['settle', 'level', '载入示例'],
  ['shop', 'shop', '载入示例'],
  ['shop', 'arch', '载入示例'],
  ['shop', 'books', '载入示例'],
  ['shop', 'models', '载入示例'],
  ['luck', null, '演示 +234%'],
  ['supply', 'sample', '载入行囊'],
  ['supply', 'magic', '载入行囊'],
  ['craft', '单批18', '载入套单'],
];
const zero = ['0', '0', '0', '0', '0'];
const base = {
  age: ['0', '1星', '500', '1,000', '3'],
  tablet: ['12.56%', '26.26%', '215', '215'],
  forge: zero,
  fuel: ['300', '0', '0 件', '0', '0 点'],
  settle: zero,
  shop: zero,
  luck: ['30%', '5%', '850'],
  supply: zero,
  craft: zero,
};
const examples = [
  ['500', '2星', '0', '500', '3'],
  ['1,000', '3星', '0', '0', '5'],
  ['12.56%', '26.26%', '155', '155'],
  ['12.56%', '26.26%', '0', '0'],
  ['2', '4', '0', '62', '62'],
  ['300', '300', '9 件', '300', '270 点'],
  ['31,200', '31,200', '31,200', '31,200', '0'],
  ['36,200', '36,200', '36,200', '36,200', '0'],
  ['0', '210,000', '2,070,000', '260,000', '3'],
  ['5', '320,000', '4', '0', '0'],
  ['11', '0', '2', '0', '2'],
  ['93', '7,750,000', '80', '7,750,000', '80'],
  ['5', '0', '17', '0', '17'],
  ['100%', '16%', '850'],
  ['6', '35', '35,160', '0', '35,160'],
  ['6', '35', '34,710', '0', '34,710'],
  ['3', '3', '4', '12', '12'],
];
async function compare(p, offline) {
  const metric = () => p.locator(offline ? '#desksum b' : '.folio-stats dd').allTextContents();
  let prev = '';
  for (const [index, [key, example, button]] of tests.entries()) {
    if (prev !== key) {
      await p.selectOption(offline ? '#desklist' : '#desk-name', key);
      if (!offline) await p.locator('.expedition-sheet .folio-stats').waitFor();
      assert.deepEqual(await metric(), base[key], key + ' 初始状态');
      prev = key;
    }
    if (example) await p.selectOption('#wkexample', example);
    await p
      .locator(offline ? '#desk' : '#fli-expedition')
      .getByRole('button', { name: button, exact: true })
      .click();
    assert.deepEqual(await metric(), examples[index], key + ' ' + example);
    if (!offline) {
      assert.doesNotMatch(await p.locator('.expedition-sheet').innerText(), /\[object |undefined|NaN/);
      await fits(p);
    }
  }
}
await browserTest(async (open) => {
  const original = path.join(sourceRoot(), 'index.html');
  if (process.env.FLI_GUIDE_MODE === 'source' && existsSync(original)) {
    const p = await open();
    await p.route(/^https?:/, (r) => r.abort());
    await p.goto(pathToFileURL(original).href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p
      .locator('button[data-tool=age]')
      .first()
      .evaluate((b) => b.click());
    await compare(p, true);
    await p.close();
  }
  const p = await open([390, 844]);
  const loaded = new Set();
  p.on('request', (r) => {
    if (r.url().includes('/guides/fli/data/')) loaded.add(r.url().split('/').pop());
  });
  await p.goto(chapter('13.04'));
  await p.route('**/data/E01.json', (r) => r.fulfill({ status: 503 }), { times: 1 });
  await p.locator('.fli-context a[href*="/expedition/"]').click();
  await p.getByText('重试', { exact: true }).click();
  await p.locator('.folio-stats').waitFor();
  assert.deepEqual([...loaded].sort(), ['E01.json', 'E07.json', 'E08.json', 'E09.json']);
  await compare(p, false);
  const metric = () => p.locator('.folio-stats dd').allTextContents();
  const choose = async (value) => {
    await p.selectOption('#desk-name', value);
    await p.locator('.folio-stats').waitFor();
  };
  const button = (name) => p.getByRole('button', { name, exact: true }).click();
  const reset = async () => {
    await button('重置当前试算');
    await p.locator('.folio-stats').waitFor();
  };
  const add = async (value) => {
    await p.selectOption('#wkchoice', value);
    await button('加入');
  };
  await p.locator('.exp-lines input[type=checkbox]').first().check();
  assert.equal((await metric())[1], '2');
  await choose('forge');
  await reset();
  await add('R10-427');
  await add('R10-530');
  assert.deepEqual((await metric()).slice(0, 3), ['2', '3', '0']);
  const materials = p.locator('.exp-result table').first();
  assert.equal(await materials.locator('tbody tr').first().locator('td').nth(2).innerText(), '2');
  await p.getByLabel('可交时之剑', { exact: true }).fill('1');
  assert.deepEqual((await metric()).slice(0, 3), ['2', '2', '1']);
  const firstStock = p.locator('.exp-lines input[id^=wkstock]').first();
  await firstStock.fill('999');
  const scores = await metric();
  assert(+scores[4] < +scores[3]);
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.locator('.folio-stats').scrollIntoViewIfNeeded();
  await shot(p, 'forge-wide');
  await button('只追加闪亮石');
  await p.locator('#wkcoins').waitFor();
  assert.equal(await p.locator('#desk-name').inputValue(), 'shop');
  assert.equal((await metric())[0], '6', '包含先前的五座模型');
  await reset();
  await add('梦货046');
  await add('梦货046');
  const limit = p.getByLabel('梦货046包数');
  await limit.fill('9');
  assert.equal(await limit.inputValue(), '1');
  assert.deepEqual(await metric(), ['1', '0', '2', '0', '2']);
  await choose('settle');
  await button('把本局点数和碎片带到购物单');
  await p.locator('#wkcoins').waitFor();
  assert.deepEqual(await metric(), ['1', '0', '2', '210,000', '1']);
  const save = p.waitForEvent('download');
  await button('另存试算清单');
  assert.match((await save).suggestedFilename(), /两柜购物\.tsv$/);
  await p.goto(toTool('expedition', { tool: 'forge', entry: '218.1' }));
  await p.locator('.folio-stats').waitFor();
  assert.deepEqual((await metric()).slice(0, 3), ['1', '2', '0']);
  await choose('tablet');
  await p.fill('#wkstones', '0');
  assert.deepEqual(await metric(), ['0.00%', '0.00%', '215', '215']);
  await choose('fuel');
  await p.fill('#wkcharge', '300');
  assert.deepEqual(await metric(), ['0', '0', '0 件', '0', '0 点']);
});
console.log('九项远征试算初值与 17 个原书示例、时之剑留用、库存、限购、转单、重试和导出通过。');
