// Compare the manuscript directly with the static page. No importer or generated JSON.
import assert from 'node:assert/strict';
import path from 'node:path';
import { load } from 'cheerio';
import { locations, read, digest, reviewedGuide } from '../scripts/guides/files.mjs';

const key = process.argv[2];
const site = locations(key, process.env.GUIDE_PROJECT);
const source = read(process.env[key.toUpperCase() + '_GUIDE_SOURCE'] || locations(key).source);
const baseText = key==='houses' ? source.replace(/<!-- builds:[a-z0-9-]+ -->[\s\S]*?<!-- \/builds -->/g,'') : source;
const lines = baseText.trimEnd().split('\n');
const baseline = reviewedGuide(site);
const counts = { headings:0, tables:0, cells:0, lines:0, anchors:0, links:0, sources:0, folds:0 };
const compact = text => text.replace(/\s+/g,'').replaceAll('**','').replace(/[‘’]/g,"'").replace(/[“”]/g,'"');
const markdown = /\[([^\]]*)\]\(((?:https?:\/\/|#|\/)(?:[^()\s]|\([^()\s]*\))+)\)/g;
const plain = line => compact(line.replace(markdown, '$1').replace(/\\\|/g,'|'));
const start = p => !p.line ? -1 : p.entry ? lines.indexOf('<a id="' + p.entry + '"></a>') : 0;
const pages = baseline.pages.filter(p => p.line);
const panelCounts = { quick:0, options:0, steps:0, people:0, lessons:0, skills:0, states:0 };
const panelTargets = new Set();
const compare = (actual, expected, at) => {
  if (actual === expected) return;
  let i = 0;
  while (i < actual.length && actual[i] === expected[i]) i++;
  throw new Error(at + ' 字符 ' + i + '，原稿 ' + expected.slice(i, i + 75) + '，页面 ' + actual.slice(i, i + 75));
};
for (const page of baseline.pages) {
  const url = site.guide + page.route;
  const $ = load(read(path.join(site.dist, 'guide', page.route, 'index.html')));
  const custom = $('.guide-original');
  const content = custom.length ? custom : $('.sl-markdown-content');
  assert.equal(content.length,1,url);
  content.find('.sl-anchor-link,script,style').remove();
  custom.children('summary').remove();
  const first = start(page);
  const last = pages[pages.indexOf(page) + 1];
  if (page.line) assert(first >= 0, url);
  const sourceLines = page.line ? lines.slice(first, last ? start(last) : undefined) : [];
  const block = [...sourceLines, ...page.directory ?? []];
  if (key === 'sky' && /^progress-\d$/.test(page.entry)) {
    const links = list => list.flatMap(l => [...l.matchAll(/\]\(#(c\d+-\d+-\d+)\)/g)].map(m => m[1]));
    const quick = links(sourceLines.filter(l => l.startsWith('**本章逐孔配装**')));
    const alternatives = sourceLines.slice(sourceLines.indexOf('<a id="' + page.entry + '-loadouts"></a>') + 1);
    const next = alternatives.findIndex(l => l.startsWith('<a id='));
    const options = links(alternatives.slice(0, next < 0 ? undefined : next));
    for (const [attr, ids] of [['quick',quick],['option',options]]) {
      const anchors = $('[data-' + attr + ']').toArray();
      assert.deepEqual(anchors.map(a => a.attribs['data-' + attr]), ids, url);
      for (const [i, a] of anchors.entries()) {
        const href = new URL(a.attribs.href,'https://site.invalid');
        assert.equal(href.pathname + href.hash,baseline.anchors[ids[i]],url);
      }
    }
    panelCounts.quick += quick.length;
    panelCounts.options += options.length;
    options.forEach(id => panelTargets.add(id));
  }
  if (key === 'sky' && /^c\d+$/.test(page.entry)) {
    const steps = sourceLines.flatMap(l => l.match(/^<a id="(c\d+-\d+-\d+)"><\/a>/)?.[1] ?? []);
    assert.deepEqual($('[data-step]').toArray().map(e => e.attribs['data-step']), steps, url);
    panelCounts.steps += steps.length;
  }
  if (key === 'houses' && $('[data-officer]').length) {
    const id = page.entry;
    const text = compact($('[data-officer]').text());
    for (const prefix of ['**个人特技 · ', '**科目与特技。**']) {
      const matches = sourceLines.filter(l => l.startsWith(prefix));
      assert.equal(matches.length,1,id + ' ' + prefix);
      assert(text.includes(compact(matches[0].replace(markdown,''))),id + ' 人物卡没有完整展示 ' + prefix);
    }
    const row = [['recruit','support'],['be','names']].flatMap(([a,b]) => lines
      .slice(lines.indexOf('<a id="' + a + '"></a>'), lines.indexOf('<a id="' + b + '"></a>'))
      .filter(l => l.startsWith('| [') && l.split('|')[1].includes('](#' + id + ')')));
    assert.equal(row.length, 2, id);
    const cell = line => line.split('|').slice(2,-1).map(c => c.trim());
    const skills = cell(row[1]).flatMap(c => c === '无个人额外战技' ? [] : c.split('、'));
    assert.deepEqual($('[data-officer] [data-skill]').toArray().map(e => $(e).text()), skills, id);
    const statuses = cell(row[0]).slice(0,4);
    $('[data-route-state]').each((i, el) => assert($(el).text().includes('· ' + statuses[i] + '　'),id));
    const lessons = $('[data-lesson]').toArray();
    assert.deepEqual(lessons.map(e => $(e).text()), sourceLines.filter(l => /^#+ /.test(l)).slice(1).map(l => l.replace(/^#+ /,'')),id);
    panelCounts.people++;
    panelCounts.lessons += lessons.length;
    panelCounts.skills += skills.length;
    panelCounts.states += $('[data-route-state]').length;
  }
  const wanted = [], tableRows = [], links = [], headings = [], anchors = [], folds = [];
  const canonical = target => new URL(target, 'https://site.invalid' + url).href;
  for (const [offset, raw] of block.entries()) {
    const at = url + ' 原稿第 ' + (first + offset + 1) + ' 行';
    let line = raw.trim();
    if (!line || /^<\/?details>$/.test(line)) continue;
    const anchor = line.match(/^<a id="([^"]+)"><\/a>$/);
    if (anchor) {
      anchors.push(anchor[1]);
      assert.equal(baseline.anchors[anchor[1]], url + '#' + anchor[1], at);
      continue;
    }
    for (const [,label,target] of line.matchAll(markdown)) {
      let destination = target.startsWith('#') ? baseline.anchors[target.slice(1)] : target;
      assert(destination, at);
      // The single-file introduction links to one table. The web introduction
      // additionally selects the relevant chapter, leaving the class unset.
      if (key === 'houses' && page.entry === 'home' && target === '#academy') {
        if (label === '排第一场模拟战') destination = destination.replace('#academy','?chapter=1#academy');
        if (label === '第 11～12 章分线与备装') destination = destination.replace('#academy','?chapter=11#academy');
      }
      links.push({ text:compact(label), target:canonical(destination), at });
      if (target.startsWith('#')) counts.links++;
      else if (target.startsWith('http')) counts.sources++;
    }
    if (line.startsWith('|')) {
      if (/^\|[: |\-]+\|$/.test(line)) { counts.tables++; continue; }
      tableRows.push({ cells:line.slice(1,-1).split(/(?<!\\)\|/).map(plain), at });
      continue;
    }
    if (/^#+ /.test(line)) { headings.push(plain(line.replace(/^#+ /,''))); continue; }
    if (line.startsWith('<summary>')) { folds.push(plain(line.replace(/<\/?summary>/g,''))); continue; }
    line = line.replace(/^>\s?/, '').replace(/^(?:[-*]|\d+\.)\s+/, '');
    if (line) { wanted.push(plain(line)); counts.lines++; }
  }
  const ids = $('main [id]').toArray().map(e => e.attribs.id).filter(id => baseline.anchors[id] === url + "#"+id);
  assert.deepEqual(ids, anchors, url);
  counts.anchors += ids.length;
  if (page.line) {
    const titles = [$('main h1').first(), ...content.find('h2,h3,h4,h5,h6').toArray().map(e => $(e))];
    if (key==='houses' && $('[data-build-card]').length) {
      const name=sourceLines.find(l=>l.startsWith('### ')).split('　')[1].split('｜')[0];
      headings[0]=compact(name+' · 培养路线');
    }
    assert.deepEqual(titles.map(t => compact(t.text())), headings, url);
    counts.headings += headings.length;
  }
  assert.deepEqual(content.find('summary').toArray().map(e => compact($(e).text())), folds, url);
  counts.folds += folds.length;
  const children = content.find('a[href]').toArray();
  assert.equal(children.length, links.length, url + ' 链接数量');
  for (const [i, e] of children.entries()) {
    const { target, text, at } = links[i];
    assert.equal(canonical($(e).attr('href')), target, at);
    compare(compact($(e).text()), text, at);
  }
  const rows = content.find('tr').toArray();
  assert.equal(rows.length, tableRows.length, url + ' 表格行数');
  for (const [i, tr] of rows.entries()) {
    const { cells, at } = tableRows[i];
    const actual = $(tr).children('th,td').toArray();
    assert.equal(actual.length,cells.length,at);
    for (const [j, cell] of actual.entries()) compare(compact($(cell).text()), cells[j], at + ' 第 ' + (j+1) + ' 列');
    counts.cells += cells.length;
  }
  content.find('h1,h2,h3,h4,h5,h6,table,summary').remove();
  compare(compact(content.text()), wanted.join(''), url + ' 段落顺序');
}
for (const field of ['headings','anchors','tables','links','sources','folds']) {
  assert.equal(counts[field], baseline.totals[field], field + ' 与核定清单有差异');
}
const c = panelCounts;
if (key === 'sky') assert.deepEqual([c.quick, c.options, panelTargets.size, c.steps], [30,76,66,72]);
else assert.deepEqual([c.people, c.lessons, c.skills, c.states], [40,116,423,160]);
console.log(key, baseline.pages.length, '页', counts, digest(source) === baseline.sha256LF ? '与冻结原稿一致' : '原稿哈希变化，请复核变更');

// Cross-check every route against the manuscript, without invoking its parser.
function checkBuildPages(site,source) {
 const records=source.matchAll(/<!-- builds:([a-z0-9-]+) -->([\s\S]+?)<!-- \/builds -->/g);
 let count=0;
 for (const [,id,body] of records) {
   const overview=baseline.anchors[id].split('#')[0];
   const card=load(read(path.join(site.dist,overview.slice(site.hub.length),'index.html')));
   const items=body.split(/<a id="build-[a-z0-9-]+"><\/a>/).slice(1);
   const paths=[...body.matchAll(/<a id="([^"]+)"><\/a>/g)].map(m=>overview+'builds/'+m[1].slice(id.length+7)+'/');
   assert.deepEqual(card('[data-build-card]').toArray().map(el=>card(el).attr('href')),paths,id);
   for (const [i,part] of items.entries()) {
     const url=paths[i], $=load(read(path.join(site.dist,url.slice(site.hub.length),'index.html')));
     const all=compact($('[data-build-text]').text());
     for (const [,label,text] of part.matchAll(/^- \*\*([^*]+)\*\*　(.+)$/gm)) {
       if(label==='站位图') assert.equal($('[data-board]').attr('data-board'),text);
       else if (text.includes('　职业｜')) {
         const [intro,table,after]=text.split('　');
         assert(all.includes(compact(intro)) && all.includes(compact(after)),url);
         const [names,...lines]=table.split('；').map(row=>row.split('｜'));
         const rows=$('.exam-grid dl');
         assert.equal(rows.length,lines.length,url);
         rows.each((i,row)=>{
           for (const [tag,cells] of [['dt',names],['dd',lines[i]]]) {
             assert.deepEqual($(row).find(tag).toArray().map(el=>$(el).text()),cells,url+' '+i);
           }
         });
       }
       else assert(all.includes(compact(text)),url+' '+label+' '+text.slice(0,26));
     }
     assert.equal($('main [aria-current=page]').length,1,url);
     assert.equal($('main h1').length,1,url);
     assert.equal($('[data-build-text] [data-topic]').length,7,url);
     count++;
   }
 }
 console.log(count,'条独立路线与原稿逐行相符');
}

if (key==='houses') checkBuildPages(site,source);
