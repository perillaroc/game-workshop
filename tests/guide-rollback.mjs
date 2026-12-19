// Exercise one-game rollback only in disposable copies. No checkout/reset operations.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { root, locations, digest, normalize, read } from '../scripts/guides/files.mjs';
import { published } from '../scripts/guides/urls.mjs';
import { browserTest, activate } from './guide-browser.mjs';
import { isolatedProject } from './guide-copy.mjs';
import { checkPageSet } from './guide-supplements.mjs';

const original = 'c974bec8fa111ce4901f2f83307bafd95605ff6f';
for (const key of ['sky','houses']) {
  const base = isolatedProject();
  try {
    const other = key === 'sky' ? 'houses' : 'sky';
    const revert = locations(key,base), keep = locations(other,base);
    const snapshot = name => path.join(base, 'src/data', name + '-guide.json');
    const retained = digest(read(snapshot(other)));
    const { files } = JSON.parse(read(path.join(revert.archive, 'file-baseline.json')));
    const { managedPages } = JSON.parse(read(snapshot(key)));
    const restored = files.filter(f => f.managed).map(f => {
      const md = path.join(revert.pages,f.from), mdx = path.join(revert.pages,f.to);
      assert(md.startsWith(revert.pages + path.sep) && mdx.startsWith(revert.pages + path.sep));
      assert(!existsSync(md));
      assert.equal(digest(read(mdx)),managedPages.find(p => p.to === f.to)?.sha256LF);
      const name = path.relative(base,md).replaceAll('\\','/');
      const body = execFileSync('git',['show',original + ':' + name],{ cwd:root,encoding:'utf8' });
      assert.equal(digest(normalize(body)),f.sha256LF);
      return { md, mdx, body };
    });
    const edit = (file, change) => {
      const target = path.join(base,file);
      const before = read(target), after = change(before);
      assert.notEqual(before,after,file);
      writeFileSync(target,after);
    };
    edit('astro.config.mjs', text => text.replace("['sky', 'houses']", "['" + other + "']"));
    edit('src/lib/field-guides.ts', text => text.replace("  '" + revert.id + "': '" + key + "',\n", '')
      .replace('typeof fieldGuides[keyof typeof fieldGuides]', "'sky' | 'houses'"));
    for (const {md,mdx,body} of restored) {
      unlinkSync(mdx);
      writeFileSync(md,body,{flag:'wx'});
    }
    unlinkSync(snapshot(key));
    for (const name of ['content-inventory','file-baseline','url-baseline']) unlinkSync(path.join(revert.archive,name + '.json'));
    const env = { ...process.env, SKY_GUIDE_MODE:'snapshot', HOUSES_GUIDE_MODE:'snapshot', OCTOPATH_GUIDE_MODE:'snapshot' };
    for (const task of ['check','build']) {
      const run = spawnSync(process.execPath,[process.env.npm_execpath,'run',task],{ env,cwd:base,stdio:'inherit' });
      assert.equal(run.status,0,task);
    }
    assert(!existsSync(snapshot(key)));
    assert.equal(digest(read(snapshot(other))),retained);
    for (const site of [revert,keep]) {
      const archive = locations(site.key).archive;
      const baseline = JSON.parse(read(path.join(archive,'url-baseline.json')));
      const now = published({ ...site,archive });
      checkPageSet(site,now.pages,baseline.pages,site===keep);
      assert.deepEqual(now.redirects,baseline.redirects);
      for (const f of Object.keys(baseline.pages)) {
        assert.equal(now.pages[f].title,baseline.pages[f].title,f);
        for (const h of baseline.pages[f].headings) assert.deepEqual(now.pages[f].headings.find(x=>x.id === h.id),h,f + '#' + h.id);
        for (const id of baseline.pages[f].content) assert(now.pages[f].content.includes(id), f + '#' + id);
      }
    }
    await browserTest(async open => {
      const page = await open();
      await page.goto(revert.hub);
      await page.locator('.game-banner').waitFor();
      assert.equal(await page.locator('.field').count(),0);
      await page.goto(keep.hub);
      await page.locator('.field').waitFor();
      await activate(page.locator('workshop-search .trigger'));
      await page.getByRole('dialog').getByRole('searchbox').fill(other === 'sky' ? '黄玉之盾' : '弱者之战');
      await page.locator('workshop-search .result-sections a').first().waitFor();
      const hits = await page.locator('.page-result').evaluateAll(els => els.map(a => a.pathname));
      assert(hits.length && hits.every(h => h.startsWith(keep.guide)));
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({state:'hidden'});
      if (other === 'sky') {
        await activate(page.locator('.rail a[href*="/bose/"]'));
        await activate(page.locator('[data-time="2"]'));
        await activate(page.locator('[data-plan="shield-scherazard"]'));
        await activate(page.locator('[data-plan-result]:visible a[href*="olivier/"]'));
        await activate(page.locator('[data-plan-result]:visible .back'));
        await page.locator('[data-plan="shield-scherazard"][aria-current]').waitFor();
      } else {
        await activate(page.locator('[data-war=am]'));
        await activate(page.getByText('查杜笃归队条件'));
        await activate(page.locator('[data-back]'));
        await page.locator('[data-deployment=am]:visible').waitFor();
      }
    },base);
    console.log('回退验证通过',key,restored.length,'篇恢复，保留',other,'的原快照、搜索与往返');
  } finally { rmSync(base, { recursive:true, force:true, maxRetries:3 }); }
}
