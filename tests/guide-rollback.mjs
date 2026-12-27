// Exercise one-game rollback only in disposable copies. No checkout/reset operations.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { root, locations, digest, normalize, read, reviewedGuide } from '../scripts/guides/files.mjs';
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
    const reviewed = reviewedGuide(locations(key)).files;
    // Restore retained pages too if a reviewed revision changed their contents.
    const restored = files.filter(f => f.managed || reviewed.find(page=>page.route===f.route).sha256LF!==f.sha256LF).map(f => {
      const md = path.join(revert.pages,f.from), mdx = path.join(revert.pages,f.to);
      assert(md.startsWith(revert.pages + path.sep) && mdx.startsWith(revert.pages + path.sep));
      if (f.managed) assert(!existsSync(md));
      else assert.equal(md,mdx);
      const expected = f.managed ? managedPages.find(p=>p.to===f.to) : reviewed.find(p=>p.route===f.route);
      assert.equal(digest(read(mdx)),expected.sha256LF);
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
        const active = site===keep && site.key==='houses';
        const actor = active && JSON.parse(read(snapshot(other))).panels.characters.rows.find(p=>p.url.split('#')[0]===f);
        const revised = active && reviewedGuide(locations('houses')).pages.find(p=>site.guide+p.route===f);
        const title = actor ? actor.name+' · 培养路线' : revised?.meta?.title ?? baseline.pages[f].title;
        assert.equal(now.pages[f].title,title,f);
        for (const h of baseline.pages[f].headings) {
          const heading=h.id==='_top' ? {...h,title} : h;
          assert.deepEqual(now.pages[f].headings.find(x=>x.id === h.id),heading,f + '#' + h.id);
        }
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
    if (key==='houses') {
      // Reapply the checked-in snapshot and importer to this same rolled-back copy.
      for (const {md} of restored) unlinkSync(md);
      for (const folder of ['src','scripts','astro.config.mjs']) {
        cpSync(path.join(root,folder),path.join(base,folder),{recursive:true});
      }
      const retry=spawnSync(process.execPath,[process.env.npm_execpath,'run','build'],{env,cwd:base,stdio:'inherit'});
      assert.equal(retry.status,0,'重新部署新版快照');
      assert.equal(digest(read(snapshot(key))),digest(read(path.join(root,'src/data/houses-guide.json'))));
      assert.deepEqual(published(revert),published(locations(key)));
      assert.equal(digest(read(snapshot(other))),retained);
      await browserTest(async open=>{
        const page=await open([375,812]);
        await page.goto(revert.guide+'summary/teams/?chapter=19#vw');
        const plan=page.locator('[data-lineup]:visible');
        assert.equal(await plan.locator('[data-seat] a:visible').count(),11);
        await activate(plan.getByRole('link',{name:'知识宝珠',exact:true}));
        await page.locator('[data-gear-page=knowledge-gem]').waitFor();
        await activate(page.locator('[data-back]:visible'));
        assert(page.url().endsWith('?chapter=19#vw'));
      },base);
      console.log('同一副本已从初始版本恢复至 40 人、77 条培养路线，翠风阵容与配件往返通过。');
    }
    console.log('回退验证通过',key,restored.length,'篇恢复，保留',other,'的原快照、搜索与往返');
  } finally { rmSync(base, { recursive:true, force:true, maxRetries:3 }); }
}
