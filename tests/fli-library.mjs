import assert from 'node:assert/strict';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { load } from 'cheerio';
import { read, root } from '../scripts/guides/files.mjs';
import { hub, pages, sourceRoot, tsv } from '../scripts/fli/catalog.mjs';
import { tableUrl } from '../src/lib/fli/shared.mjs';
import { normalizeTerm, shard } from '../src/lib/azuma/terms.mjs';
import { searchFiles } from '../scripts/fli/find.mjs';
import { browserTest, fits } from './guide-browser.mjs';

const project = process.env.GUIDE_PROJECT || root;
const dist = path.join(project, 'dist');
const snapshots = process.env.FLI_SCREENSHOTS;
const url = (key) => pages.find((p) => p.key === key).url;
const title = (href) => load(read(path.join(dist, href, 'index.html')));
const targets = new Map();
for (const href of [hub, ...pages.map((p) => p.url)]) {
  const $ = title(href);
  targets.set(
    href,
    new Set(
      $('[id]')
        .toArray()
        .map((e) => e.attribs.id)
    )
  );
}
const file = path.join(sourceRoot(), 'Web集成方案/锚点对照.tsv');
if (process.env.FLI_GUIDE_MODE !== 'snapshot' && existsSync(file)) {
  const plan = tsv(read(file));
  assert.equal(plan.length, 869);
  for (const row of plan) {
    const [dest, anchor] = row[4].split('#');
    assert(targets.has(dest) && (!anchor || targets.get(dest).has(anchor)), row[1] + ' → ' + row[4]);
  }
}
const appendix = title(url('15.05'));
assert.equal(appendix('.fli-supplement a[href^="/games/"]').length, 16);
assert.equal(appendix('.fli-supplement a[href^="https:"]').length, 101);
assert.equal(appendix('.fli-supplement table').length, 6);
assert.equal(appendix('.fli-item').length, 9);
assert.equal(targets.get(hub).size >= 20, true);
assert.equal(
  pages.reduce((n, p) => n + [...targets.get(p.url)].filter((k) => /^Q\d{3}$/.test(k)).length, 0),
  169
);
let aliases = 0;
for (const f of searchFiles) {
  const text = read(path.join(project, f));
  assert.doesNotMatch(text, /尤利娅|ユエリア|Yuelia|Yuélia|유엘리아|黑暗巨龙|破坏时间齿轮/iu);
  const entries = Object.entries(JSON.parse(text));
  aliases += entries.length;
  for (const [term, hits] of entries) {
    assert.equal(normalizeTerm(term), term);
    assert(f.endsWith('/' + shard(term) + '.json'));
    for (const [rel] of hits) {
      const [dest, fragment] = (hub + rel).split('#');
      if (rel.startsWith('library/?')) continue;
      assert(targets.has(dest) && (!fragment || targets.get(dest).has(fragment)), rel);
    }
  }
}
console.log('169 个委托书签，九项考证原文、对读链接及 ' + aliases + ' 个编号和异名核对通过。');

await browserTest(async (open) => {
  const page = await open([390, 844]);
  const loaded = [];
  page.on('request', (r) => {
    if (r.url().includes('/guides/fli/data/')) loaded.push(r.url());
  });
  await page.goto(url('04.03'));
  await fits(page);
  assert.equal(loaded.length, 0, '正文不应载入附表');
  await page.locator('workshop-search .trigger').click();
  const input = page.getByLabel('搜索关键词');
  for (const name of ['B01', 'Laura', '蘿拉', 'ラウラ', '라우라', '劳拉']) {
    await input.fill(name);
    const hit = page.locator('.az-exact a[href$="/paladins/#B01"]').first();
    await hit.waitFor();
    assert.match(await hit.innerText(), /劳拉/);
  }
  await page.getByLabel('全站', { exact: true }).check();
  await input.fill('魔法靴');
  const direct = page.locator('workshop-search .az-exact');
  for (const [key, job] of [
    ['P31-0430', '铁匠'],
    ['P31-0487', '裁缝'],
  ])
    assert((await direct.filter({ hasText: key }).innerText()).includes(job));
  if (snapshots) await page.screenshot({ path: path.join(snapshots, 'names.png') });
  await input.fill('Q018');
  await page.locator('.az-exact a[href$="#Q018"]').first().click();
  await page.waitForURL('**/capital-requests/#Q018');
  const quest = page.locator('tr#Q018');
  assert.match(await quest.innerText(), /急需铜锭/);
  assert(
    await quest.evaluate(
      (el) => el.getBoundingClientRect().top > 50 && el.getBoundingClientRect().top < innerHeight
    )
  );
  await quest.locator('a').first().click();
  const row = page.locator('.folio-grid tbody a').first();
  await row.waitFor();
  assert.equal(loaded.length, 1);
  assert(loaded[0].endsWith('/D23.json'));
  await row.click();
  await page.locator('.folio-panel a').first().waitFor();
  const text = await page.locator('.folio-facts').innerText();
  assert(text.includes('时音村') && text.includes('铜锭×3'));
  await page.getByText('回到 12.02 正文').click();
  await page.waitForURL('**/capital-requests/#s1202');
  await page.goto(tableUrl('F01', '魔法靴', -2));
  await row.waitFor();
  const names = page.locator('.folio-grid tbody th a');
  assert.equal(await names.count(), 2);
  assert.match((await names.allInnerTexts()).join(' '), /铁匠.+裁缝/);
  await fits(page);
  await page.locator('#fli-query').fill('P31-0487');
  await row.click();
  await page.locator('.folio-panel h2').filter({ hasText: '裁缝' }).waitFor();
  await page.goBack();
  await row.waitFor();
  assert.equal(await names.count(), 1);
  await page.goto(tableUrl('F19', 'B50', -10));
  await page.locator('#fli-show').waitFor();
  assert.equal(await names.count(), 0);
  assert.doesNotMatch(await page.locator('#library').innerText(), /尤利娅/);
  await page.locator('#fli-show').check();
  assert.equal(await names.count(), 1);
  await row.click();
  await page.getByText('展开记录').click();
  assert.match(await page.locator('.folio-facts').innerText(), /尤利娅/);
  await page.route('**/data/D23.json', (route) => route.abort(), { times: 1 });
  await page.goto(tableUrl('D23', 'Q018', -10));
  await page.getByRole('button', { name: '重试' }).click();
  await row.waitFor();
  const noScript = await open([320, 680], { javaScriptEnabled: false });
  await noScript.goto(hub + 'library/');
  assert.equal(await noScript.locator('#library + noscript a').count(), 222);
  await fits(noScript);
  console.log('本作与全站搜索、异名、同名物号、单表加载、预选回查、失败重试及关闭脚本通过。');
}, project);
