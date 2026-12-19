import assert from 'node:assert/strict';
import path from 'node:path';
import { load } from 'cheerio';
import { read } from '../scripts/guides/files.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
import { importHouses } from '../scripts/guides/source.mjs';
import { activate, browserTest, fits, houses } from './guide-browser.mjs';

const { people } = housesSnapshot(importHouses()).panels.learnsets;
const lookup = houses.guide + 'reference/learnsets/';
const ranks = ['D','D+','C','C+','B','B+','A','A+','才能开花'];
const index = new Map();
let count = 0;
for (const p of people) {
  const file = new URL(p.url,'http://localhost').pathname.slice(houses.guide.length);
  const $ = load(read(path.join(houses.dist,'guide',file,'index.html')));
  const links = $('#personal-skills a[data-skill]').toArray();
  for (const g of p.groups) for (const skill of g.skills) {
    const el = $(links.shift());
    const url = new URL(el.attr('href'),'http://localhost');
    assert.equal(url.pathname,lookup);
    assert.equal(url.hash,'#skill-match');
    assert.equal(url.searchParams.get('skill'),skill.name);
    assert.equal(url.searchParams.get('category'),g.category);
    assert.equal(url.searchParams.get('learner'),p.id);
    assert.equal(el.text(),skill.label);
    assert.equal(el.attr('data-level'),skill.level);
    assert.equal(el.attr('data-skill'),skill.english);
    const i = ranks.indexOf(skill.level);
    assert(i >= 0,skill.label);
    if (!index.has(skill.name)) index.set(skill.name,{ english:skill.english, rows:[] });
    index.get(skill.name).rows.push({ id:p.id, label:skill.label, i });
    count++;
  }
  assert.equal(links.length,0);
}
assert.equal(count,423);
assert.equal(index.size,74);
console.log('40 人的 ' + count + ' 条招式链接与习得表一致');

await browserTest(async open => {
  for (const size of [[375,812],[1440,900]]) {
    const page = await open(size);
    const L = selector => page.locator(selector);
    const row = id => L('[data-learn=' + id + ']');
    const results = L('[data-learn]:visible');
    const search = L('[name=skill]');
    const expand = async () => {
      const details = L('.lookup-search');
      if (!await details.evaluate(el=>el.open)) await activate(details.locator('summary'));
    };
    const ids = () => results.evaluateAll(els=>els.map(el=>el.dataset.learn));
    await page.goto(houses.guide + 'golden-deer/leonie/?from=academy&house=gd&chapter=7#personal-skills');
    await activate(L('#personal-skills [data-move="近距离连射"]'));
    assert.deepEqual(await ids(),['cyril','leonie']);
    assert(await row('leonie').locator('[data-origin]').isVisible());
    assert.match(await row('leonie').innerText(),/可出击/);
    assert.match(await row('cyril').innerText(),/不能上场/);
    assert.match(await L('[data-match-note]:visible').innerText(),/没有其他可上场/);
    assert.match(await L('[data-match-title]').innerText(),/近距离连射.*Point-Blank Volley/);
    await L('[name=available]').check();
    assert.deepEqual(await ids(),['leonie']);
    await page.reload();
    assert.deepEqual(await ids(),['leonie']);
    await L('[name=available]').uncheck();
    await activate(L('[data-edit-progress]'));
    await L('[data-pick-chapter]').selectOption('8');
    await Promise.all([page.waitForURL(u=>u.searchParams.get('chapter')==='8'),L('[data-pick-progress] button').click()]);
    assert.deepEqual(await ids(),['cyril','leonie']);
    assert.match(await row('cyril').innerText(),/需已在队/);
    assert.match(await L('[data-match-note]:visible').innerText(),/还可考虑锥里尔/);
    await activate(row('cyril').locator('h3 a'));
    assert.match(await L('[data-progress-label]').innerText(),/金鹿.*第 8 章/);
    await activate(L('[data-back]'));
    assert(page.url().endsWith('summary/teams/?house=gd&chapter=8#academy'));

    await page.goto(lookup + '?from=teams&route=am&chapter=13&skill=Warp#skill-match');
    assert.deepEqual(await ids(),['lysithea','linhardt','manuela']);
    assert.equal(await L('[data-learn]:visible [data-field=out]').count(),3);
    assert.match(await L('[data-match-note]:visible').innerText(),/无法部署/);
    await L('[name=available]').check();
    assert.equal(await results.count(),0);
    assert.match(await L('[data-hits]').innerText(),/已隐藏/);
    await L('[name=available]').uncheck();
    await L('[data-lookup] [name=dlc]').check();
    assert.deepEqual(await ids(),['lysithea','linhardt','manuela','hapi']);
    await activate(row('hapi').locator('h3 a'));
    assert.equal(new URL(page.url()).searchParams.get('dlc'),'1');
    assert.match(await L('[data-field-title]').innerText(),/不能上场/);

    await page.goto(lookup + '?from=teams&route=cf&chapter=13&skill=疾风横扫#skill-match');
    assert.equal(await row('jeritza').locator('[data-field]').innerText(),'可出击');
    await expand();
    await search.fill('伊艾里扎');
    assert.deepEqual(await ids(),['jeritza']);
    await search.fill('史莱姆B');
    assert.match(await L('[data-match-note]:visible').innerText(),/仅此一人/);
    await L('[name=category]').selectOption('信仰');
    assert.equal(await results.count(),0);
    await L('[name=category]').selectOption('');
    await search.fill('phys');
    assert((await results.count())>0);
    await fits(page);

    if (size[0] === 1440) {
      await page.goto(lookup);
      assert.equal(await results.count(),40);
      for (const [name,{english,rows}] of index) {
        const expected = rows.sort((a,b)=>a.i-b.i).map(r=>[r.id,r.label]);
        for (const text of [name,english.toLowerCase()]) {
          await search.fill(text);
          const actual = await L('[data-learn]:visible [data-skill]:visible')
            .evaluateAll(els=>els.map(a=>[a.closest('[data-learn]').dataset.learn,a.innerText]));
          assert.deepEqual(actual,expected,text);
        }
      }
      await search.fill('');
      await L('[data-lookup] [name=dlc]').uncheck();
      assert.equal(await results.count(),35);
      assert(await row('jeritza').isVisible());
      await page.reload();
      assert.equal(await results.count(),35);
      console.log('74 组中英文精确查询逐个核对角色、顺序和门槛通过');
    }
    console.log(size.join('×'),'雷欧妮到锥里尔、切换章节、过滤出击、传送、免费更新与带进度返回通过');
    await page.close();
  }
});
