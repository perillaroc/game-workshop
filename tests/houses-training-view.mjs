import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activate, browserTest, fits } from './guide-browser.mjs';
import { capture, views } from './houses-planner-utils.mjs';

const { panels } = JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
// Each row starts with an empty browser profile and a hypothetical in-game situation.
const cases = [
  ['本班','marianne','ignatz','house=gd&chapter=4',1,/信仰 C.*远程圣疗/,/治疗之杖或留空/,'信仰 C · 远程圣疗'],
  ['跨班晚招','leonie','ashe','house=bl&chapter=11',2,/战马骑士.*箭术 A.*近距离连射/,/破坏射击协助/,'箭术 A · 近距离连射'],
  ['男主角','byleth','felix','house=bl&chapter=9',3,/贝雷特.*格斗 A.*综合格斗家/,/保留默认剧情剑职/,'格斗 A · 综合格斗家'],
  ['女主角','byleth','ingrid','house=bl&chapter=9',3,/贝雷丝.*枪 C、飞行 D.*飞马骑士/,/保留默认剧情剑职/,'枪 C、飞行 D · 飞马骑士'],
  ['教会','shamir','leonie','house=gd&chapter=9',2,/保持狙击手.*精通猎箭齐发/,/战技选强弓、曲射/,'狙击手精通 · 猎箭齐发','career'],
  ['免费更新','jeritza','edelgard','route=cf&chapter=13',2,/补剑到 A.*疾风横扫/,/继续用死神骑士/,'剑 A · 疾风横扫'],
  ['扩展票','balthus','raphael','house=gd&chapter=9&dlc=1',2,/手甲.*优先格斗 A/,/晚招已是拳斗士/,'格斗 A · 综合格斗家'],
];

await browserTest(async open => {
  for (const size of views) {
    for (const [label,id,other,progress,stage,plan,backup,goal,category='subject'] of cases) {
      const page = await open(size);
      const L = selector => page.locator(selector);
      const card = '[data-officer=' + id + ']';
      const journal = selector => L('#journal ' + selector);
      const field = name => journal('[data-log-field=' + name + ']');
      const record = () => activate(L(card + ' [data-log-person=' + id + ']'));
      const path = panels.characters.rows.find(r => r.id === id).url.split('#')[0];
      const from = progress.startsWith('route=') ? 'teams' : 'academy';
      await page.goto(path + '?from=' + from + '&' + progress + '#' + id);
      await L(card + ' [data-log-person]').waitFor();
      assert.match(await L(card).innerText(),backup,label);
      const row = card + ' [data-training="' + stage + '"]';
      await L(card + ' [data-training-stage]').selectOption(String(stage));
      assert.match(await L(row).innerText(),plan,label);
      await capture(page,label + '-培养',row);

      await activate(L(card + ' [data-compare-person]'));
      await L('#compare [data-study]').first().waitFor();
      assert.equal(await L('#compare [data-side=left]').inputValue(),id);
      await L('#compare [data-side=right]').selectOption(other);
      await L('#compare [data-study]').nth(1).waitFor();
      await L('#compare [data-candidate=' + id + '] [data-study]').waitFor();
      await L('#compare [data-candidate=' + other + '] [data-study]').waitFor();
      await fits(page);
      await activate(L('#compare [data-study]').first());
      await record();
      await journal('[data-profile-name=create]').fill('示例 · ' + label);
      await activate(journal('[data-profile-action=create]'));
      await field('person').waitFor();
      assert.equal(await field('person').inputValue(),id);
      await field('category').selectOption(category);
      await field('goal').fill(goal);
      await activate(journal('[data-journal-focus=goal]'));
      await journal('[data-journal-focus=goal-status]').waitFor();
      await activate(journal('[data-log-section=people] a').filter({hasText:'的培养页'}).first());
      await L(card).waitFor();
      await page.reload();
      for (const [key,value] of new URLSearchParams(progress)) {
        assert.equal(new URL(page.url()).searchParams.get(key),value,label + ' ' + key);
      }
      await record();
      await field('goal').waitFor();
      assert.equal(await field('person').inputValue(),id);
      assert.equal(await field('goal').inputValue(),goal);
      assert.equal(await field('category').inputValue(),category);
      await capture(page,label + '-刷新后目标','#journal [data-log-section=people]');
      console.log(size[0],label,id,other,progress,goal,'刷新后记录一致');
      await page.close();
    }
  }
});
