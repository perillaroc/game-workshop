// Pack only the built Fortunes Weave pages. The guide has no dependency on the dev server.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { load } from 'cheerio';
import ts from 'typescript';
import { gameId, root, synchronize } from './import.mjs';

if (!process.argv[2]?.endsWith('.html')) throw new Error('请指定离线版 .html 文件路径');
const destination=resolve(process.argv[2]);
const read=file=>readFileSync(file,'utf8');
const dist=file=>read(join(root,'dist',file));
const model=JSON.parse(read(join(root,'src/data/fortunes/library.json')));
synchronize(model);
const home='/games/'+gameId+'/';
const pages=[{id:'home',title:'火焰纹章 万紫千红',url:home},
  ...JSON.parse(read(join(root,'src/data/fortunes/catalog.json')))];
const paths=new Set(pages.map(p=>p.url));
const fromBuild=relative(join(root,'dist'),destination);
assert(fromBuild.startsWith('..'+sep) || /^[A-Za-z]:/.test(fromBuild),'离线文件请保存在 dist 外');
const styles={},modules={},documents={};
const key=s=>createHash('sha256').update(s).digest('hex').slice(0,16);

// Astro may inline small JS bundles. Convert both inline and linked modules with the
// same compiler. Only local imports in the built chunk directory are accepted.
function moduleCode(source,id='./inline-'+key(source)+'.js') {
  if (Object.hasOwn(modules,id)) return id;
  const info=ts.preProcessFile(source,true,true);
  for (const {fileName} of info.importedFiles) {
    assert(/^\.\/[\w.-]+\.js$/.test(fileName),'离线版不支持引用 '+fileName);
  }
  const built=ts.transpileModule(source,{fileName:'entry.js',compilerOptions:{
    target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS,
    allowJs:true,removeComments:true,isolatedModules:true,
  }});
  assert(!/\bimport\(|import\.meta|<\/script\b/i.test(built.outputText),'脚本块需检查 '+id);
  modules[id]=built.outputText;
  for(const {fileName} of info.importedFiles) {
    if(!Object.hasOwn(modules,fileName))moduleCode(dist('_astro/'+fileName.slice(2)),fileName);
  }
  return id;
}
const asset=path=>'data:image/svg+xml;base64,'+Buffer.from(dist(path)).toString('base64');
for (const {id,url,title} of pages) {
  const html=dist(url+'index.html');
  const $=load(html), hub=id==='home';
  assert.equal($('main h1').length,1,url);
  assert.equal($('main '+(hub?'.fw-hub':'.fw-top[data-fw-id="'+id+'"]')).length,1,'构建内容不匹配 '+url);
  const css=[];
  for (const link of $('head link[rel=stylesheet]').toArray()) {
    const path=$(link).attr('href');
    assert(/^\/_astro\/[\w.-]+\.css$/.test(path),path);
    const name=path.split('/').at(-1);
    styles[name] ??=dist(path);
    css.push(name);
  }
  const scripts=[];
  for(const el of $('main script:not([type="application/json"])').toArray()) {
    const src=$(el).attr('src');
    assert.equal(el.attribs.type,'module','未知脚本 '+url);
    if (src) assert(/^\/_astro\/[\w.-]+\.js$/.test(src),src);
    scripts.push(src?moduleCode(dist(src),'./'+src.split('/').at(-1)):moduleCode($(el).html()));
    $(el).remove();
  }
  assert(scripts.length,'缺少阅读脚本 '+url);
  const section=hub?$('.fw-hub'):$('.sl-markdown-content');
  for(const el of section.find('img').toArray()){
    const src=$(el).attr('src');
    assert(src.startsWith('/images/') && src.endsWith('.svg'),src);
    $(el).attr('src',asset(src)).removeAttr('srcset');
  }
  section.find('a[href]').each((_,el)=>{
    const a=$(el),href=a.attr('href');
    if (href.startsWith('#')) return;
    if (href.startsWith('https://')) {
      a.attr({target:'_blank',rel:'noopener noreferrer'});return;
    }
    const path=new URL(href,'https://offline.invalid'+url).pathname;
    if(hub && path==='/games/fire-emblem-three-houses/'){a.closest('p').remove();return;}
    assert(paths.has(path),url+' 离线版未知链接 '+href);
  });
  const content=(hub?'':$.html($('.handbook-heading')))+$.html(section);
  // Keep table records separate, so a hit can open the correct row on a long reference page.
  const copy=section.clone();
  copy.find('noscript,script,.fw-notes,svg,button,select,option,[hidden],nav,details[data-pagefind-ignore]:not([open])').remove();
  copy.find('p,li,dt,dd,tr,summary,span,td,th,br,h2,h3').each((_,e)=>$(e).after(' '));
  const parts=[];
  const plain=e=>e.text().replace(/\s+/g,' ').trim();
  copy.find('[data-entry][id], [data-stop], [data-operation], #merge-stat, #anna-shop, .fw-tactics[open]').each((_,node)=>{
    parts.push([$(node).attr('id'),plain($(node))]);
    $(node).remove();
  });
  parts.unshift(['',plain(copy)]);
  documents[id]={title,url,css,scripts,content,parts};
}
assert.equal(pages.length,paths.size,'离线地址冲突');
const app=read(new URL('./offline-shell.html',import.meta.url));
assert(app.includes('<!--GUIDE-->'),'离线阅读器缺数据标记');
const bytes=gzipSync(JSON.stringify({styles,modules,documents}),{level:9});
assert.equal(Object.keys(documents).length,model.pages.length+1);
mkdirSync(dirname(destination),{recursive:true});
writeFileSync(destination,app.replace('<!--GUIDE-->',bytes.toString('base64')));
console.log('离线版 '+pages.length+' 页，'+Object.keys(modules).length+' 个本地脚本模块，'+(bytes.length/1024/1024).toFixed(2)+' MiB 压缩内容');
