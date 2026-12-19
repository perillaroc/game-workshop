import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { browserTest, houses } from './guide-browser.mjs';

const dir = process.env.GUIDE_SCREENSHOTS;
if (dir) mkdirSync(dir, { recursive:true });
const teams = houses.guide + 'summary/teams/';
const pages = {
  专区:houses.hub,
  黑鹫11:teams + '?house=be&chapter=11#academy',
  银雪12:teams + '?house=be&route=ss&chapter=12#academy',
  苍月13:teams + '?chapter=13#am',
  青狮9:teams + '?house=bl&chapter=9#academy',
  金鹿10:teams + '?house=gd&chapter=10#academy',
  红花12:teams + '?house=be&route=cf&chapter=12#academy',
  红花17:teams + '?chapter=17#cf',
  外传查询:houses.guide + 'reference/recruitment/?house=be&chapter=9&person=不被眷顾的人们#events',
  阿罗伊斯:houses.guide + 'church/alois/?from=academy&house=be&chapter=11#alois',
  手册开头:houses.guide + 'introduction/',
  人物名册:houses.guide + 'characters/?from=academy&house=be&chapter=11&name=阿罗伊斯',
  试算阿罗伊斯:houses.guide + 'church/alois/?from=academy&house=be&chapter=11&unit=alois&amount=12#alois',
  试算希尔妲:houses.guide + 'reference/recruitment/?house=be&route=ss&chapter=12&unit=hilda&amount=17&bond=C%2B&rank=D#trial',
  杜笃13:houses.guide + 'blue-lions/dedue/?from=teams&route=am&chapter=13#dedue',
  培养目标:houses.guide + 'church/alois/?from=academy&house=be&chapter=11#training-goal',
  下一战留弓:houses.guide + 'characters/?from=academy&house=bl&chapter=12#bow-pair',
  固定到场:houses.guide + 'characters/?from=teams&route=am&chapter=13#bow-pair',
  战斗预报:houses.guide + 'characters/?from=teams&route=cf&chapter=13#bow-pair',
  雷欧妮招式:houses.guide + 'golden-deer/leonie/?from=academy&house=gd&chapter=7#personal-skills',
  连射反查:houses.guide + 'reference/learnsets/?from=academy&house=gd&chapter=7&skill=近距离连射&category=个人战技&learner=leonie#skill-match',
  传送反查:houses.guide + 'reference/learnsets/?from=teams&route=am&chapter=13&skill=传送&learner=lysithea#skill-match',
  招募起步:houses.guide + 'reference/recruitment/#trial',
  习得查询:houses.guide + 'reference/learnsets/#skill-match',
};

function measure() {
  const box = selector => {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    if (rect?.height) return [Math.round(rect.y), Math.round(rect.bottom)];
  };
  // Tables and the chapter rail are allowed to scroll inside their own boxes.
  const area = document.querySelector('.guide-reader') ?? document.querySelector('.field') ?? document.querySelector('.sl-markdown-content');
  const elements = area.querySelectorAll('article,button,summary,select,form,nav,h2,h3,.agenda,header,p,.tool-actions,.planner,fieldset,.tool-check,.slots a,output');
  const clipped = Array.from(elements)
    .filter(el => el.getBoundingClientRect().height && el.clientWidth > 10 && el.scrollWidth > el.clientWidth + 3)
    .map(el => [el.tagName, el.className, el.textContent.trim().slice(0, 14), el.clientWidth, el.scrollWidth]);
  return {
    theme:document.documentElement.dataset.theme, px:getComputedStyle(document.documentElement).fontSize,
    overflow:document.documentElement.scrollWidth - innerWidth, clipped,
    save:box('[data-save]'), invitation:box('[data-task=alois] h3 a'), story:box('[data-branch-story] summary'),
    search:box('.field-banner a[href="#school-search"]'), back:box('[data-back]'),
    result:box('[data-verdict]'), comparison:box('[data-advice-title]'), tip:box('[data-match-note]'),
    cyril:box('[data-learn=cyril]'), leonie:box('[data-learn=leonie]'),
  };
}

function capture(label, width, theme, font) {
  if (!dir) return false;
  if (theme === 'light') return font === 100 && [375,1440].includes(width);
  if (font === 100) return width === 375 && ['专区','黑鹫11','苍月13','试算阿罗伊斯','固定到场','连射反查'].includes(label);
  return [320,375].includes(width) && ['黑鹫11','外传查询','试算希尔妲','战斗预报','传送反查'].includes(label);
}

const results = [];
await browserTest(async open => {
  for (const [w,h] of [[320,740],[375,812],[768,1024],[1440,900]]) {
    for (const colorScheme of ['light','dark']) {
      for (const font of [100,125]) {
        const page = await open([w,h], { colorScheme });
        if (font !== 100) await page.addInitScript(value => {
          document.addEventListener('DOMContentLoaded', () => {
            document.documentElement.style.setProperty('font-size', value + '%', 'important');
          });
        }, font);
        for (const [label,url] of Object.entries(pages)) {
          const response = await page.goto(url);
          assert.equal(response.status(), 200, url);
          await page.evaluate(() => document.fonts.ready);
          if (label === '战斗预报') await page.evaluate(() => {
            const box = document.querySelector('.forecast');
            box.open = true;
            box.querySelector('[data-hp]').value='35';
            for (const [i,el] of [...box.querySelectorAll('[data-forecast]')].entries()) {
              el.querySelector('[data-damage]').value = i ? '18' : '17';
              el.querySelector('[data-strikes]').value = '2';
              el.querySelector('[data-hit]').value = i ? '91' : '86';
            }
            box.dispatchEvent(new Event('input'));
            box.scrollIntoView();
          });
          const result = await page.evaluate(measure);
          assert.equal(result.theme, colorScheme, label);
          assert.equal(result.px, 16 * font / 100 + 'px', label);
          results.push({ label, w, h, font, ...result });
          if (!capture(label,w,colorScheme,font)) continue;
          if (label === '外传查询') await page.locator('[data-event=sylvain] summary').click();
          const suffix = colorScheme === 'dark' ? '-深色-' + font : '';
          await page.screenshot({ path:path.join(dir, label + '-' + w + suffix + '.png') });
        }
        await page.close();
      }
    }
  }
});
if (dir) writeFileSync(path.join(dir, '布局结果.json'), JSON.stringify(results, null, 2) + '\n');
const issues = results.filter(r => r.overflow > 0 || r.clipped.length);
assert.deepEqual(issues.slice(0, 3), [], '版面存在溢出或裁切，共 ' + issues.length + ' 组');
for (const row of results.filter(r => r.font === 100 && r.w >= 375)) {
  const keys = { 试算阿罗伊斯:['result'], 试算希尔妲:['result'], 固定到场:['comparison'], 连射反查:['tip','cyril','leonie'] };
  for (const key of keys[row.label] ?? []) {
    const rect = row[key];
    assert(rect && rect[0] >= 0 && rect[1] <= row.h, key + ' 超出首屏 ' + JSON.stringify(row));
  }
}
const branch = results.filter(r => r.label === '黑鹫11');
for (const row of branch) {
  for (const key of ['save','story','invitation']) {
    const rect = row[key];
    assert(rect && rect[0] >= 0 && rect[1] <= row.h, key + ' 超出首屏 ' + JSON.stringify(row));
  }
}
console.table(branch.filter(r => r.theme === 'light').map(({w,font,save,story,invitation}) => ({ w,font,save,story,invitation })));
console.log(results.length + ' 组布局、深浅两色与两档字号通过，黑鹫第 11 章首屏可见留档、分线和邀请');
