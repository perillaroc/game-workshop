import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activate, browserTest, fits } from './guide-browser.mjs';
import { capture, views } from './houses-planner-utils.mjs';

const { panels } = JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
// Each row starts with an empty browser profile and a hypothetical in-game situation.
const cases = [
  ['本班','marianne','ignatz','house=gd&chapter=4'],
  ['跨班晚招','leonie','ashe','house=bl&chapter=11'],
  ['男主角','byleth','felix','house=bl&chapter=9'],
  ['女主角','byleth','ingrid','house=bl&chapter=9'],
  ['教会','shamir','leonie','house=gd&chapter=9'],
  ['免费更新','jeritza','edelgard','route=cf&chapter=13'],
  ['扩展票','balthus','raphael','house=gd&chapter=9&dlc=1'],
];

await browserTest(async open => {
  for (const size of views) {
    for (const [label,id,other,progress] of cases) {
      const page = await open(size);
      const L = selector => page.locator(selector);
      const card = '[data-officer=' + id + ']';
      const path = panels.characters.rows.find(r => r.id === id).url.split('#')[0];
      const from = progress.startsWith('route=') ? 'teams' : 'academy';
      await page.goto(path + '?from=' + from + '&' + progress + '#' + id);
      await L(card).waitFor();
      const builds=panels[id].builds.routes;
      const cards=L(card+' [data-build-card]');
      assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.href)),
        builds.map(b=>new URL(b.url+'?from='+from+'&'+progress,page.url()).href));
      await capture(page,label+'-路线',card+' .build-options');
      await activate(L(card + ' [data-compare-person]'));
      await L('#compare [data-study]').first().waitFor();
      assert.equal(await L('#compare [data-side=left]').inputValue(),id);
      await L('#compare [data-side=right]').selectOption(other);
      await L('#compare [data-study]').nth(1).waitFor();
      await L('#compare [data-candidate=' + id + '] [data-study]').waitFor();
      await L('#compare [data-candidate=' + other + '] [data-study]').waitFor();
      await fits(page);
      await activate(L('#compare [data-study]').first());
      await page.reload();
      for (const [key,value] of new URLSearchParams(progress)) {
        assert.equal(new URL(page.url()).searchParams.get(key),value,label + ' ' + key);
      }
      await L(card).waitFor();
      assert.equal(await L('[data-open-journal],input[type=file]').count(),0);
      console.log(size[0],label,id,other,progress,'对比后可重新查阅');
      await page.close();
    }
  }
});
