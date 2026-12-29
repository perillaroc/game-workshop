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
// Exercise the publishing path even when the local preview has no site URL.
const origin = 'https://preview.invalid';
const env = { ...process.env, SITE_URL:origin, OCTOPATH_GUIDE_MODE: 'snapshot', AZUMA_GUIDE_MODE:'snapshot' };
delete env.AZUMA_GUIDE_SOURCE;
delete env.FORTUNES_GUIDE_SOURCE;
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
  const xml = load(read(path.join(base,'dist','sitemap-0.xml')), { xml:true });
  const sitemap = xml('url > loc').toArray().map(node=>xml(node).text());
  const fortunes = JSON.parse(read(path.join(base,'src/data/fortunes/catalog.json')));
  const urls = ['/games/fire-emblem-fortunes-weave/', ...fortunes.map(p => p.url)];
  for (const url of urls) {
    const target = new URL(url,origin).href;
    const page = root => load(read(path.join(root, 'dist', url, 'index.html')));
    const standalone = page(base);
    assert.equal(standalone('link[rel=canonical]').attr('href'), target);
    assert.equal(sitemap.filter(loc => loc === target).length, 1, '站点地图 ' + url);
    const content = $ => $('main').clone().find('script,style').remove().end().text().replace(/\s/g,'');
    assert.equal(content(standalone), content(page(path.resolve('.'))), url);
  }
  console.log('万紫千红独立构建', urls.length,'个地址的正文、规范地址与站点地图一致。');
  let pageCount=0;
  for (const key of Object.keys(games)) {
    const real = locations(key), copy = locations(key,base);
    const actual = published(copy);
    pageCount+=Object.keys(actual.pages).length;
    assert.deepEqual(actual,published(real));
    for (const url of Object.keys(actual.pages)) {
      const signature = site => {
        const $ = load(read(path.join(site.dist,url.slice(site.hub.length),'index.html')));
        if (key==='houses' && site===copy) {
          const target = new URL(url,origin).href;
          assert.deepEqual($('link[rel=canonical]').toArray().map(node=>node.attribs.href),[target],url);
          assert.equal(sitemap.filter(loc=>loc===target).length,1,'站点地图 '+url);
        }
        const links = $('main a[href]').toArray().map(el => $(el).attr('href'));
        $('main script, main style').remove();
        return digest($('main').text().replace(/\s+/g,'') + JSON.stringify(links));
      };
      assert.equal(signature(real), signature(copy), url);
    }
    if (key==='houses') console.log('风花雪月独立构建',Object.keys(actual.pages).length,'个内容页的完整规范地址与站点地图逐一一致。');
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
        await page.getByRole('searchbox',{name:'查人物、练法、外传、招式或配件'}).fill('希尔凡');
        await page.locator('[aria-label=外传结果] a:visible').filter({hasText:'不被眷顾的人们'}).click();
        await page.locator('[data-event=sylvain]:visible').waitFor();
        await page.goto(site.guide+'golden-deer/leonie/builds/sniper/#sniper-example');
        assert.match(await page.locator(':target').innerText(),/拉斐尔/);
        await page.goto(site.guide+'ashen-wolves/hapi/builds/valkyrie/');
        assert.match(await page.locator('h1').innerText(),/哈琵/);
        await page.goto(site.guide+'summary/teams/?chapter=21#vw');
        const plan=page.locator('[data-lineup]:visible');
        await plan.getByRole('button',{name:'没招萨米亚'}).click();
        assert.equal(await plan.locator('[data-seat] a:visible').count(),12);
        assert.equal(await plan.locator('[data-handoff] dd').first().innerText(),'锥里尔');
        await plan.getByRole('link',{name:'命中戒指',exact:true}).click();
        await page.locator('[data-gear-page=accuracy-ring]').waitFor();
        assert.equal(await page.locator('[data-used-by]').count(),77);
        await page.locator('[data-back]').click();
        await page.waitForURL(url=>url.hash==='#vw' && url.search==='?chapter=21');
      }
    }
  },base);
  console.log('独立副本无原稿、无 dist、无生成页，恢复 60 篇，'+pageCount+' 页路径、书签、正文和链接一致，两作索引通过');
} finally { rmSync(base, { recursive:true, force:true, maxRetries:3 }); }
