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
    await page.reload();
    const nearby=L(':target > [data-topic-return]');
    assert.equal(await nearby.count(),1);
    assert.equal(await nearby.getAttribute('href'),await L('[data-back]').getAttribute('href'));
    if (size[0]>1000) {
      await page.keyboard.press('Tab');
      assert(await nearby.evaluate(el=>el.matches(':focus-visible')));
      await page.keyboard.press('Enter');
      await page.waitForURL(url=>url.hash==='#academy');
    } else await activate(nearby);
    assert(page.url().endsWith('?house=gd&chapter=7#academy'));
    await page.goto(houses.guide+'black-eagles/petra/builds/dragon-strike/');
    assert.deepEqual(await L('.build-tabs a').allInnerTexts(),['选练法','主动突袭','待命引敌']);
    await page.goto(houses.guide+'church/flayn/builds/dark-flier/?from=academy&house=be&chapter=12&route=ss&dlc=1');
    assert.match(await L('[data-back]').innerText(),/银雪/);
    assert.match(await L('[data-build-text] header').innerText(),/扩展票/);
    await activate(L('.build-quick a[href="#dark-flier-arts"]'));
    await nearby.waitFor();
    assert.match(await nearby.innerText(),/银雪/);
    await activate(L('#dark-flier-arts .project-jump a').first());
    await L('.project-content:target > [data-topic-return]').waitFor();
    assert.equal(await L('[data-topic-return]').count(),1);
    assert.equal(await nearby.getAttribute('href'),await L('[data-back]').getAttribute('href'));
    await fits(page);
    await page.goto(houses.guide+'golden-deer/leonie/builds/sniper/#sniper-kit');
    assert.equal(await L('[data-topic-return]').count(),0);
    await page.goto(houses.guide+'golden-deer/leonie/builds/sniper/?via=roster&name=雷欧妮#sniper-kit');
    assert.equal(await nearby.getAttribute('href'),await L('[data-results-back]').getAttribute('href'));
    assert.match(await nearby.innerText(),/名册/);
    await page.goto(houses.guide+'golden-deer/leonie/builds/sniper/?from=academy&house=gd&chapter=7&chapter=8#sniper-kit');
    assert.equal(await L('[data-topic-return]').count(),0);
    await page.close();
    console.log(size[0],'目录、同项对照，刷新后在当前小节直接回章，佩托拉同职分工与芙莲版本通过');
  }

  for (const mode of ['关脚本','关图片','禁用存储']) {
    const page=await open([375,812],{javaScriptEnabled:mode!=='关脚本'});
    if (mode==='关图片') await page.route('**/*',r=>r.request().resourceType()==='image'?r.abort():r.continue());
    if (mode==='禁用存储') await page.addInitScript(()=>{
      for (const key of ['localStorage','sessionStorage']) Object.defineProperty(window,key,{
        get(){throw new DOMException('disabled','SecurityError');},
      });
    });
    for (const [url,text] of [['summary/teams/?chapter=21#vw','翠风缺员章节'],
      ['reference/recruitment/#events','不朽之守护者'],['golden-deer/leonie/#leonie','雷欧妮']]) {
      await page.goto(houses.guide+url);
      const original=page.locator('details.guide-original');
      if (!await original.evaluate(el=>el.open)) await activate(original.locator(':scope > summary'));
      await original.locator('table:visible').first().waitFor();
      assert((await original.innerText()).includes(text),mode+' '+url);
      await fits(page);
    }
    await page.goto(houses.guide+'equipment/knowledge-gem/');
    assert.match(await page.locator('[data-gear-page]').innerText(),/宝箱钥匙/);
    await page.goto(houses.guide+'golden-deer/leonie/builds/sniper/');
    assert.match(await page.locator('#sniper-example').innerText(),/拉斐尔/);
    await page.close();
    console.log(mode,'可读原稿、外传、人物、配件与练法');
  }

  // A full title and two scalable toolbar buttons can squeeze the home link out of the header.
  for (const width of [320,375]) {
    const page=await open([width,812]);
    for (const target of ['introduction/', 'summary/teams/?chapter=21#vw']) {
      await page.goto(houses.guide+target);
      for (const font of [100,200]) {
        const toolbar=await page.evaluate(async font=>{
          document.documentElement.style.setProperty('font-size',font+'%','important');
          await document.fonts.ready;
          return ['.site-title','workshop-search .trigger','.header .theme-toggle','.sl-menu-button'].map(selector=>{
            const {left,right,width,height}=document.querySelector(selector).getBoundingClientRect();
            return {left,right,width,height};
          });
        },font);
        assert(toolbar[0].width>=44 && toolbar[0].height>=44,'站名链接触控区域过小');
        assert(toolbar.every((r,i)=>r.width>=32 && r.height>=32 && r.right<=width &&
          r.left>=(toolbar[i-1]?.right ?? 0)),JSON.stringify({target,width,font,toolbar}));
        await fits(page);
      }
      await activate(page.getByRole('link',{name:/Perillaroc 游戏工坊/}));
      assert.equal(new URL(page.url()).pathname,'/');
    }
    await page.close();
  }
  console.log('320、375 宽，默认和 200% 字号，两种手册页头入口互不遮挡，可点站名返回首页');

  const narrow=await open([320,740],{javaScriptEnabled:false});
  await narrow.goto(houses.guide+'summary/teams/?chapter=21#vw');
  await narrow.evaluate(()=>{
    document.documentElement.style.setProperty('font-size','200%','important');
    document.querySelector('details.guide-original').open=true;
  });
  const received=narrow.locator('.guide-original table').filter({hasText:'翠风缺员章节'});
  const width=await received.evaluate(table=>{
    table.scrollLeft=table.scrollWidth;
    const cells=table.rows[0].cells;
    const last=cells[cells.length-1].getBoundingClientRect();
    const area=table.getBoundingClientRect();
    return { pinned:getComputedStyle(cells[0]).position==='sticky',
      visible:last.left>=area.left-1 && last.right<=area.right+1 };
  });
  assert.deepEqual(width,{pinned:false,visible:true});
  await fits(narrow);
  await narrow.close();
  console.log('320 宽、两倍字号、无脚本，原稿长表末列可完整阅读');
});
