// Index what the chosen route can do. Enemy examples and other routes never supply keywords.
const levels=['E','E+','D','D+','C','C+','B','B+','A','A+','S','S+'];
export function routeKeywords(person,b) {
  const p=b.projects;
  const job=p.职业路径.split(' → ').at(-1);
  const goal=new Map([p.主修,p.副修].join('、').split('、').map(s=>s.split(' ')));
  const actor=person.id!=='byleth'?person.name:
    '主角 '+(b.id==='falcon'?'贝雷丝 女主角':b.id==='grappler'?'贝雷特 男主角':'贝雷特 贝雷丝 男女通用');
  const caster=['暗飞马骑士','暗骑士','格莫瑞','瓦尔基里','术士','主教','舞者','战斗武僧','涅槃那','欺诈师','死神骑士'].includes(job);
  const skills=person.learned.groups.flatMap(g=>g.skills).filter(s=>
    !s.caveat && levels.includes(s.level) && levels.indexOf(s.level)<=levels.indexOf(goal.get(s.subject))
    && (caster||!['理学','信仰'].includes(s.subject)));
  const words=[actor,b.title,b.signature,job,b.condition,p.主修,p.副修,...skills.map(s=>s.name),
    ...b.body.arts.filter(a=>!a.label.startsWith('◇')).map(a=>a.label),
    ...b.body.skills.filter(a=>!a.label.startsWith('◇')).map(a=>a.label)];
  // Match role synonyms only for routes investing in the corresponding ability.
  if (caster && skills.some(s=>s.subject==='理学')) words.push('法师 魔法输出 施法');
  if (caster && skills.some(s=>s.english==='Heal')) words.push('治疗 加血 奶妈 回复');
  if (skills.some(s=>['Warp','Rescue'].includes(s.english))||b.id==='trickster') words.push('位移辅助');
  if (goal.has('弓')) words.push('弓术 箭术');
  if (['弓骑士','巴巴罗萨','狙击手'].includes(job)||person.id==='cyril') words.push('弓手 远射');
  if (job==='刀剑将领') words.push('剑圣');
  if (job==='舞者') words.push('支援 再行动 跳舞');
  if (/飞龙|飞马|巴巴罗萨/.test(job)) words.push('飞行');
  if (['要塞','凯萨琳'].includes(job)||/反击|引敌|反攻/.test(b.title)) words.push('前排 防守');
  if (job==='凯萨琳') words.push('皇帝');
  if (goal.has('格斗')) words.push('拳手 格斗术');
  return words.join(' ');
}
