import assert from 'node:assert/strict';
import { browserTest, houses, fits, activate } from './guide-browser.mjs';
import { views } from './houses-planner-utils.mjs';

// The directory matches a single recommended route. The header searches all prose.
const terms = [
  '雷欧妮 猎箭齐发', '主教 传送', '佩托拉 引敌', '知识宝珠', '破裂之枪', '弓骑士',
  '奶妈', '白鹭杯', '猎箭齐发', '弱者之战', '近距离连射', '分隔世界的墙壁',
  '特效药', '暗飞马', '雅妮特 法师', '金鹿 第2章',
  '佩托拉 飞龙将领', '雷欧妮 法师', '贝雷丝', '贝雷特', '芙莲', '剑圣', '弓术',
];
const paths = links => links.evaluateAll(els => els.map(a => a.pathname).sort());

await browserTest(async open => {
  for (const size of views) {
    const page = await open(size);
    const form = page.locator('[data-roster] > form');
    const directory = new Map();
    await page.goto(houses.guide + 'characters/#journal');
    for (const paid of [false,true]) {
      await form.locator('[name=edition]').selectOption(paid ? '' : 'base');
      for (const term of terms) {
        await form.locator('[name=name]').fill(term);
        directory.set(paid + term, await paths(page.locator('[data-route-card]:visible')));
      }
    }

    await page.goto(houses.hub);
    const q = page.locator('[data-quick] [type=search]');
    const results = page.locator('.suggestions');
    const builds = results.locator('[data-quick-build]:visible');
    const status = results.getByRole('status');
    const calendar = page.locator('[data-school-form]');
    const branch = calendar.locator('[name=route]');
    assert.equal(await calendar.locator('[name=house]').inputValue(), '');
    assert(!await branch.isVisible());
    await calendar.locator('[name=house]').selectOption('be');
    await calendar.locator('[name=chapter]').selectOption('12');
    assert.deepEqual(await branch.locator('option').evaluateAll(options=>options.map(o=>o.value)),['','cf','ss']);
    assert.equal(await branch.inputValue(),'');
    await branch.selectOption('cf');
    await calendar.locator('[name=chapter]').selectOption('11');
    assert(await branch.isDisabled());
    assert.equal(await branch.inputValue(),'');
    await calendar.locator('[name=house]').selectOption('');
    await activate(page.getByRole('button',{name:terms[0]}));
    assert.equal(await q.inputValue(),terms[0]);
    assert.deepEqual(await paths(builds), [houses.guide + 'golden-deer/leonie/builds/sniper/']);
    for (const paid of [false,true]) {
      await page.locator('[data-quick] [name=dlc]').setChecked(paid);
      for (const term of terms) {
        await q.fill(term);
        const matches = await paths(builds);
        assert.deepEqual(matches, directory.get(paid + term), term + ' / 含扩展票 ' + paid);
        if (term === '主教 传送') assert.equal(matches.length, paid ? 4 : 3);
        if (term === '佩托拉 飞龙将领') assert.equal(matches.length, 2);
        if (term === '雷欧妮 法师') assert.match(await status.innerText(), /没有/);
        if (term === '暗飞马' && !paid) assert.match(await status.innerText(), /扩展票/);
        await fits(page);
      }
    }
    await page.locator('[data-school-form] [name=house]').selectOption('gd');
    await q.fill('弱者之战');
    assert.equal(await results.locator('a:visible').count(),0);
    assert.match(await status.innerText(), /其他学级|其他路线/);
    await page.locator('[data-quick] [name=scope]').check();
    const event = results.locator('a:visible');
    assert.match(await event.getAttribute('href'), /scope=all/);
    await activate(event);
    await page.locator('[data-event=dedue]:visible').waitFor();
    assert.equal(await page.locator('[data-story][open]').count(),0);

    await page.goto(houses.hub);
    await q.fill(' 雷欧妮　 猎箭齐发 ');
    await q.press('Enter');
    assert(await builds.evaluate(el => el === document.activeElement));
    await activate(builds);
    assert.equal(new URL(page.url()).pathname,houses.guide + 'golden-deer/leonie/builds/sniper/');
    await page.goto(houses.hub);
    await q.fill('特效药');
    const full = results.getByRole('button', { name:/全文/ });
    await activate(full);
    const dialog = page.getByRole('dialog');
    assert.equal(await dialog.getByRole('searchbox').inputValue(),'特效药');
    assert(await dialog.getByRole('radio',{name:'本游戏'}).isChecked());
    await dialog.locator('.page-result').first().waitFor();
    await page.keyboard.press('Escape');
    assert(await full.evaluate(el => el === document.activeElement));
    await q.fill('');
    assert(!await results.isVisible());
    console.log(size[0],terms.length,'组词 × 两种版本，目录一致、跨线保护、直达与全文回退通过');
    await page.close();
  }
});
