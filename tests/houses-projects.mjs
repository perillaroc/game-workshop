import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classes } from '../scripts/guides/project-facts.mjs';
import { projectsFor } from '../scripts/guides/projects.mjs';

const {panels}=JSON.parse(readFileSync('src/data/houses-guide.json','utf8'));
const ranks='E E+ D D+ C C+ B B+ A A+ S S+'.split(' ');
const viaMastery={
  '鬼神一击':'土匪','飞燕一击':'飞马骑士','魔神一击':'术师','速度 +2':'剑客','力量 +2':'战士',
  '防守 +2':'士兵','命中 +20':'弓箭手','魔力 +2':'修道士','回击':'战争将领','神圣之力':'涅槃那',
  '应击':'死神骑士','格斗回避 +20':'战斗武僧','剑回避 +20':'舞者',
};
const viaSubject={
  '警戒姿态':'飞行 B','近距离反击':'弓 C','技巧 +4':'马术 C','箭术 Lv.5':'弓 A+',
  '愤怒之阵':'指挥 C','埋伏之阵':'指挥 A','速度支援':'指挥 C+','力量支援':'指挥 D',
};
const manual=rows=>rows.filter(a=>!a.label.startsWith('◇'));
const detail=s=>s.split(' ·')[0].trim();
function audit(person,b) {
  const p=b.projects;
  assert(p,b.url);
  const classesTaken=[...p.职业路径.split(' → '),...p.额外精通.split('、').filter(x=>x!=='无')];
  const plan=new Map([p.主修,p.副修,p.选修].join('、').split('、').filter(x=>x!=='无').map(t=>t.split(' ')));
  const atLeast=goal=>{
    const [subject,level]=goal.split(' ');
    assert(ranks.includes(level)&&ranks.indexOf(plan.get(subject))>=ranks.indexOf(level),b.url+' 未列 '+goal);
  };
  const recommendations=b.body.quick.map(s=>s.text);
  const kit=recommendations[3];
  const groups=Object.fromEntries(projectsFor(person,b).map(g=>[g.key,g]));
  assert.equal(groups.study.rows.length,12);
  assert.equal(groups.stats.rows.length,10);
  for (const job of classesTaken) {
    assert(classes[job]);
    assert(groups.classes.rows.some(r=>r.label.startsWith(job+' · ')),b.url);
    if (job==='修道士'||job==='战士') {
      const choices=job==='战士'?['弓','斧','格斗']:['理学','信仰'];
      assert(choices.some(s=>ranks.indexOf(plan.get(s))>=2),b.url+' '+job);
    } else for (const [goal] of classes[job].exam.matchAll(/(?:剑|枪|斧|弓|格斗|理学|信仰|指挥|重装|马术|飞行) [A-E]\+?/g)) atLeast(goal);
  }
  for (const a of manual(b.body.skills)) {
    const name=detail(a.label);
    assert(recommendations[1].includes(name),b.url+' '+name);
    if (viaMastery[name]) assert(classesTaken.includes(viaMastery[name]),b.url+' '+name);
    else if(viaSubject[name]) atLeast(viaSubject[name]);
    else if (name!=='HP +5') {
      assert(name.endsWith('（最高已学档）'),b.url+' '+name);
      atLeast(name.split('（')[0].replace('箭','弓').replace(/术$/,'')+' E+');
    }
  }
  for (const a of manual(b.body.arts)) {
    const name=detail(a.label);
    assert(recommendations[2].includes(name),b.url+' '+name);
    if (name==='拉近') { assert(classesTaken.includes('修道士')); continue; }
    const target=a.label.split(' · ')[1].trim().replace('箭','弓').replace('术 ',' ');
    atLeast(target);
    const entry=groups.moves.rows.find(s=>s.label===name+' · '+target);
    assert(entry,b.url+' '+a.label);
    const cost=a.text.match(/(?:消耗|耗) *(\d+) *(?:点)?耐久/);
    if(cost) assert(entry.text.includes('耗 '+cost[1]+' 耐久'),b.url+' '+name+' 消耗');
    if(name!=='冥想') assert(kit.includes(target[0]),b.url+' '+name+' 武器');
  }
  for(const [,metal,weapon] of kit.matchAll(/([铁钢银])(剑|枪|斧|弓|手甲)/g)) {
    atLeast((weapon==='手甲'?'格斗':weapon)+' '+({铁:'E',钢:'D',银:'B'})[metal]);
  }
  const [arts,reason,faith]=person.learned.groups;
  assert.equal(groups.magic.rows.length,reason.skills.length+faith.skills.length);
  for(const skill of arts.skills) assert(groups.moves.rows.some(s=>s.label===skill.name+' · '+skill.subject+' '+skill.level));
  for(const s of groups.magic.rows) {
    const spell=s.label.split(' · ')[0];
    const match=recommendations[2].match(new RegExp('(?<!远程|全体)'+spell+'[^，。、]*?(\\d+) 次'));
    if(match) assert(s.text.includes('本职 '+match[1]+' 次'),b.url+' '+spell);
  }
  assert(!/Lv(?![.\d])|未取得的格子可先空着/.test(JSON.stringify(b.body.quick)),b.url);
  assert.match(kit,/命中戒指|知识宝珠/);
  assert(!/命中戒指.*知识宝珠|知识宝珠.*命中戒指/.test(kit));
  assert.equal(b.body.kit.filter(r=>r.label.startsWith('骑士团')).length,1);
  if (kit.includes('天马骑士团')) atLeast('指挥 D');
}
const book=(id,bid)=>projectsFor(panels[id],panels[id].builds.routes.find(b=>b.id===bid));
for (const [actor,job] of [['hubert','dark-knight'],['hapi','valkyrie'],['flayn','dark-flier']]) {
  const moves=book(actor,job).find(g=>g.key==='moves').rows;
  assert(moves.some(s=>s.label.includes('Fading Blow') && s.text.includes('仍不能戴手甲')));
}
const heal=book('balthus','monk').find(g=>g.key==='magic').rows.find(s=>s.label.startsWith('圣疗'));
assert.match(heal.text,/本职 10 次（计入职业自带） · 规则推算，待实机核对/);
const monk=panels.balthus.builds.routes.find(r=>r.id==='monk');
assert.match(monk.signature,/信仰 D 已学圣疗.+推算 10 次/);
assert.match(monk.reason,/基础 10 次先减半.+加倍.+推算.+10 次.+待实机核对/);
assert(monk.body.arts.some(a=>/减半后 5 次.+加倍.+10 次.+规则推算/.test(a.text)));
assert(monk.body.sources.some(s=>s.href==='https://www.fe3h.com/abilities/heal'));
const all=panels.characters.rows.flatMap(({id})=>panels[id].builds.routes.map(b=>[panels[id],b]));
for (const [person,b] of all) audit(person,b);
assert.equal(all.length,77);
console.log('77 条培养项目、考试与习得、装备门槛、武器、耐久、法术次数与配件互斥校验通过。');
