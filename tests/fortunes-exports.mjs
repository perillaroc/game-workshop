// Validate the on-disk reports that will travel without the site or its sources.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { load } from 'cheerio';
import { chromium } from 'playwright';
import { root } from '../scripts/fortunes/import.mjs';
import { questionTitle } from '../scripts/fortunes/validate.mjs';
import { stageId } from '../src/lib/fortunes/planning.mjs';

const read = path => readFileSync(path, 'utf8');
const { facts, pages } = JSON.parse(read(join(root, 'src/data/fortunes/library.json')));
const folder = resolve(process.argv[2] ?? 'output/调研表');
const book = resolve(process.argv[3] ?? 'output/pdf/万紫千红-出击与培养手册.html');
const tables = new Map();
const used = new Set();
for (const file of readdirSync(folder).filter(v => /^\d{2}-.*\.tsv$/.test(v))) {
  const id = Number(file.slice(0,2));
  assert(!tables.has(id), file+' 重号');
  const text = read(join(folder, file));
  assert.equal(text[0],'\ufeff',file);
  assert(!/\ufffd|\b(?:NaN|undefined|null)\b|\[object Object\]/.test(text),file);
  const [head, ...rows] = text.slice(1).replace(/\r?\n$/,'').split(/\r?\n/).map(row => row.split('\t'));
  assert.equal(head.length,new Set(head).size, file+' 列名冲突');
  const column = head.findIndex(t => t.endsWith('依据ID'));
  if (id !== 15) assert(column >= 0, file+' 缺来源列');
  for (const [i, row] of rows.entries()) {
    assert.equal(row.length,head.length,file+' 行 '+(i+2));
    if (column >= 0) for (const k of row[column].split(' ')) used.add(k);
    for (const cell of row) assert(!/^\s*[=+@-]/.test(cell) || /^[+-]?\d+(?:\.\d+)?$/.test(cell),file+' 可能被作为公式的文本 '+cell);
  }
  tables.set(id, rows);
}
assert.deepEqual([...tables.keys()].sort((a,b) => a-b),Array.from({length:41},(_,i)=>i+1));
const col = (id, positions = [0]) => tables.get(id).map(row=>positions.map(i => row[i]).join('/')).sort();
assert.deepEqual(col(1), facts.people.map(v=>v.id).sort());
assert.deepEqual(col(4,[0,1]), col(35,[0,3]));
assert.deepEqual(col(14),pages.map(v=>v.id).sort());
assert.deepEqual(col(17),col(41));
assert.deepEqual(col(41),facts.builds.map(b=>b.id).sort());
const urls=new Map(facts.sources.map(s=>[s.id,s.url]));
assert.deepEqual(col(15),[...used].sort());
for (const [key,,,url,,count,items] of tables.get(15)) {
  assert.equal(url,urls.get(key),key);
  assert.equal(items.split(' ').length,Number(count),key);
}
console.log(tables.size+' 份调研表，'+[...tables.values()].reduce((a,t)=>a+t.length,0)+' 行，'+used.size+' 个引用条目，逐场与逐练法对应通过');

const $=load(read(book));
assert.equal($('script').length,0);
const ids = $('.paper').toArray().map(el=>el.attribs.id);
assert.equal(ids.length,new Set(ids).size);
for (const key of [...facts.progress.map(stageId),...facts.builds.map(v=>v.id),...facts.profiles.filter(v=>v.access==='deity').map(v=>v.id)]) {
  assert(ids.includes(key),key+' 未进入手册');
}
const outgoing=new Set(urls.values());
$('a[href]').each((_,el)=>{
  const href=el.attribs.href;
  assert(href.startsWith('#')?ids.includes(href.slice(1)):outgoing.has(href),href);
});
$('.paper').each((i,el)=>{
  assert.equal($(el).find('h1').length,1,ids[i]);
  for(const heading of $(el).find('h1,h2,h3').toArray())assert(!questionTitle.test($(heading).text()),ids[i]);
  assert($(el).find('footer').text().includes(String(i+1).padStart(3,'0')+' / '+ids.length),ids[i]);
});
const file=book.replace(/\.html$/,'.pdf');
assert.equal(readFileSync(file).subarray(0,5).toString(),'%PDF-');
const executablePath=process.env.CHROMIUM_PATH;
const channel=!executablePath && process.platform==='win32' && !existsSync(chromium.executablePath())?'msedge':undefined;
const browser=await chromium.launch({executablePath,channel});
try {
  const p=await browser.newPage({javaScriptEnabled:false,offline:true});
  await p.goto(pathToFileURL(book).href);
  for (const width of [320,375,768,1440]) {
    await p.setViewportSize({width,height:900});
    const over=await p.evaluate(()=>Array.from(document.querySelectorAll('.paper')).filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.id));
    assert.deepEqual(over,[],width+' 手册横向溢出');
  }
  for (const [from,to] of [['cover','routes'],['routes','war-leda-3'],['war-leda-3','training']]) {
    await p.locator('#'+from+' a[href="#'+to+'"]').first().click();
    await p.waitForURL(location => location.hash === '#'+to, { timeout: 6500 });
  }
  console.log('手册 '+ids.length+' 页，'+$('a[href^="#"]').length+' 处内链，'+$('a[href^="https://"]').length+' 处资料链接，四档宽度、断网与无脚本回跳通过');
} finally {
  await browser.close();
}
