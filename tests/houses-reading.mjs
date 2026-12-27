import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { browserTest, houses, activate, fits } from './guide-browser.mjs';

const { panels } = JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
const rows = panels.characters.rows;
const result = [];

await browserTest(async open => {
  const mobile = await open([375,812],{colorScheme:'light'});
  for (const r of rows) {
    for (const b of r.builds) {
      const res = await mobile.goto(b.url);
      assert.equal(res.status(),200,b.url);
      await mobile.evaluate(()=>document.fonts.ready);
      const m = await mobile.evaluate(()=>{
        const top = selector => {
          const box = document.querySelector(selector).getBoundingClientRect();
          return box.height ? Math.round(box.top+scrollY) : null;
        };
        return {
          title:top('h1'), key:top('.build-trait'), quick:top('.build-quick'), firstRow:top('.build-quick a span'),
          font:getComputedStyle(document.documentElement).fontSize, overflow:document.documentElement.scrollWidth-innerWidth,
          expanded:document.querySelector('.build-directory').open,
          sections:document.querySelectorAll('.build-toc a').length,
        };
      });
      result.push({ name:r.name, titleText:b.title, url:b.url, ...m });
    }
  }
  await mobile.close();
  assert.equal(result.length,77);
  if (process.env.GUIDE_FIRST_ROW) writeFileSync(process.env.GUIDE_FIRST_ROW,JSON.stringify(result,null,2)+'\n');
  const y = result.map(m=>m.firstRow).sort((a,b)=>a-b);
  console.log('375 × 812 配置首行距页首',y[0],y[38],y.at(-1),'像素');
  assert.deepEqual(result.filter(m=>m.font!=='16px' || m.overflow>0 || m.expanded || m.sections!==8 ||
    !(m.title>0 && m.title<m.key && m.key<m.quick && m.quick<m.firstRow && m.firstRow<812)),[]);
  console.log('全部 77 条路线的第一行配置正文都从首屏开始');

  for (const size of [[375,812],[1440,900]]) {
    const page = await open(size);
    const L = selector => page.locator(selector);
    await page.goto(houses.hub);
    await L('[data-school-form] [name=house]').selectOption('gd');
    await L('[data-school-form] [name=chapter]').selectOption('7');
    await L('[data-quick] [type=search]').fill('雷欧妮 猎箭齐发');
    await activate(L('[data-quick-build]:visible'));
    const menu = L('.build-directory');
    assert.equal(await menu.evaluate(el=>el.open),size[0]>1000);
    if (size[0]<1000) await activate(menu.locator('summary'));
    await activate(menu.locator('a[href="#sniper-kit"]'));
    await activate(L('#sniper-kit nav a'));
    assert.equal(new URL(page.url()).hash,'#bow-knight-kit');
    await activate(L('[data-back]'));
    assert(page.url().endsWith('?house=gd&chapter=7#academy'));
    await page.goto(houses.guide+'black-eagles/petra/builds/dragon-strike/');
    assert.deepEqual(await L('.build-tabs a').allInnerTexts(),['选练法','主动突袭','待命引敌']);
    await page.goto(houses.guide+'church/flayn/builds/dark-flier/?from=academy&house=be&chapter=12&route=ss&dlc=1');
    assert.match(await L('[data-back]').innerText(),/银雪/);
    assert.match(await L('[data-build-text] header').innerText(),/扩展票/);
    await fits(page);
    await page.close();
    console.log(size[0],'目录、同项对照与章节回程，佩托拉同职分工与芙莲版本通过');
  }
});
