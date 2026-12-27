import { classes, actions } from './project-facts.mjs';

export const labels=['主修','副修','选修','职业路径','额外精通','取舍','属性','纹章与遗产','装备门槛','指挥与计策','支援与副官','无需投入'];
const ranks=['E','E+','D','D+','C','C+','B','B+','A','A+','S','S+'];
const subjects=['剑','枪','斧','弓','格斗','理学','信仰','指挥','重装','马术','飞行'];
const row=(label,text)=>({label,text});
const common=[
  'B 破斧者／S 剑必杀 +10／S+ 剑术专家',
  'B 破剑者／S 枪必杀 +10／S+ 枪术专家',
  'B 破枪者／S 斧必杀 +10／S+ 斧术专家',
  'C 近距离反击／S 弓必杀 +10／S+ 箭术专家',
  'S 格斗必杀 +10／S+ 格斗术专家',
  'S 黑魔法射程 +1／S+ 黑魔法专家',
  'S 白魔法射程 +1／S+ 白魔法专家（仅攻击）',
  'B 守卫的用兵术／S+ 进攻的用兵术',
  'C 重量 −3／A+ 重量 −5／S+ 克制重装无效',
  'C 技巧 +4／A+ 移动 +1／S+ 克制骑马无效',
  'B 警戒姿态／A+ 警戒姿态+／S+ 克制飞行无效',
];
// Brief selection advice. Ranges and costs are kept separately in project-facts.
const use={
  'Sunder':'需要必杀才有机会击倒时考虑，稳杀优先普通攻击',
  'Wrath Strike':'普攻差一点时补威力与命中','Grounder':'对飞行目标有效',
  'Hexblade':'按魔法伤害打低魔防','Windsweep':'封住这次反击，适合安全削血',
  'Haze Slice':'提高交战回避，仍要准备承受反击','Bane of Monsters':'打魔物弱点',
  'Finesse Blade':'技巧高时更有利','Soulblade':'造成魔法伤害，魔防越高威力越大',
  'Tempest Lance':'不能追击时提高单发威力','Shatter Slash':'战后降防，让物理队友接手',
  'Knightkneeler':'对骑马目标有效','Hit and Run':'提高回避，战后后撤一格，先检查退路',
  'Monster Piercer':'提高回避并克制魔物','Lance Jab':'速度高时更有利',
  'Vengeance':'每损失 1 HP 增加 1 点威力','Glowing Ember':'防守高时威力更大',
  'Swift Strikes':'主动连续刺两枪，不靠攻速追击','Frozen Lance':'魔法伤害，技巧也能增加威力',
  'Smash':'铁斧补命中','Spike':'提高威力与命中，适合收尾','Helm Splitter':'对重装有效',
  'Monster Breaker':'克制魔物','Diamond Axe':'高威力但命中下降，先看预报',
  'Exhaustive Strike':'耐久越多威力越大，会用尽武器','Armored Strike':'防守影响威力',
  'Wild Abandon':'用命中换高威力与必杀','Focused Strike':'命中不足时选用',
  'Lightning Axe':'魔法伤害，魔防也能增加威力','Curved Shot':'提高命中，适合远处补刀',
  'Deadeye':'超远射，留意距离带来的命中损失','Heavy Draw':'用高威力补伤害',
  'Encloser':'限制移动，敌人仍可出手','Ward Arrow':'本回合压制法师',
  'Point-Blank Volley':'贴身连续两箭，先留退路','Monster Blast':'射击魔物',
  'Waning Shot':'降低力量，保护前排','Break Shot':'降防后让物理队友接手',
  'Schism Shot':'先降魔防，再交给施法者','Draining Blow':'按造成伤害的一半回复',
  'Mighty Blow':'重威力与必杀，命中略降','Bombard':'主动连打两次',
  'Rushing Blow':'战后前移，避开危险落点','Fading Blow':'战后退一格',
  'Mystic Blow':'手甲打魔法伤害，针对低魔防','Nimble Combo':'连续两拳并提高回避',
  'One-Two Punch':'确保追击，仍要承受中间的反击','Monster Crusher':'克制魔物',
  'Healing Focus':'回复自身一半最大生命，消耗行动','Smite':'把相邻队友推出两格',
  'Heal':'相邻单体治疗','Physic':'远程单体治疗','Fortify':'范围内多名队友一起治疗',
  'Recover':'相邻强效治疗','Rescue':'把队友拉到自己身边，预留空格',
  'Restore':'解除范围内异常','Silence':'封锁敌方施法','Ward':'提高一名队友的魔防',
  'Warp':'把相邻队友送到范围内空格','Seraphim':'破魔物防线','Nosferatu':'攻击后吸血',
  'Luna Λ':'无视魔防，不能追击','Mire B':'降低防守，帮物理队友增伤','Swarm Z':'降低速度，帮助同伴追击',
  'Banshee Θ':'限制移动，仍须离开攻击范围','Dark Spikes T':'专打骑兵',
  'Bolting':'长距离单点，不能追击','Meteor':'远距离波及目标身旁敌人，不能追击',
  'Excalibur':'攻击飞行单位','Thoron':'隔着前排打三格','Death Γ':'三格攻击，注意保留次数',
};
function purpose(s) {
  if (!Object.hasOwn(actions,s.english)) return '待资料补充';
  return use[s.english] || (actions[s.english][1]<=3?'高威力攻击，留给关键目标':'常规攻击，按命中与追击预报换用');
}

const generalArts=[
  ['剑','D','烈击','Wrath Strike'],['剑','C','对空斩（Grounder）','Grounder'],
  ['枪','D','旋风枪','Tempest Lance'],['枪','C','弑骑一击（Knightkneeler）','Knightkneeler'],
  ['斧','D','猛击','Smash'],['斧','C','破盔','Helm Splitter'],['弓','D','曲射','Curved Shot'],
  ['格斗','D','后撤拳（Fading Blow）','Fading Blow'],['格斗','C','前突拳（Rushing Blow）','Rushing Blow'],
  ['格斗','B','冥想','Healing Focus'],['重装','B','重击（推开友军）','Smite'],
].map(([subject,level,name,english])=>({subject,level,name,english}));
const dark=['Miasma Δ','Mire B','Swarm Z','Banshee Θ','Death Γ','Luna Λ','Hades Ω','Dark Spikes T'];
const schoolOf=s=>s.subject==='信仰'?'白':dark.includes(s.english)?'暗':'黑';
function spell(s,job) {
  if (!Object.hasOwn(actions,s.english)) return {text:'射程与次数待核'};
  const [range,base]=actions[s.english], kind=schoolOf(s);
  const on=classes[job].on;
  const doubled=job==='格莫瑞'||job==='主教'&&kind==='白'||job==='术士'&&kind==='黑';
  const granted=s.english==='Heal'&&['牧师','战斗武僧'].includes(job)||s.english==='Fire'&&job==='术师';
  const can=on.includes('可施法')||on.includes('魔法减半');
  const total=Math.ceil(base*(doubled||granted?2:1)/(on.includes('魔法减半')?2:1));
  const reach=job==='瓦尔基里'&&kind!=='白'?range.replace(/\d+$/,n=>String(Number(n)+1)):range;
  const distance=reach.replace('Magic/','魔力 ÷ ')+(reach.includes('/')?'（舍去小数）':'')+' 格';
  const estimate=granted && on.includes('魔法减半') ? ' · 规则推算，待实机核对' : '';
  const count=can?'本职 '+total+' 次'+(granted?'（计入职业自带）':'')+estimate:'本职不能施放';
  return {kind,count,text:kind+'魔法 · '+distance+' · 基础 '+base+' 次 → '+count};
}
function art(s,job) {
  // Draft manuscripts can introduce a name before its numeric record exists.
  if (!Object.hasOwn(actions,s.english)) return '射程与耐久待核';
  const [range,uses]=actions[s.english];
  if (!uses) return s.name==='冥想'?'自身 · 不耗耐久':'相邻友军 · 不耗耐久';
  const cost=s.english==='Exhaustive Strike'?'剩余全部':uses;
  const fist=s.subject==='格斗'&&job!=='战斗武僧'&&job!=='涅槃那'&&job!=='欺诈师'&&job!=='舞者';
  const restriction=fist&&['瓦尔基里','暗飞马骑士','暗骑士'].includes(job)?' · 下马或降落后仍不能戴手甲':
    fist&&classes[job].on.includes('再移动')?' · 须下马或降落':
    fist&&classes[job].on.includes('可施法')?' · 本职不能戴手甲':'';
  return s.subject+' · '+range+' 格 · 耗 '+cost+' 耐久'+restriction;
}
function pathFor(p) {
  const jobs=p.职业路径.split(' → ');
  const extra=p.额外精通==='无'?[]:p.额外精通.split('、');
  for (const name of [...jobs,...extra]) if (!Object.hasOwn(classes,name)) throw Error('职业名无效 '+name);
  return {jobs,extra,job:jobs.at(-1)};
}
function targets(p) {
  const goals=new Map();
  for (const label of labels.slice(0,3)) {
    if (p[label]==='无') continue;
    for (const item of p[label].split('、')) {
      const [subject,level,invalid]=item.split(' ');
      if (invalid || goals.has(subject) || !subjects.includes(subject) || !ranks.includes(level)) throw Error('科目重复或等级无效 '+item);
      goals.set(subject,{label,level});
    }
  }
  if (!goals.size) throw Error('缺少科目目标');
  const skipped=subjects.filter(s=>!goals.has(s)).join('、')||'无';
  if (p.无需投入!==skipped) throw Error('请核对无需投入的科目，应为 '+skipped);
  return goals;
}
export function verifyProjects(p) {
  for (const key of labels) if(!p[key]) throw Error('缺少培养项目 '+key);
  targets(p);
  pathFor(p);
}
const signed=x=>Number(x)>0?'+'+x:x;
const forClass=(job,kind)=>{
  const {exam,on,mastery}=classes[job];
  return row(job+' · '+kind,exam+'。在职 · '+on+'。精通 · '+mastery+'。');
};
export function projectsFor(person,b) {
  const p=b.projects, goals=targets(p);
  const {job,jobs,extra}=pathFor(p);
  const isDark=['edelgard','hubert','lysithea','hapi'].includes(person.id);
  const [arts,reason,faith]=person.learned.groups.map(g=>g.skills);
  const {base,boost,growth}=classes[job];
  const groups=[];
  const add=(key,title,intro,rows)=>groups.push({key,title,intro,rows});
  const status=({subject,level,caveat})=>{
    if (caveat) return '等级待实机核对';
    if (level==='才能开花') return '另需开花';
    const g=goals.get(subject);
    if(!g) return '另练';
    if(ranks.indexOf(level)>ranks.indexOf(g.level)) return '高于目标';
    return g.label==='选修'?'选修所得':'目标内';
  };
  const abilityRows=subjects.map((subject,i)=>{
    const g=goals.get(subject);
    const level=g?.level;
    const tag=g?g.label+' '+level:'无需投入';
    const benefits=common[i].split('／');
    if(i<8) ['E+','D+','C+','B+','A+'].forEach((rank,j)=>benefits.push(rank+' 熟练 Lv.'+(j+1)));
    const order=t=>ranks.indexOf(t.split(' ')[0]);
    const stop=ranks.indexOf(level);
    const describe=arr=>arr.map(t=>i===5 && isDark?t.replace('黑魔法','暗魔法'):t).join('、');
    benefits.sort((a,b)=>order(a)-order(b));
    const within=describe(benefits.filter(t=>order(t)<=stop));
    const beyond=describe(benefits.filter(t=>order(t)>stop));
    return row(subject+' · '+tag,[within&&'到档可得 '+within,beyond&&(g?'继续练 ':'另练 ')+beyond].filter(Boolean).join('。'));
  });
  const category=r=>['主修','副修','选修','无需投入'].findIndex(t=>r.label.includes(t));
  abilityRows.sort((a,b)=>category(a)-category(b));
  add('study','十一门科目与特技',p.取舍,[...abilityRows,row('个人习得与开花',person.notes.find(x=>x.startsWith('科目与特技。'))?.slice(6).trim()||'无额外项目')]);
  add('classes','转职与额外精通','取得资格后仍要练满职业经验。在职效果随职业更换，精通所得可以带走，标为「专用」的招式只在对应职业自动启用。',[
    ...jobs.map(j=>forClass(j,j===job?'目标':'途中')), ...extra.map(j=>forClass(j,'选修')),
    row('初始职业','贵族或平民可用半数魔法，精通 HP +5。已入队的高级职业不要求重走初级路径。'),
    row('栏位','个人特技与职业自带不占格。可装特技至多五项，熟练只选当前最高档。'),
  ]);
  const artRows=list=>list.map(s=>row(s.name+' · '+s.subject+' '+s.level,status(s)+' · '+art(s,job)+' · '+purpose(s)+(s.caveat?'。'+s.caveat:'')));
  add('moves','战技与专武','个人、开花与通用战技共用三格。武器战技按基础射程和一次发动的耐久列出。职业专用见转职表，遗产专技随对应武器和纹章出现，均不占三格。',[
    row('纹章与遗产',p.纹章与遗产),...artRows(arts),...artRows(generalArts),
  ]);
  const spells=[...reason,...faith];
  const can=classes[job].on.includes('可施法')||classes[job].on.includes('魔法减半');
  const casters=jobs.slice(0,-1).filter(j=>/可施法|魔法减半/.test(classes[j].on));
  add('magic','理学与信仰 · '+spells.length+' 种',job+(can?'能施法。次数按每张地图计算，不占战技格。':'不能施法。已学的法术要换到施法职业才可用。')+
    (casters.length?'途中可施法的职业有'+casters.join('、')+'。':'')+'射程装备另计。'+(spells.some(s=>s.english==='Warp')?'传送须先邻接队友，表内为落点距离。':''),spells.map(s=>
    row(s.name+' · '+s.subject+' '+s.level,status(s)+' · '+spell(s,job).text+' · '+purpose(s)+(s.caveat?'。'+s.caveat:''))));
  add('stats','属性与成长',p.属性,[
    row('怎么看数值','个人初值按基础表，实际入队值随等级变化。职业成长按百分点加减。在职修正括号内是骑乘追加，离职不保留。考取职业时，低于对应基础值的属性才补差，剧情与入队职不当作补点考试。'),
    ...person.stats.map(({label,initial,growth:rate},i)=>row(label,'初值 '+initial+' · 个人 '+rate+' · 职业 '+signed(growth[i])+' · 在职 '+boost[i]+' · 职业基础 '+base[i])),
  ]);
  add('team','装备、指挥与支援','武器可轮换。盾、戒指和法杖共用一个配件位，骑士团只带一支。',[
    row('装备门槛',p.装备门槛),row('指挥与计策',p.指挥与计策),row('支援与副官',p.支援与副官),
    row('副官培养','按副官职业可追击、防御或治疗。副官能累积职业经验和相应技能经验，不能靠副官位练指挥。防御型用来防追击，无法保住第一击。'),
  ]);
  return groups;
}
