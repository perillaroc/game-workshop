// Mobile handbook from the same verified snapshot. Keep the HTML alongside the PDF
// so the booklet can be read and printed without browser scripts.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { gameId, root, synchronize } from './import.mjs';
import { stageId } from '../../src/lib/fortunes/planning.mjs';
const model=JSON.parse(readFileSync(join(root,'src/data/fortunes/library.json'),'utf8'));
synchronize(model);
const {pages,facts:f}=model;
const dir=resolve(process.argv[2] || 'output/pdf');
const filename=join(dir,'万紫千红-出击与培养手册');
const bytes=file=>readFileSync(join(root,file));
const image='data:image/svg+xml;base64,'+bytes('public/images/'+gameId+'.svg').toString('base64');
const lookup=arr=>new Map(arr.map(v=>[v.id,v]));
const articles=lookup(pages),sources=lookup(f.sources),builds=lookup(f.builds),profiles=lookup(f.profiles),people=lookup(f.people);
const battles=lookup(f.battles),squads=lookup(f.sorties),kits=lookup(f.loadouts),gear=lookup(f.armory),learning=lookup(f.training);
const names={...Object.fromEntries(f.people.map(p=>[p.id,p.name])),...f.vocabulary.guests};
const label=k=>names[k]??k;
const list=a=>a.map(label).join('、');
const labels=f.vocabulary.terms;
const routeKeys=['cai','dietrich','theodora','leda'];
const num=x=>String(x).padStart(2,'0');
const strip=s=>s.replace(/\*\*/g,'').replace(/\[([^\]]+)\]\(@[^)]+\)/g,'$1');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const sections=[];
const add=(id,title,category,html,refs=[],style='',index='contents')=>sections.push({id,title,category,html,refs,style,index});
const note=message=>'<aside>'+message+'</aside>';
const para=(label,message)=>message?'<p><b>'+label+'</b>　'+message+'</p>':'';
const tag=text=>'<div class="tag">'+text+'</div>';
const lead=text=>'<div class="lead">'+text+'</div>';
const jump=(id,text)=>'<a href="#'+id+'">'+text+'</a>';
const row=(name,text)=>'<div class="row"><b>'+name+'</b><div>'+text+'</div></div>';
const bar=(id,name,text)=>'<a class="line" href="#'+id+'"><b>'+name+'</b><span>'+text+'</span><i data-ref="'+id+'"></i></a>';
const grid=(head,rows)=>'<table><thead><tr>'+head.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(line=>'<tr>'+line.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const go=(id,text)=>'<div class="jump">'+jump(id,text+' →')+'</div>';
const splitBy=(id)=>articles.get(id).body.split(/^## .*?\r?\n/gm).slice(1).map(s=>strip(s.split('\n[')[0]).trim());
const body=(s)=>s.split(/\n{2,}/).map(v=>'<p>'+v.trim()+'</p>').join('');
const badge=(text)=>'<small>'+text+'</small>';
const chapterName=n=>n.part===0?'序幕':n.part===1?label(n.route)+'篇':n.part===2?'战争篇 · '+label(n.route):'救世篇';
const sceneTitle=n=>chapterName(n)+'　第 '+n.no+(n.part===3?' 区分':' 章');
const orders = ['机动','空袭','防线','近战','远射','救护','术攻','调度'];
const getRole=role=>'role-'+orders.indexOf(role);
const uid=person=>f.builds.find(b=>b.person===person)?.id??person;
const selectRole=role=>f.builds.filter(b=>b.role===role);
const skills=(person,n)=>{
  for (const l of learning.get(person).lines) {
    const rank=l.learned.find(([,name])=>name===n)?.[0];
    if(rank)return labels[l.skill]+' '+rank;
  }
  return person==='anna'?'战象兵':'查人物栏';
};


add('cover','万紫千红','火焰纹章',
  '<div class="scene"><img alt="" src="'+image+'"><div class="covercopy"><span>火焰纹章</span><h1>万紫千红</h1><p>出击与培养手册</p></div></div>'+
  '<div class="inner"><div class="over">VER. 1.2.0　／　含扩充票第 1、2 弹</div>'+
  '<h2>从眼前的决定开始</h2>'+
  bar('contents','先查规则','四线选择、装备和合流')+
  bar('routes','按章出击','序幕至救世篇，含后期战场信息')+
  bar('training','按岗位选人','69 套练法与 3 名固定神祇')+
  bar('locate','按人名定位','67 人中文名索引')+
  '<div class="blurb">以普通首轮为主，单列困难经典的撤退条件。<br>目录、页码、篇末资料都可以点按。<br>公开资料核对至 2026 年 12 月 29 日。</div></div>',[],'cover');
add('contents','出击前速查','阅读入口',
  lead('按现在缺的东西选一页。培养记录不等同于实际入队，装备与出击位以本线菜单为准。')+
  bar('start','开局','四位主角的独有行动')+
  bar('study','培养','第一张票与第一门技能')+
  bar('forge','试作品','第 4 章委托与强化预算')+
  bar('uses','耐久','最后一点与出手顺序')+
  bar('transfer','换线','重玩、跳过、召回与融合')+
  bar('temple','神殿','七座主殿与三位同伴')+
  bar('shop','安娜','外传、折扣与旧档核对')+
  bar('final-team','终盘','两场战斗的替补顺序')+
  bar('limits','资料','争议与实机核对范围')+
  note('后期关卡写有敌将和胜败条件。只查培养时可直接进入'+jump('training','岗位目录')+'。'),['up','xp'],'toc');
add('start','四线开局的第一笔投入','路线速查',
  lead('同一时期的四条线有不同的行动。先按目标花本线的时间，别把另一位主角手里的钱算进预算。')+
  row(jump('cai-1','凯伊'),'优先查坐骑的出现位置和食物，再排捕获与喂养。让队友先射一箭，凯伊能在收尾后留在回复范围内，就不用为更远的移动马上换职。')+
  row(jump('dietrich-1','迪托利希'),'刃鸣探索前先看武器耐久和治疗位。只有发现的敌人、掉落或战技进度值得另打一场，才挪用训练时间。')+
  row(jump('theodora-1','赛奥朵拉'),'军团兵要派遣还是随队，先看主战有没有同岗替补。自己守路可以继续持枪，拿到 11 号弓也能先交给队里的弓手。')+
  row(jump('leda-1','蕾达'),'把演出地点、往返和下次主战放在同一份日程里。要留出转场时间。若兼顾舞者路线，提前查看第 9 章的委托。')+
  note('四把试作品从各自路线的第 4 章查起。拿到的主角和能装备的人分开判断。')+
  go('routes','查每条线的章节'),['game','xp','cal-leda']);
add('study','把第一张票花在缺口上','培养速查',
  lead('先选下一战缺的岗位，再从技能目标回推训练。角色面板、考试和能否出战分别确认。')+
  para('技能','凯伊枪术 D、马术 E+ 已达到第一道组合的技能要求。先补枪术到 C 并查看新学招式，别为一张已经满足的组合再占整周训练。')+
  para('考试','核对兵种开放、角色限制、票证、名声、推荐等级和技能组合。考官显示的通过率单看。只满足推荐值不会自动取得资格。')+
  para('出击','本人已经学会，还需要当前兵种支持、合适武器或法术、可用次数和出击位。把凯伊换成诅咒师后，就得另找持枪者。')+
  tag('同一个位置的三种取舍')+
  row(jump('build-tialla','远处救人'),'媞雅拉留远程圣疗，轻伤尽量走回相邻格。')+
  row(jump('build-ninae','预防魔法'),'妮涅提前给要接法师的人安排魔法屏障。')+
  row(jump('build-cai-white','近处补血'),'前排人够，凯伊再练白魔术。只要第二个治疗位就不必一路练到传送。'),
  ['hExam','cai','skills']);
add('forge','试作品的强化分界','装备速查',
  lead('领取看路线，使用看兵种与武器等级。真正缺战技次数时，先看第二段的累计成本。')+
  grid(['委托线','试作品','第二段另交','满段耐久'],routeKeys.map(k=>{
    const w=f.weapons.find(w=>w.owner===k);
    return [jump(k+'-4',label(k)),w.number+' 号'+w.kind,w.tiers[2].material.join(' ×'),w.tiers[3].durability];
  }))+
  para('基础到 +1','1,500 金和玉钢 ×10。只提高威力，耐久仍为 5。')+
  para('+1 到 +2','另付 2,000 金和上表的材料，耐久到 10。从零开始合计 3,500 金。')+
  para('+2 到 +3','另付 3,000 金和战魂石 ×10。1 号剑及 11 号弓的耐久没有再增。11 号的满段射程暂按 2 至 3 格，出手看预报。')+
  note('7 号枪给能对付骑兵的人。走弓路线的赛奥朵拉另练箭术。蕾达拿到斧不意味着舞者能用。没在第一部领取时查对应通关线的帝都通知。')+
  go('uses','算战技次数'),['yt7','yt11','switchstore']);
add('uses','最后一点耐久的用处','装备速查',
  lead('普通攻击、普通追击和反击不扣武器耐久。使用战技时，只要还剩 1 点且其他条件都满足，这一击仍能打出来。')+
  tag('以耐久为 5 的 7 号枪为例')+
  grid(['出手顺序','剩余耐久','可发动'],[
    ['2、2、4','5 → 3 → 1 → 0','3 次'],
    ['4、2、2','5 → 1 → 0','2 次'],
    ['2、2 后换枪','5 → 3 → 1','保留 1 点']])+
  para('直接强化','菜单若显示旋风枪耗 2、守护突枪耗 4，先打两次旋风枪再决定。准备战后强化时换备用枪，保留 1 点直接升段回满。')+
  para('只差最后一击','打到 0 后不能继续用战技，武器威力和命中按减半核对。下次强化前还要修理。基础试作品先查 500 金与阿加尔金属 ×1。')+
  note('以上不计瘴气、免消耗特技或战技强化。魔法各自消耗自己的次数。最终按战前菜单算。')+
  go('build-cai','查看凯伊的枪骑安排'),['wear-notebook','wear-makoto','y-arts']);


add('transfer','换线、召回与融合','救世篇速查',
  lead('只有一份存档。先看当前按钮是否会放弃进度，再决定切换。想补一项能力时，先看现有同伴的菜单。')+
  para('换线','接着另一条线的中断点，会读那一线的队伍、委托、物品和钱。新开、继续、回到旧章节的影响范围不同。重玩前先读清覆盖提示。')+
  para('跳过战争篇','只按实际结算安排召回。跳过不能替你完成击杀、保护或对话条件。想收齐有条件入队的人时，先查该战场。')+
  para('先免费召回','救世篇第 1 区分结束后，在帝都核对一份能带进队伍的记录。已有资格和技能够用就先留碎片。')+
  para('再手动融合','普通同伴每合入一份先留 300 因果碎片。四主角另看自动处理。按能力逐项比，剔除兵种修正，最后核对现职上限。')+
  note('速度面板 39、现职修正 +3，另一份 41、修正 +6。基础值是 36 和 35。选高后加回 3，现职还是 39。不要为这项单独花钱。'),
  ['interview','jmerge','ab-route']);
add('temple','七处主殿与六份委托','救世篇速查',
  lead('第 2 区分起先查主殿，再交委托。解锁兵种仍要看本人资格，三位神祇的加入另有最后一单。')+
  grid(['主殿','材料 ×1','考试','后续'],f.temples.map(t=>{
    const g=f.graces.find(g=>g.id===t.grace),r=f.rebuild.find(r=>r.id===t.restore);
    return [g.name.split('的')[0],r.cost[0][0],t.job??'固定加护',t.person?jump(t.person,'入队 →'):'—'];
  }))+
  para('欧若拉','先查凯伊篇通关记录和盛托利翁的救援，再去帝都上层交白芷 ×5。')+
  para('茱拉与史米尔诺斯','在茱拉主殿接神盾委托。另一单要灭火，安排顺路向神官取芬布尔之书。')+
  note('复兴一座主殿 5,000 金，六份兵种委托各 10,000 金。只算还没领的报酬。部分考试时间有分歧，交单后先看考官。'),
  ['info2','join-guide','log-master']);
add('shop','安娜的秘密商店','救世篇速查',
  lead('先办外传。第一部在鞑古席翁最上层，查鞑古扎神殿前的安娜。委托人署名索雷尔。')+
  row('9/24 起',jump('cai-10','凯伊篇第 10 章')+'、'+jump('theodora-11','赛奥朵拉篇第 11 章'))+
  row('9/29 起',jump('dietrich-10','迪托利希篇第 10 章')+'。蕾达篇未列。')+
  para('10/5 前安排','尽早完成「黄金色的秘密」，再确认该线第一部结算。救世篇第 2 区分起查神殿前的货架。')+
  grid(['道具折扣','每件','六件','累计碎片'],[
    ['原价','20,000','120,000','0'],['减 10%','18,000','108,000','300'],['减 20%','16,000','96,000','600'],['减 30%','14,000','84,000','900']])+
  para('折扣门槛','第二、三档分别要 1 人和 2 人的第一部通关记录。看道具折扣，武器和礼物另算。')+
  note('售罄后再与安娜对话，最后确认我军名单。更新前已经买空的先试对话。若只剩三件，七折需 42,000 金。')+
  go('build-anna','安娜的战象兵安排'),['info2','join-guide','shop-log']);
add('final-team','两场决战的补位顺序','终盘速查',
  lead('含战场分工。先看当场可用名额，以下按 17 席、25 席的两个例子各自替换，不能把人加到上限之外。')+
  grid(['已加入的人','首战替换','决战替换'],f.lateSeats.map(s=>[jump(uid(s.id),label(s.id)),...s.seats]))+
  para('三位神祇','不练级，不转职，不能使用设施。需要他们时换掉上表的岗位。击破产生的经验在战后分给其他人，不估算分配比例。')+
  para('没有招募齐','先留伊修玛尔、特洛伊亚和红花，再照原例把缺的人按岗位补回。不要求三位神祇或安娜都到队。')+
  note('芙托娜固定，加上欧若拉、茱拉和柯雷尔各用一次，减免前为普通 35、困难 60 份天刻的白沙。白沙与因果碎片分开记。')+
  go('salvation-6','末战详细顺序，含敌将与地形'),['info2','stage-salvation-6','g-gods']);
add('limits','有分歧时的采用口径','核对说明',
  lead('本册按任天堂公告、公开资料和其他玩家的实录整理。攻略中的行动与换人是编者建议，未逐项实机复现。')+
  f.reviews.map(r=>para(r.id+'　'+r.name,r.fallback)).join('')+
  note('救世篇第 5 区分的整备截止有 4/10 与 4/25 两种记载。先按较早的日期准备，再看实际倒计时。页末资料链接需联网，册内翻页无需联网。'),
  ['up','interview','info2'],'limits');


const segmented=(prefix,count)=>'<div class="numbers">'+
  Array.from({length:count},(_,i)=>jump(prefix+'-'+(i+1),num(i+1))).join('')+'</div>';
add('routes','按路线找战场','章节目录',
  lead('点章节号进入。第一页先看整备，再往下读目标和打法。战争篇按本线带队者分别编排。')+
  '<div class="opening">序幕　'+jump('prologue-1','01　降临与初战')+'　 /　'+jump('prologue-2','02　冥将林德战')+'</div>'+
  routeKeys.map(k=>'<div class="route route-'+k+'"><b>'+label(k)+'篇</b>'+
    '<div class="choose"><span>第一部</span>'+segmented(k,12)+'</div>'+
    '<div class="choose"><span>战争篇</span>'+segmented('war-'+k,6)+'</div></div>').join('')+
  '<div class="route route-shared"><b>救世篇</b><div class="choose"><span>区分</span>'+segmented('salvation',6)+'</div></div>'+
  badge('正文含敌将与战后去向。想先查普通培养可点页脚的「练法」。'),[],'routes');
add('training','按岗位找练法','培养目录',
  lead('同一人的不同练法会复用出击位和装备。每页先列成型技能，开局照正文的起步条件训练。')+
  orders.map(role=>{
    const choices=selectRole(role);
    return bar(getRole(role),role+'　'+choices.length+' 套',list(choices.slice(0,3).map(b=>b.person))+'等');
  }).join('')+
  bar('gods','固定神祇','欧若拉、史米尔诺斯、茱拉')+
  bar('locate','全部姓名','按拼音找人物与不同路线'),[],'toc');
const roster=[...f.people].sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
const alpha=roster.map(p=>jump(uid(p.id),p.name)).join('');
add('locate','按人物查第一套练法','人物索引',
  '<div class="name-list">'+alpha+'</div>'+
  badge('按简中姓名的拼音排序。另有练法的人物可在本人页面切换。神祇直接查加入和固定能力。'),[],'roster');

for(const role of orders){
  const group=selectRole(role);
  add(getRole(role),role+'岗位','练法目录　／　'+num(orders.indexOf(role)+1),
    group.map(b=>bar(b.id,label(b.person),b.title)).join('')+go('training','回岗位目录'),[],'role-list','training');
  for(const b of group){
    const me=b.person,kit=kits.get(b.id),profile=profiles.get(me),[start,normal,hard,stop]=splitBy(b.id);
    assert(stop,b.id);
    const other=f.builds.find(o=>o.person===me && o.id!==b.id);
    const compare=builds.get(uid(b.compare));
    const stock=kit.type==='weapon'?kit.gear.map(k=>{
      const item=gear.get(k);
      return item.name+' '+item.grade+'（重 '+item.weight+'，耐久 '+item.durability+'）';
    }).join(' / '):kit.type==='spell'?'主用 '+kit.move+'，另查'+kit.alternatives.join('、'):'猛攻剩余次数以战象兵菜单为准';
    const ref=b.sources.find(z=>z===me)??profile.sources[0];
    const outlook=b.focus.map(n=>'<span>'+n+' <em>'+skills(me,n)+'</em></span>').join('');
    add(b.id,label(me),role+'　／　'+b.type+'　／　'+num(group.indexOf(b)+1),
      '<div class="build-name">'+b.title+'</div>'+
      '<div class="steps">'+b.path.join('　→　')+'</div>'+
      '<div class="skills">'+outlook+'</div>'+
      para('起步',start)+para('普通',normal)+para('困难经典',hard)+para('停投',stop)+
      '<aside><b>'+stock+'</b><div>'+kit.advice+'</div></aside>'+
      '<div class="follow">'+(other?jump(other.id,'另一套 · '+other.title):'')+
      (compare?jump(compare.id,'对照 · '+label(compare.person)):'')+
      (kit.mate?jump(uid(kit.mate),'搭档 · '+label(kit.mate)):'')+'</div>',
      [ref,'skills',kit.type==='elephant'?'info2':kit.type==='spell'?'wear-notebook':'y-arts'],'plan',getRole(role));
  }
}
add('gods','神祇的固定战力','招募目录',
  lead('三人分开查条件。兵种、试炼或神道之门的解锁不等于本人已经到队。')+
  f.recruitment.filter(g=>g.id!=='anna').map(g=>
    bar(g.id,label(g.id),g.role+' · '+profiles.get(g.id).ability)).join('')+
  tag('出战前的三个检查')+
  para('日志','完成主殿、前置委托和最后一单。欧若拉还要核对救援。')+
  para('席位','终盘示例的每个岗位只能换一人。三名神祇仍各占一席。')+
  para('经验','三人不能升级、转职或使用设施。击破所得经验在战后分给其他同伴。')+
  go('temple','回主殿材料表')+go('final-team','看终盘替补'),
  ['xp','info2'],'toc','training');
for(const goal of f.recruitment.filter(g=>g.id!=='anna')){
  const profile=profiles.get(goal.id);
  const tip=f.lateSeats.find(s=>s.id===goal.id);
  const parts=splitBy(goal.id);
  add(goal.id,label(goal.id),'固定战力　／　'+goal.role,
    '<div class="build-name">'+profile.ability+'</div>'+
    '<ol>'+goal.conditions.map(s=>'<li>'+s.label+'</li>').join('')+'</ol>'+
    tag('出击时机')+
    body(parts.find(s=>s.includes(profile.ability))??tip.advice)+
    note('首战替换「'+tip.seats[0]+'」，决战替换「'+tip.seats[1]+'」。'+tip.advice)+go('temple','查主殿与材料'),
    ['info2',goal.id,'join-guide'],'deity','gods');
}

const actorLinks=a=>a.map(k=>people.has(k)?jump(uid(k),label(k)):label(k)).join('、');
const joinDetail=(n,idx)=>{
  const r=squads.get(n.id);
  const m=r.maps[idx],e=n.encounters[idx],b=battles.get(r.battle);
  const peers=e.guests?.length?'　客将 '+actorLinks(e.guests):e.guests===null?'　客将待核':'';
  const friends=e.allies?.length?'　友军 '+list(e.allies)+'（不可操作）':'';
  const capacity=e.freeSlots===null?'上限 '+e.limit+' 人，席位分法待核':e.freeSlots?'可选 '+e.freeSlots+' 人':'无自选位';
  const names=actorLinks(m.crew),extra=m.conditional.length?'　条件加入后再选 '+actorLinks(m.conditional):'';
  return '<div class="team">'+
    '<b>'+(e.fixed.length?'固定 '+actorLinks(e.fixed)+'　':'')+capacity+'</b>'+peers+friends+
    (names?'<div>'+(e.freeSlots===null?'候选 ':'先带 ')+names+extra+'</div>':extra)+
    (m.fills.length?'<div>补位 '+m.fills.join('、')+'</div>':'')+
    (m.extraRoles.length?'<div>有空位再补 '+m.extraRoles.join('、')+'</div>':'')+'</div>'+
    '<div class="win">'+para('目标',b.goals[idx].win)+para('败走与风险',b.goals[idx].loss)+'</div>'+
    (m.action?para('本场',m.action):'');
};
for(const n of f.progress){
  const id=stageId(n),r=squads.get(n.id),b=battles.get(r.battle),refs=b.sources;
  const main=refs.find(k=>k.startsWith('book'))||refs.find(k=>k.startsWith('stage-'))||refs[0];
  const evidence=[main,'cstory',refs.find(k=>!['cstory',main,'diff'].includes(k))];
  const dates=n.part===3 && n.no===5?'4/6 起，留意 4/10 与 4/25 的分歧':
    n.free?.length?n.free.join(' / '):n.part===2?'军队据点':'按本章提示';
  const meta=[dates,n.date?'战斗日 '+n.date:'',n.recommended?'参考 Lv. '+n.recommended:'',b.turns?b.turns+' 回合':''].filter(Boolean);
  const next=n.part===1&&n.no===12?'war-'+n.route+'-1':n.part===2&&n.no===6?'salvation-1':null;
  const footer=next?go(next,'转到下一部'):n.no===4&&n.part===1?go('forge','回试作品预算'):'';
  const strategies=para('开局',b.position)+para('推进',b.fight)+para('困难经典',b.backup);
  const conclusion=para('结算',b.after);
  const headline='<div class="steps">'+meta.join('　/　')+'</div>';
  const tactic='<div class="build-name">'+(n.part===2?articles.get(id).title.split('　').at(-1):b.tag)+'</div>';
  const exception=b.exception?note(b.exception):'';
  if(n.part===3){
    const decisions=['未通战士线','只通一线','多线汇合'];
    add(id,n.title,sceneTitle(n)+'　／　整备',
      headline+lead(b.prepare)+r.plans.map((p,i)=>para(decisions[i],p)).join('')+
      para('缺员',r.swap)+exception+tag('详细战场，含敌将')+r.maps.map((m,i)=>bar(id+'-m'+i,'第 '+(i+1)+' 场',m.where||n.encounters[i].map||b.tag)).join(''),
      evidence,'story','routes');
    r.maps.forEach((m,i)=>{
      add(id+'-m'+i,m.where||n.encounters[i].map||n.title,sceneTitle(n)+'　／　战例 '+(i+1),
        joinDetail(n,i)+(i===0?strategies:para('连战风险',b.backup))+
        (i===r.maps.length-1?conclusion:go(id+'-m'+(i+1),'看下一场'))+
        (n.no===6?go('final-team','终盘替补'):go(id,'回本区分整备')),
        evidence,'story','routes');
    });
    continue;
  }
  if(n.part===2&&[1,4].includes(n.no)){
    add(id,n.title,sceneTitle(n)+'　／　编成',headline+tactic+para('出发',b.prepare)+
      para('本线',r.line)+joinDetail(n,0)+para('缺员',r.swap)+go(id+'-field','看本场战术与结算'),
      evidence,'story','routes');
    add(id+'-field',b.tag,sceneTitle(n)+'　／　出击',
      strategies+conclusion+exception+go(id,'回本线的席位安排')+go('war-'+n.route+'-'+(n.no+1),'转到本线下一章'),
      evidence,'story','routes');
    continue;
  }
  if(n.part===2&&n.no===6){
    add(id,n.title,sceneTitle(n)+'　／　两场连战',
      headline+lead(b.prepare)+para('本线',r.line)+joinDetail(n,0)+para('开局',b.position)+
      exception+go(id+'-retreat','转入第二场'),evidence,'story','routes');
    add(id+'-retreat','撤离前的接应位置',sceneTitle(n)+'　／　第二场',
      joinDetail(n,1)+para('路线',b.fight)+para('困难经典',b.backup)+para('缺员',r.swap)+conclusion+footer,evidence,'story','routes');
    continue;
  }
  add(id,n.title,sceneTitle(n),headline+tactic+para('出发',b.prepare)+
    (r.line?para('本线',r.line):'')+joinDetail(n,0)+strategies+
    (n.encounters[0].freeSlots===0?'':para('缺员',r.swap))+conclusion+exception+footer,evidence,'story','routes');
}

const keys=new Map(sections.map((s,i)=>[s.id,i+1]));
assert.equal(keys.size,sections.length,'手册目录 ID 必须唯一');
const format=(id)=>String(keys.get(id)).padStart(3,'0');
const linkLabels={
  up:'任天堂更新',xp:'扩充票',info2:'第二弹公告',interview:'开发者访谈',game:'游戏介绍',switchstore:'领取条件',
  skills:'个人习得表',cstory:'主线战表','y-arts':'战技表',yt7:'7 号锻造表',yt11:'11 号锻造表',
  'join-guide':'安娜手帖','log-master':'神殿实录','shop-log':'折扣实录','g-gods':'加护等级','wear-makoto':'耐久实录'
};
const links=(s)=>[...new Set(s.refs.filter(Boolean))].slice(0,3).map(k=>{
  const r=sources.get(k); assert(r,'缺来源 '+k);
  let title=linkLabels[k]??r.label.split(' · ')[0];
  if (title.includes('ちゅこっと'))title='日文战报';
  else if(title.length>9)title=r.label.startsWith('Serenes')?'Serenes Forest':'攻略资料';
  return '<a href="'+esc(r.url)+'" title="'+esc(r.label)+'">'+esc(title)+'</a>';
}).join('　');
const parts=sections.map((s,i)=>{
  const prev=sections[i-1],next=sections[i+1];
  const page=`<section class="paper ${s.style}" id="${s.id}">
    ${i?'<header><b>'+s.category+'</b>'+(s.id==='contents'?jump('cover','回封面'):jump(s.index,'回目录'))+'</header><h1>'+s.title+'</h1>':''}
    <main>${s.html}</main>
    <footer>
      ${s.refs.length?'<p class="source">资料　'+links(s)+'</p>':''}
      <nav>${prev?jump(prev.id,'‹ 上页'):'<span>工坊</span>'}
      ${jump('contents','速查')}${jump('training','练法')}${jump('routes','章节')}
      ${jump('cover',format(s.id)+' / '+sections.length)}
      ${next?jump(next.id,'下页 ›'):'<span>完</span>'}</nav>
    </footer>
  </section>`;
  return page.replace(/<i data-ref="([\w-]+)"><\/i>/g,(_,id)=>'<i>'+format(id)+'</i>');
});
for(const part of parts)for(const m of part.matchAll(/href="#([^"]+)"/g)) assert(keys.has(m[1]),m[1]+' 缺少链接');


const css=readFileSync(new URL('./pocket.css',import.meta.url),'utf8');
const html='<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>万紫千红 · 出击与培养手册</title><style>'+css+'</style></head><body>'+parts.join('')+'</body></html>';
const executablePath=process.env.CHROMIUM_PATH;
const channel=!executablePath && process.platform==='win32' && !existsSync(chromium.executablePath())?'msedge':undefined;
const browser=await chromium.launch({executablePath,channel});
try {
  const page=await browser.newPage({viewport:{width:528,height:936},offline:true});
  await page.emulateMedia({media:'print'});
  await page.setContent(html);
  await page.evaluate(()=>document.fonts.ready);
  const reports=await page.evaluate(()=>{
    const list=Array.from(document.querySelectorAll('.paper'));
    const metrics=node=>({id:node.id,page:node.offsetHeight,space:Math.floor(node.querySelector('footer').getBoundingClientRect().top-node.querySelector('main').getBoundingClientRect().bottom),
      spill:Math.max(node.scrollWidth-node.clientWidth,node.scrollHeight-node.clientHeight),step:node.dataset.step||'0'});
    for(let step=1;step<=6;step++){
      const over=list.filter(e=>metrics(e).space<5||e.scrollHeight>e.clientHeight);
      if(!over.length)break;
      for(const e of over)e.dataset.step=step;
    }
    return list.map(metrics);
  });
  const bad=reports.filter(r=>r.spill>0 || r.space<2 || r.page!==936);
  console.log(sections.length+' 页，紧凑级别',Object.fromEntries(Array.from({length:7},(_,i)=>[i,reports.filter(r=>r.step===String(i)).length])));
  if(bad.length)console.log('需重排',bad.slice(0,10));
  assert.equal(bad.length,0,'纸面溢出');
  mkdirSync(dir,{recursive:true});
  writeFileSync(filename+'.html',await page.content());
  await page.pdf({path:filename+'.pdf',preferCSSPageSize:true,printBackground:true,outline:true,tagged:true});
  console.log('手册正文与目录已生成，'+keys.size+' 处跳转目标');
} finally {
  await browser.close();
}
