import { capture } from './houses-planner-utils.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {browserTest,activate,houses,fits} from './guide-browser.mjs';
const {panels}=JSON.parse(readFileSync('src/data/houses-guide.json'));
const rows=panels.characters.rows;
const requests=[
  ['雷欧妮 猎箭齐发','leonie','sniper'],
  ['主教 传送','linhardt','bishop'],
  ['佩托拉 引敌','petra','dragon-lure'],
];
await browserTest(async open=>{
  for (const size of [[375,812],[1440,900]]) {
    const page=await open(size);
    await page.goto(houses.hub);
    await activate(page.locator('.build-door'));
    const visible=page.locator('[data-member]:visible');
    const form=page.locator('[data-roster]>form');
    const q=form.locator('[name=name]');
    assert.equal(await visible.count(),40);
    for (const [term,person,id] of requests) {
      const target=rows.find(r=>r.id===person).builds.find(b=>b.id===id);
      await q.fill(term);
      const link=page.locator('[data-member='+person+'] [data-route-card][href*="'+target.url+'?"]:visible');
      await link.waitFor();
      const destination=new URL(await link.getAttribute('href'));
      assert.equal(destination.pathname,target.url);
      assert.equal(destination.searchParams.get('name'),term);
      assert.equal(destination.searchParams.get('via'),'roster');
      if (person==='petra') {
        assert.equal(await page.locator('[data-hits] a').getAttribute('href'),destination.href);
      }
      await fits(page);
      await activate(link);
      assert.equal(new URL(page.url()).pathname,target.url);
      const dialog=page.getByRole('dialog');
      await activate(page.locator('workshop-search .trigger'));
      await dialog.getByRole('searchbox').fill(term);
      await dialog.locator('.status').filter({hasText:/找到 \d+ 条结果/}).waitFor();
      const hits=await dialog.locator('.page-result').evaluateAll(links=>links.map(a=>a.pathname));
      assert(hits.includes(target.url),term+' '+JSON.stringify(hits));
      assert.equal(hits.length,new Set(hits).size);
      await page.keyboard.press('Escape');
      await activate(page.locator('.build-path a').nth(1));
      console.log(size[0],term,target.url,'目录与搜索均可直达');
    }
    const results=page.locator('[data-member]:visible [data-route-card]:visible');
    async function find(term) {
      await q.fill(term);
      return results.evaluateAll(links=>links.map(a=>a.pathname));
    }
    const hero=await find('主角');
    assert.equal(hero.length,3);
    assert.deepEqual(await find('贝雷丝'),hero.filter(s=>!s.includes('/grappler/')));
    assert.deepEqual(await find('贝雷特'),hero.filter(s=>!s.includes('/falcon/')));
    assert.equal((await find('佩托拉 引敌')).length,1);
    assert.equal((await find('主教 传送')).length,4);
    assert.deepEqual(await find('弓术'),await find('箭术'));
    assert.deepEqual(await find('剑圣'),await find('刀剑将领'));
    assert.equal((await find('剑圣')).length,2);
    assert((await find('加血')).some(s=>s.includes('/mercedes/builds/bishop/')));
    assert.deepEqual(await find('奶妈'),await find('加血'));
    assert.deepEqual(await find('雅妮特 法师'),[panels.annette.builds.routes[0].url]);
    assert.deepEqual(await find('雷欧妮 法师'),[]);
    assert.deepEqual(await find('雷欧妮 狙击手 马术'),[]);
    assert.equal((await find('佩托拉 飞龙将领')).length,2);
    await capture(page,'同职两种打法','[data-member=petra]');
    assert.equal((await find('芙莲')).length,3);
    await fits(page);
    console.log('主角和性别、同人同职、个人职责、职业和科目别名、交叉命中反例通过。');
    await q.fill('弓手');
    assert(await visible.count()>=5);
    await q.fill('');
    await form.locator('[name=edition]').selectOption('base');
    assert.equal(await visible.count(),35);
    assert.equal(await page.locator('[data-member=flayn] [data-route-card]:visible').count(),2);
    await form.locator('[name=edition]').selectOption('paid');
    assert.equal(await visible.count(),6);
    const edition=form.locator('[name=edition]');
    const cards=page.locator('[data-member]:visible [data-route-card]:visible');
    for (const [value,total,flayn] of [['',77,3],['base',66,2],['paid',11,1]]) {
      await edition.selectOption(value);
      assert.equal(await cards.count(),total);
      assert.equal(await page.locator('[data-member=flayn] [data-route-card]:visible').count(),flayn);
      assert.equal(await page.locator('[data-member=jeritza]:visible [data-route-card]:visible').count(),value==='paid'?0:2);
    }
    await q.fill('暗飞马');
    assert.equal(await cards.count(),2);
    await form.locator('[name=group]').selectOption({label:rows.find(r=>r.id==='flayn').group});
    assert.equal(await cards.count(),1);
    await form.locator('button').click();
    await page.waitForURL(/edition=paid/);
    await page.reload();
    await activate(page.locator('[data-hits] a'));
    assert.match(page.url(),/flayn\/builds\/dark-flier/);
    await page.goBack();
    await cards.first().waitFor();
    assert.equal(await cards.count(),1);
    await activate(form.locator('a'));
    await page.waitForURL(url=>!url.search);
    assert.equal(await cards.count(),77);
    console.log('全部 77、无扩展票 66、扩展票 11 条。芙莲 3、2、1 条。重载及回退通过。');
    await page.close();
  }
});
