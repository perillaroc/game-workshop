import { labels, verifyProjects } from './projects.mjs';
// Route blocks are ordinary Markdown in a person's chapter. Keep the original
// line numbers for the surrounding manuscript, including the retained pages.
export const chapters = {
  quick:'成型配置', train:'职业与科目', skills:'特技怎么选', arts:'战技与魔法',
  kit:'武器、配件与骑士团', example:'一回合怎么打', reference:'路线速查', sources:'资料来源',
};
const fields = {
  condition:'适用', plan:'打法', signature:'关键', goal:'培养', cost:'取舍', reason:'选择理由', map:'站位图',
};
const slug = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const sections = Object.entries(chapters);
const byTitle = (obj, title) => Object.keys(obj).find(k=>obj[k]===title);
const required = (obj, fields, fail) => {
  for (const [key,label] of Object.entries(fields)) if (!obj[key]?.length) fail(obj.line,'缺少'+label);
};

function parseBlock(rows, actor, start, anchors, fail) {
  const section = { line:start, routes:[] };
  const links = new Map();
  let route, part;
  const prefix = 'build-'+actor+'-';
  const error = (n,why)=>fail(n,'人物 '+actor+' '+why);
  for (const [i,raw] of rows.entries()) {
    const text = raw.trim(), line = start+i+1;
    if (!text) continue;
    const anchor = text.match(/^<a id="([^"]+)"><\/a>$/);
    const link = text.match(/^- \[([^\]]+)\]\(([^ ]+)\)$/);
    const field = text.match(/^(?:- )?\*\*([^*]+)\*\*\s+(.+)$/u);
    if (anchor) {
      const id = anchor[1].slice(prefix.length);
      if (!anchor[1].startsWith(prefix) || !slug.test(id) || !links.has(id)) error(line,'路线标识未登记 '+anchor[1]);
      if (section.routes.some(r=>r.id===id)) error(line,'重复路线 '+id);
      route = {id,line,body:{}};
      section.routes.push(route);
      part = undefined;
    } else if (!route && link) {
      const id = link[2].slice(prefix.length+1);
      if (!link[2].startsWith('#'+prefix) || !slug.test(id) || links.has(id)) error(line,'路线目录无效或重复 '+link[2]);
      links.set(id,link[1]);
    } else if (route && /^#### /.test(text)) {
      const title=text.slice(5);
      if (route.title || title!==links.get(route.id) || !/^.+ · .+$/.test(title)) error(line,'路线标题和目录不符');
      route.title=title;
    } else if (route && /^##### /.test(text)) {
      if (text==='##### 培养项目') {
        if (route.projects) error(line,'重复培养项目');
        route.projects={};
        part='projects';
        continue;
      }
      part=byTitle(chapters,text.slice(6));
      if (!part || route.body[part]) error(line,'无效或重复的小节 '+text);
      route.body[part]=[];
    } else if (link && part==='sources') {
      const href=link[2].startsWith('#') ? anchors[link[2].slice(1)] : link[2];
      if (!href || (!href.startsWith('/games/') && !/^https:\/\/[^/?#\s]+\/\S*$/.test(href))) error(line,'无效资料引用 '+link[2]);
      route.body.sources.push({label:link[1],href});
    } else if (field && part==='projects') {
      if (!labels.includes(field[1]) || Object.hasOwn(route.projects,field[1])) error(line,'未知或重复的培养项目 '+field[1]);
      route.projects[field[1]]=field[2];
    } else if (field && part && part!=='sources') {
      route.body[part].push({label:field[1],text:field[2]});
    } else if (field && !part) {
      const k=byTitle(route ? fields : {intro:'简介',pick:'首选'},field[1]);
      const record=route ?? section;
      if (!k || Object.hasOwn(record,k)) error(line,'无效或重复的说明 '+field[1]);
      record[k]=field[2];
    } else error(line,'无法识别的路线内容 '+text.slice(0,48));
  }
  required(section,{intro:'简介',pick:'首选',routes:'路线正文'},error);
  if (section.routes.length!==links.size) error(start,'目录与路线数不符');
  for (const [i,r] of section.routes.entries()) {
    required(r,{title:'标题',...fields},error);
    if (r.title!==[...links.values()][i]) error(r.line,'目录顺序不符');
    for (const [k,title] of sections) if (!r.body[k]?.length) error(r.line,'缺少'+title);
    if (r.body.quick.length!==5 || r.body.skills.filter(x=>!x.label.startsWith('◇')).length>5 ||
      r.body.arts.filter(x=>!x.label.startsWith('◇')).length>3) error(r.line,'配置行数或槽位不符');
    if (r.map.split('/').some(row=>!/^[我友敌退起终障空目标支落前后舞援]{2,9}$/.test(row) || row.length!==r.map.split('/')[0].length))
      error(r.line,'站位图不规则');
    if (r.projects) {
      try { verifyProjects(r.projects); } catch (err) { error(r.line,err.message); }
    }
    r.map=r.map.split('/');
  }
  return section;
}

export function readBuilds(lines, anchors, fail) {
  const builds={}, clean=lines.slice();
  let at=-1, owner, person;
  for (const [i,line] of lines.entries()) {
    const begin=line.match(/^<!-- builds:([a-z0-9-]+) -->$/);
    if (begin) {
      if (at>=0 || person!==begin[1] || Object.hasOwn(builds,person) || !Object.hasOwn(anchors,person)) fail(i+1,'路线块归属无效 '+begin[1]);
      at=i;
      owner=person;
    } else if (line==='<!-- /builds -->') {
      if (at<0) fail(i+1,'缺少路线块开头');
      builds[owner]=parseBlock(lines.slice(at+1,i),owner,at+1,anchors,fail);
      clean.fill('',at,i+1);
      at=-1;
    } else if (at<0) {
      const match=line.match(/^<a id="([^"]+)"><\/a>$/);
      if (match) person=match[1];
    }
  }
  if (at>=0) fail(at+1,'未闭合的路线块 '+owner);
  return {builds,lines:clean};
}

export function attachBuilds(book, people) {
  for (const [id,content] of Object.entries(book.builds ?? {})) {
    const person=people.find(p=>p.id===id);
    if (!person) book.fail(content.line,'无对应人物 '+id);
    for (const route of content.routes) {
      route.url=person.url.split('#')[0]+'builds/'+route.id+'/';
    }
  }
}

export function buildCards(content) {
  return content?.routes.map(({id,title,url,condition,signature,goal,plan,cost})=>
    ({id,title,url,condition,signature,goal,plan,cost}));
}
