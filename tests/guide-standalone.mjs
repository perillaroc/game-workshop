import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { verifyAzumaMirror } from './azuma-mirror.mjs';
import { isolatedProject } from './guide-copy.mjs';
import { browserTest } from './guide-browser.mjs';
import { games, locations, read, digest } from '../scripts/guides/files.mjs';
import { published } from '../scripts/guides/urls.mjs';

const base = isolatedProject();
const env = { ...process.env, OCTOPATH_GUIDE_MODE: 'snapshot', AZUMA_GUIDE_MODE:'snapshot' };
delete env.AZUMA_GUIDE_SOURCE;
try {
  assert(!existsSync(path.join(base,'dist')));
  for (const key of Object.keys(games)) {
    const site = locations(key, base);
    assert(!existsSync(site.source));
    delete env[key.toUpperCase() + '_GUIDE_SOURCE'];
    if (key==='houses') env.HOUSES_GUIDE_MODE='snapshot';
    else delete env[key.toUpperCase() + '_GUIDE_MODE'];
    const files = JSON.parse(read(path.join(site.archive,'file-baseline.json'))).files;
    for (const file of files.filter(f => f.managed)) unlinkSync(path.join(site.pages,file.to));
  }
  const result = spawnSync(process.execPath,[process.env.npm_execpath,'run','build'],{ cwd:base, env, stdio:'inherit' });
  assert.equal(result.status,0);
  let pageCount=0;
  for (const key of Object.keys(games)) {
    const real = locations(key), copy = locations(key,base);
    const actual = published(copy);
    pageCount+=Object.keys(actual.pages).length;
    assert.deepEqual(actual,published(real));
    for (const url of Object.keys(actual.pages)) {
      const signature = site => {
        const $ = load(read(path.join(site.dist,url.slice(site.hub.length),'index.html')));
        const links = $('main a[href]').toArray().map(el => $(el).attr('href'));
        $('main script, main style').remove();
        return digest($('main').text().replace(/\s+/g,'') + JSON.stringify(links));
      };
      assert.equal(signature(real), signature(copy), url);
    }
  }
  await verifyAzumaMirror(base);
  await browserTest(async open => {
    const page = await open();
    for (const [key,term] of [['sky','黄玉之盾'],['houses','弱者之战']]) {
      const site = locations(key);
      await page.goto(site.hub);
      await page.locator('workshop-search .trigger').click();
      await page.getByRole('dialog').getByRole('searchbox').fill(term);
      await page.locator('workshop-search .result-sections a').first().waitFor();
      const hits = await page.locator('.page-result').evaluateAll(els=>els.map(a=>a.pathname));
      assert(hits.length && hits.every(h => h.startsWith(site.guide)));
      if (key === 'houses') {
        await page.keyboard.press('Escape');
        await page.getByRole('dialog').waitFor({ state:'hidden' });
        await page.getByRole('searchbox',{name:'查人物、外传或招式'}).fill('希尔凡');
        await page.locator('[aria-label=外传结果] a:visible').filter({hasText:'不被眷顾的人们'}).click();
        await page.locator('[data-event=sylvain]:visible').waitFor();
        await page.goto(site.guide+'golden-deer/leonie/builds/sniper/#sniper-example');
        assert.match(await page.locator(':target').innerText(),/拉斐尔/);
        await page.goto(site.guide+'ashen-wolves/hapi/builds/valkyrie/');
        assert.match(await page.locator('h1').innerText(),/哈琵/);
      }
    }
  },base);
  console.log('独立副本无原稿、无 dist、无生成页，恢复 60 篇，'+pageCount+' 页路径、书签、正文和链接一致，两作索引通过');
} finally { rmSync(base, { recursive:true, force:true, maxRetries:3 }); }
