import assert from 'node:assert/strict';
import path from 'node:path';
import { hub, pages, sourceRoot } from '../scripts/fli/catalog.mjs';
import { browserTest, fits } from './guide-browser.mjs';
import { toTool } from '../src/lib/fli/shared.mjs';
const snapshots = process.env.FLI_SCREENSHOTS;
const chapter = (key) => pages.find((r) => r.key === key).url;
const shot = async (page, name) => {
  if (snapshots) await page.screenshot({ path: path.join(snapshots, name + '.png') });
};

import { storageName } from '../src/lib/fli/journey.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const token = 'FLiPrivateNote_7102';
const record = (m, n = '1', d = true) => ({ m, n, d });
const backup = (items) => JSON.stringify({ book: 'FLi-SC', schema: 1, items });
const sourceItems = {
  'inventory/P31-0430': record(token + ' <b>不要作为 HTML</b>'),
  'inventory/P31-0487': record('裁缝', '3', false),
  'inventory/P40-0219': record('旧笔记'),
  'team/B01': record('已入队'),
  'sections/S0111': record('在首户留步'),
  'quests/Q018': record('铜锭', '3'),
};
const upload = async (p, s) =>
  p
    .locator('#journey-file')
    .setInputFiles({ name: 'journey.json', mimeType: 'application/json', buffer: Buffer.from(s) });
const download = async (p, button) => {
  const pending = p.waitForEvent('download');
  await p.getByRole('button', { name: button, exact: true }).click();
  const d = await pending;
  return readFileSync(await d.path(), 'utf8');
};
const notes = async (p) => JSON.parse(await download(p, '导出 JSON 备份'));
const openReview = async (p) => {
  const panel = p.locator('#journal-transfer');
  if ((await panel.getAttribute('open')) === null) await panel.locator('summary').first().click();
};
const importFile = async (p, raw) => {
  await openReview(p);
  await upload(p, raw);
  await p.locator('.journey-review .folio-stats').waitFor();
  return p.locator('.journey-review dd').allTextContents();
};
const apply = async (p) => {
  await p.locator('.journey-review .solid').click();
  await p.locator('#journey-update').filter({ hasText: '已合并' }).waitFor();
};
const writing = (p) => p.locator('.journal-item textarea').first();
await browserTest(async (open) => {
  let raw = backup(sourceItems);
  const file = path.join(sourceRoot(), 'index.html');
  let offline;
  if (process.env.FLI_GUIDE_MODE === 'source' && existsSync(file)) {
    offline = await open();
    await offline.route(/^https?:/, (r) => r.abort());
    await offline.addInitScript(
      (items) => localStorage.setItem('FLi-journey-whole-v1-1', JSON.stringify(items)),
      sourceItems
    );
    await offline.goto(pathToFileURL(file).href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await offline.locator('button[data-act=notes]').first().click();
    const d = offline.waitForEvent('download');
    await offline.locator('#shareNotes').evaluate((b) => b.click());
    raw = readFileSync(await (await d).path(), 'utf8');
    assert.deepEqual(JSON.parse(raw).items, sourceItems);
  }
  const p = await open([390, 844]);
  const requests = [];
  p.on('request', (r) => requests.push([r.url(), r.postData(), r.headers()]));
  const journal = toTool('journal', { book: 'inventory' });
  await p.goto(journal);
  await writing(p).waitFor();
  assert.equal(await p.locator('#journal-book option').count(), 91);
  assert.equal(await p.locator('#journal-range').inputValue(), 'solo');
  assert.match(await p.locator('.journal-body [role=status]').innerText(), /见过 0 \/ 3,069/);
  assert.deepEqual(await importFile(p, raw), ['6', '0', '0', '0']);
  assert.equal(await p.locator('.journey-review li b').count(), 0);
  assert.deepEqual((await notes(p)).items, {});
  await apply(p);
  await p.reload();
  await writing(p).waitFor();
  const snapshot = await notes(p);
  assert.deepEqual(snapshot.items, sourceItems);
  assert.equal(snapshot.schema, 1);
  assert.equal(snapshot.book, 'FLi-SC');
  assert.deepEqual(await importFile(p, raw), ['0', '0', '0', '6']);
  assert(await p.locator('.journey-review .solid').isDisabled());
  await p.getByText('取消预览', { exact: true }).click();
  const alt = backup({
    'team/B01': record('新内容'),
    'team/B02': record('新增'),
    'missing/1': record('未知'),
    'team/B03': {},
  });
  assert.deepEqual(await importFile(p, alt), ['1', '1', '1', '1']);
  assert(!(await p.locator('#journey-overwrite').isChecked()));
  await apply(p);
  assert.deepEqual((await notes(p)).items, { ...sourceItems, 'team/B02': record('新增') });
  await p.getByText('撤销上次合并', { exact: true }).click();
  assert.deepEqual((await notes(p)).items, sourceItems);
  for (const bad of ['{', JSON.stringify({ book: 'other', schema: 1, items: {} })]) {
    await upload(p, bad);
    await p.locator('#journey-update').filter({ hasText: '无法读取' }).waitFor();
    assert.deepEqual((await notes(p)).items, sourceItems);
  }
  await p.selectOption('#journey-slot', '2');
  assert.deepEqual((await notes(p)).items, {});
  await importFile(p, JSON.stringify(snapshot));
  await apply(p);
  assert.deepEqual((await notes(p)).items, sourceItems);
  await p.selectOption('#journey-slot', '3');
  assert.deepEqual((await notes(p)).items, {});
  await p.selectOption('#journey-slot', '1');
  await p.reload();
  await writing(p).waitFor();
  await p.selectOption('#journal-state', 'archive');
  assert.equal(await p.locator('.journal-item').count(), 9);
  assert.match(await p.locator('.journal-body [role=status]').innerText(), /见过 1 \/ 3,069.*留档已阅 1 \/ 9/);
  assert.equal(await p.locator('[data-tag="inventory/P40-0219"] textarea').inputValue(), '旧笔记');
  await p.selectOption('#journal-state', 'all');
  await p.fill('#journal-find', '魔法靴');
  assert.equal(
    await p.locator('[data-tag="inventory/P31-0430"] textarea').inputValue(),
    sourceItems['inventory/P31-0430'].m
  );
  assert.equal(await p.locator('[data-tag="inventory/P31-0487"] textarea').inputValue(), '裁缝');
  await p.selectOption('#journal-range', 'optional');
  assert.match(await p.locator('.journal-body [role=status]').innerText(), /见过 0 \/ 42/);
  await p.selectOption('#journal-book', 'team');
  await p.locator('[data-tag="team/B01"]').waitFor();
  await p.fill('#journal-find', 'B01');
  await writing(p).fill('=SYNTHETIC_TEST');
  const tsv = await download(p, '导出本册 TSV');
  assert(tsv.includes("'=SYNTHETIC_TEST"));
  assert(!tsv.includes('尤利娅'));
  assert(!(await p.locator('body').innerText()).includes(token));
  await fits(p);

  await p.goto(chapter('06.07'));
  assert.equal(await p.locator('[data-read]').getAttribute('aria-pressed'), 'false');
  await p.locator('[data-read]').click();
  await p.locator('[data-bookmark]').click();
  await p.goto(hub);
  const resume = p.locator('[data-resume]');
  await resume.waitFor();
  assert.equal(await resume.getAttribute('href'), new URL(chapter('06.07'), p.url()).href);
  assert.equal(await p.locator('[data-chapter][data-finished]').count(), 2);
  await resume.click();
  await p.waitForURL('**' + chapter('06.07'));
  await p.locator('[data-read]').waitFor();
  assert.equal(await p.locator('[data-read]').getAttribute('aria-pressed'), 'true');
  await p.locator('.fli-travel a').click();
  await writing(p).waitFor();
  assert.equal(await p.locator('.journal-item').count(), 1);
  assert.equal(await p.locator('#journal-find').inputValue(), 'S0607');
  await p.getByText('关闭记录', { exact: true }).click();
  await p.goto(chapter('01.11'));
  await p.locator('.fli-reader').waitFor();
  assert(await p.locator('[data-read]').isHidden());
  await p.goto(toTool('journal'));
  await p.getByText('启用记录', { exact: true }).click();
  await p.selectOption('#journey-slot', '3');
  await p.selectOption('#journal-book', 'team');
  await p.locator('[data-tag="team/B01"]').waitFor();
  await fits(p);
  await p.evaluate(() => scrollTo(0, 0));
  await shot(p, 'journal-phone');
  await p.setViewportSize({ width: 1440, height: 950 });
  await importFile(p, backup({ 'team/B01': record('悲伤神祠', '1'), 'team/B02': record('现代守卫者', '1') }));
  await p.locator('#journal-transfer').scrollIntoViewIfNeeded();
  await shot(p, 'import-wide');
  assert(!JSON.stringify(requests).includes(token));
  assert(!p.url().includes(token));
  if (offline) {
    await offline.selectOption('#slot', '2');
    await offline.setInputFiles('#getNotes', {
      name: 'roundtrip.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(snapshot)),
    });
    await offline.waitForFunction(
      () => Object.keys(JSON.parse(localStorage.getItem('FLi-journey-whole-v1-2') || '{}')).length === 6
    );
    const restored = await offline.evaluate(() => JSON.parse(localStorage.getItem('FLi-journey-whole-v1-2')));
    assert.deepEqual(restored, sourceItems);
    await offline.close();
  }
  for (const mode of ['blocked', 'quota', 'damaged']) {
    const t = await open([360, 800]);
    await t.addInitScript(
      ({ mode, key }) => {
        if (mode === 'blocked')
          Object.defineProperty(window, 'localStorage', {
            get() {
              throw new DOMException('Blocked', 'SecurityError');
            },
          });
        if (mode === 'quota')
          Object.defineProperty(Storage.prototype, 'setItem', {
            value() {
              throw new DOMException('Full', 'QuotaExceededError');
            },
          });
        if (mode === 'damaged') localStorage.setItem(key, '{broken');
      },
      { mode, key: storageName('1') }
    );
    await t.goto(toTool('journal', { book: 'team' }));
    await writing(t).waitFor();
    if (mode === 'damaged') {
      assert(await writing(t).isDisabled());
      assert.equal(await download(t, '下载原始记录'), '{broken');
    } else {
      await writing(t).fill('本页临时保存');
      const text = await t.locator('#journey-storage').innerText();
      assert.match(text, /浏览器阻止存储|存储空间不足/);
      assert.equal((await notes(t)).items['team/B01'].m, '本页临时保存');
    }
    await t.goto(chapter('01.11'));
    await t.locator('.fli-reader').waitFor();
    await fits(t);
    await t.close();
  }
});
console.log('离线 JSON 与网站记录往返、独立三档、备份预览、冲突保留、阅读书签、留档及存储故障走读通过。');
