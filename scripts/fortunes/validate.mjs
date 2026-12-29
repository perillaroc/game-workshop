import { blocked, profileId, stageId, subjects, usable } from '../../src/lib/fortunes/planning.mjs';
import { shoppingList } from '../../src/lib/fortunes/shop.mjs';
import { templePayment } from '../../src/lib/fortunes/world.mjs';
import { lateParty } from '../../src/lib/fortunes/party.mjs';
import { day } from '../../src/lib/fortunes/schedule.mjs';
import { strict as assert } from 'node:assert';

const idRule = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validText = value => typeof value === 'string' && value.trim().length > 0;
const number = n => Number.isInteger(n) && n >= 0;
// Source task names can contain questions. Editorial headings and summaries must stay declarative.
export const questionTitle = /[?？]|(?:吗|么|呢|几时|哪里|哪个|哪些|哪位|哪一|哪条|哪种|哪儿|为何|何时|何处|谁|多少|怎么|如何|怎样|能否|是否|为什么|什么|要不要|可不可以|该不该)/u;
const title = (value, context) => {
  assert(validText(value) && !questionTitle.test(value),
    context + ' 必须用陈述式标题 ' + value);
};
function index(list, type, count) {
  assert(Array.isArray(list), type + ' 需要列表');
  const result = new Map();
  for (const record of list) {
    const id = record.id;
    assert((type === '来源' || type === '复核' ? /^[a-zA-Z0-9-]+$/ : idRule).test(id) && validText(id), type + ' 非法 ID ' + id);
    assert(!result.has(id), type + ' 重复 ID ' + id);
    result.set(id, record);
  }
  if (count !== undefined) assert.equal(result.size, count, type + ' 数量异常');
  return result;
}
function requireRefs(ids, map, context) {
  assert(Array.isArray(ids), context + ' 缺列表');
  for (const id of ids) assert(map.has(id), context + ' 未知引用 ' + id);
  assert.equal(new Set(ids).size, ids.length, context + ' 重复引用');
}
function validateSteps(goal, pages, tasks) {
  const graph = index(goal.conditions, goal.id + ' 条件');
  const active = new Set();
  const done = new Set();
  function visit(id) {
    if (done.has(id)) return;
    assert(!active.has(id), goal.id + ' 条件环路 ' + id);
    active.add(id);
    const step = graph.get(id);
    assert(step && validText(step.label), goal.id + ' 缺条件 ' + id);
    requireRefs(step.needs, graph, goal.id + '/' + id);
    if (step.quest) requireRefs([step.quest], tasks, goal.id);
    if (step.page) requireRefs([step.page], pages, goal.id);
    for (const parent of step.needs) visit(parent);
    done.add(id);
    active.delete(id);
  }
  visit('roster');
  assert.equal(done.size, graph.size, goal.id + ' 存在不影响最终目标的条件');
  const seen = new Set();
  for (const step of goal.conditions) {
    assert(step.needs.every(id => seen.has(id)), goal.id + ' 前置条件顺序错误');
    seen.add(step.id);
  }
  const permissions = goal.permissions;
  if (goal.id === 'anna') {
    assert.equal(permissions.facilities, '部分设施受限');
  } else {
    assert(['experience', 'training', 'changeClass'].every(key => permissions[key] === false),
      goal.id + ' 不允许经验或转职规划');
  }
}

export function validate(model) {
  const { facts: f, pages } = model;
  const articles = index(pages, '文章');
  const persons = index(f.people, '人物', 67);
  const stages = index(f.progress, '进度', 80);
  const weapons = index(f.weapons, '武器', 4);
  const sources = index(f.sources, '来源');
  const routeList = ['cai', 'dietrich', 'theodora', 'leda'];
  const { routes, guests, terms, groupLabels } = f.vocabulary;
  const vocabulary = new Set(Object.keys(terms));
  const names = new Set([...persons.keys(), ...Object.keys(guests)]);
  const checkSources = x => {
    assert(x.sources?.length, x.id + ' 缺少来源');
    requireRefs(x.sources, sources, x.id + ' 来源');
  };
  for (const s of f.sources) {
    assert(validText(s.label) && new URL(s.url).protocol === 'https:' && /^\d{4}-\d{2}-\d{2}$/.test(s.checked), s.id + ' 来源格式错误');
  }
  for (const key of ['people', 'progress', 'weapons', 'recruitment', 'reviews', 'outfits']) f[key].forEach(checkSources);
  for (const p of f.people) {
    assert([p.name, p.jp, p.en, p.join, p.mode, p.edition].every(validText), p.id + ' 名称或加入记录缺失');
    for (const [route, entry] of Object.entries(p.scout)) {
      assert(routeList.includes(route) && (entry.renown === null || number(entry.renown)) &&
        (entry.support === null || number(entry.support)), p.id + ' 挖角异常');
      assert(entry.chapter === null ? p.uncertain : Number.isInteger(entry.chapter) && entry.chapter >= 1 && entry.chapter <= 12,
        p.id + ' 交涉章节缺少依据');
      assert(entry.source === 'scout-' + route && p.sources.includes(entry.source) && (entry.extra === null || validText(entry.extra)),
        p.id + ' 挖角视角与依据不符 ' + route);
    }
  }
  for (const node of f.progress) {
    const { part, route, no } = node;
    title(node.title, node.id);
    assert(node.free === null || Array.isArray(node.free) && node.free.every(validText), node.id + ' 行动窗口错误');
    const sizes = [2, 12, 6, 6];
    assert(number(part) && part < 4 && number(no) && no >= 1 && no <= sizes[part] &&
      (part === 0 || part === 3 ? route === 'shared' : routeList.includes(route)) && routes[route],
      '进度坐标不在本作范围 ' + node.id);
    assert.equal(node.id, 'p' + part + '-' + route + '-' + String(no).padStart(2, '0'));
    assert(node.encounters.length, node.id + ' 缺出击记录');
    const gate = part === 3 && no >= 2 && no <= 5;
    assert(gate ? validText(node.operation) && node.free?.length === 1 : !node.operation, node.id + ' 破门和整备期须分列');
    for (const row of node.encounters) {
      requireRefs([...row.fixed, ...(row.guests || []), ...(row.allies || [])], names, node.id + ' 出击成员');
      assert(number(row.freeSlots) || row.freeSlots === null && node.note, node.id + ' 空值须有核对说明');
      if (row.limit != null) assert(number(row.limit) && row.limit >= row.fixed.length && node.note,
        node.id + ' 地图上限须覆盖已知固定席位且有说明');
    }
    requireRefs(node.also ?? [], stages, node.id + ' 对照视角');
    for (const key of node.also ?? []) assert(key !== node.id && stages.get(key).also?.includes(node.id), node.id + ' 视角缺乏回链');
  }

  const parallelSave = /另存一份|另留存档|独立存档|分开存档|较早的存档|单独存一份|切换存档槽/;
  for (const x of [...pages,...f.battles,...f.sorties]) {
    assert(!parallelSave.test(JSON.stringify(x)),x.id+' 只有一份存档，重玩须查章节起点');
  }
  const battles = index(f.battles, '战役',62);
  const sorties = index(f.sorties, '出击方案',80);
  const signals = new Set();
  for (const b of f.battles) {
    title(b.tag, b.id);
    assert([b.prepare,b.position,b.fight,b.backup,b.after].every(validText),b.id+' 缺整备、站位、行动、退路或战后安排');
    assert(b.goals.length && b.goals.every(g=>validText(g.win)&&validText(g.loss)),b.id+' 缺胜败条件');
    checkSources(b);
  }
  const localMembers = {
    cai:{tialla:1,peter:1,guzran:3,ultand:6},
    dietrich:{fabio:1,esmeralda:2,'yang-jie':4,mikaela:4},
    theodora:{tobias:1,bonaventure:1,lilian:4,lysander:4},
    leda:{buccar:1,sirocco:1,mu:1,olympia:3},
    shared:{'hong-hua':1,troy:1},
  };
  assert.equal(pages.filter(p=>p.group==='story').length,stages.size,'进度与攻略数量不符');
  for (const n of f.progress) {
    const {part, no, route,id} = n;
    const page = articles.get(stageId(n));
    assert(page && page.stage === id && page.group === 'story', id+' 缺章节正文');
    const row = sorties.get(id);
    const core = part===2 ? 'war-'+no : stageId(n);
    const b = battles.get(core);
    assert(row && b && row.battle===core,id+' 视角与战役正文错位');
    signals.add(core);
    checkSources(row);
    assert(row.sources.every(k=>page.sources.includes(k)) && b.sources.every(k=>row.sources.includes(k)), id+' 战例来源未传递给页面');
    assert(row.maps.length===n.encounters.length && row.maps.length===b.goals.length,id+' 连战少了地图或目标');
    assert(n.free?.length ? number(b.turns)&&b.turns>0 : b.turns===null,id+' 行动数应与自由行动期同时给出');
    assert((n.free?.length===2) ? b.search===40&&id==='p1-dietrich-08' : b.search===null,id+' 出海搜索不能并入普通行动');
    assert(part===2 ? validText(row.line) : row.line===null, id+' 缺线路差异');
    assert(row.plans.length===(part===3?3:0)&&row.plans.every(validText),id+' 须区分无战士通关、单线、多线');
    assert(validText(row.swap),id+' 缺替换建议');
    for (const [j,m] of row.maps.entries()) {
      const k = id+' 第 '+(j+1)+' 战';
      const e = n.encounters[j];
      assert(e.fixed.includes(part===0||part===3?'eshmel':route),k+' 本线主角不在固定名额内');
      const ids = [...e.fixed,...(e.guests??[]),...(e.allies??[]),...m.crew,...m.conditional];
      requireRefs(ids,names,k+' 固定、客将、友军或自选');
      const quota = e.freeSlots ?? (e.limit-e.fixed.length);
      assert.equal(m.crew.length+m.conditional.length+m.fills.length+m.extraRoles.length,quota,k+' 示例与席位不符');
      assert([...m.fills,...m.extraRoles].every(validText), k+' 缺补位说明');
      if (n.encounters.length>1) assert(validText(m.where)&&validText(m.action),k+' 连战缺独立行动');
      for (const person of m.crew) {
        const first = localMembers[route][person];
        assert(first && (part===2 || no>=first), k+' 错用其他路线或尚未到场的同伴 '+ person);
      }
      for (const person of m.conditional) {
        const early = persons.get(person)?.scout[route];
        if (part===2) {
          assert(['dietrich','leda'].includes(route) && (person==='creek' && no>=3 || person==='nathan' && no>=4), k+' 战争篇加入顺序错误 '+person);
        } else {
          assert(part===1 && early?.chapter && early.chapter<=no && row.sources.includes(early.source),k+' 提前或跨线交涉 '+person);
        }
      }
    }
  }
  assert.equal(signals.size,battles.size,'存在无进度引用的战役');
  for (const n of [1,2,3,4,5,6]) {
    assert.equal(new Set(f.sorties.filter(r=>r.battle==='war-'+n).map(r=>r.line)).size,4,'战争篇第 '+n+' 章缺少四线独立说明');
  }
  const tasks = index([...f.quests, ...f.paralogues], '委托或外传');
  index(f.dungeons, '迷宫');
  for (const d of f.dungeons) assert(validText(d.name) && [d.part1, d.part3].every(n => n === null || number(n)), '迷宫等级错误 ' + d.id);
  const requests = index(f.quests,'委托',189);
  const withDay = (s,k) => assert(s === null || day(s) !== null,k+' 日期错误 '+s);
  const edges = new Set(), seen = new Set();
  function visitQuest(q) {
    if (seen.has(q.id)) return;
    assert(!edges.has(q.id),q.id+' 前置循环');
    edges.add(q.id);
    for (const name of q.needs) visitQuest(requests.get(name));
    edges.delete(q.id);
    seen.add(q.id);
  }
  for (const q of f.quests) {
    checkSources(q);
    assert(q.appears.length && [q.name,q.kind,q.place,q.objective].every(validText),q.id+' 缺委托内容');
    assert(q.rewards?.length && q.rewards.every(validText),q.id+' 缺委托报酬');
    requireRefs(q.appears,stages,q.id);
    requireRefs(q.contacts,persons,q.id+' 人物');
    requireRefs(q.needs,requests,q.id+' 前置');
    assert.deepEqual(q.appears,q.periods.map(t=>t.stage),q.id+' 路线登记和期限不匹配');
    const lines = new Set();
    for (const t of q.periods) {
      const k = q.id+' / '+t.stage;
      const {route,part} = stages.get(t.stage);
      assert([1,3].includes(part) && !lines.has(route),k+' 委托所属路线错误');
      lines.add(route);
      for (const parent of q.needs) {
        assert(requests.get(parent).appears.some(key=>stages.get(key).route===route), k+' 前置跨线 '+parent);
      }
      withDay(t.acceptBy,k); withDay(t.finish,k);
      if(t.finish && t.acceptBy) assert(day(t.finish)>=day(t.acceptBy),k+' 交付早于接取');
      if(t.chapterEnd!==null) assert(t.chapterEnd===12 && part===1 && !t.acceptBy,k+' 章节截止错误');
      if(t.notice!==null) assert(t.notice>0 && t.notice<=(part===3?6:12),k+' 首次登记错误');
    }
  }
  f.quests.forEach(visitQuest);
  assert.equal(f.quests.flatMap(q=>q.periods).length,375,'委托分线缺漏');
  assert.deepEqual(requests.get('great-dancers-successor').appears,['p1-leda-09'],'舞者须完成第 9 章开场对话');
  assert.equal(f.paralogues.length,9,'外传数量错误');
  for (const p of f.paralogues) {
    checkSources(p);
    requireRefs([p.person],persons,p.id);
    requireRefs(p.contacts,persons,p.id+' 后续招募');
    assert([p.prize,p.place,p.goal,p.plan,p.after].every(validText) && p.gold===20000 && p.renown===150,p.id+' 外传目标或报酬错误');
    assert.deepEqual(p.periods.map(t=>t.route),Object.keys(p.windows),p.id+' 外传路线缺漏');
    for(const t of p.periods) {
      const k=p.id+' / '+t.route;
      assert(routeList.includes(t.route) && t.pickup.length>0 && p.windows[t.route].length===t.pickup.length,k+' 外传窗口错误');
      withDay(t.check,k); withDay(t.finish,k);
      let last=0;
      for(const [a,b] of t.pickup) {
        assert(day(a)>last && day(b)>=day(a),k+' 外传日期或顺序错误');
        last=day(b);
      }
      assert(day(t.check)>=day(t.pickup.at(-1)[0]) && day(t.check)<=last,k+' 提醒日异常');
      if (t.finish) assert(day(t.finish)>=last,k+' 完成早于接取');
    }
  }
  const locations=index(f.places,'地点',310);
  for (const [table,n] of [['army',69],['graces',7],['rebuild',47],['boons',31]]) {
    index(f[table],table,n);
    f[table].forEach(checkSources);
  }
  assert.equal(new Set(f.places.map(p=>p.name)).size,310,'地点名称重复');
  assert.equal(f.places.filter(p=>p.type==='驿站').length,11,'驿站缺漏');
  for(const p of f.places) {
    checkSources(p);
    assert([p.name,p.region,p.type].every(validText) && p.routes.length>0,p.id+' 地图资料缺漏');
    requireRefs(p.routes,new Set([...routeList,'shared']),p.id+' 适用路线');
    requireRefs(p.next,locations,p.id+' 直达站');
    assert((p.type==='驿站') === !!p.next.length,p.id+' 车站关系错误');
    for(const k of p.next) assert(k!==p.id && locations.get(k).next.includes(p.id),p.id+' 驿站缺少回程 '+k);
  }
  for(const a of f.army) {
    requireRefs(a.locations,locations,a.id+' 招募地点');
    assert((a.tutorial || a.locations.length>0) && /^[EDCBA]$/.test(a.rank) && a.stats.length===8 &&
      a.stats.every(number) && validText(a.action),a.id+' 军团或计策缺漏');
  }
  requireRefs(f.rebuild.map(t=>t.town),locations,'复兴原址');
  for(const r of f.rebuild) {
    assert(locations.get(r.town).routes.includes('shared') && r.cost.length>0 &&
      r.cost.every(([item,n])=>validText(item)&&number(n)&&n>0) && number(r.gold) && number(r.points),r.id+' 复兴材料或结算错误');
  }
  for(const g of f.graces) {
    assert(number(g.normal) && number(g.hard) && g.normal<=g.hard && g.effects.length===(g.day?3:1) && validText(g.example),g.id+' 加护数值缺漏');
  }
  for(const b of f.boons) {
    assert(b.steps.length && b.steps.every((s,j)=>number(s.cost) && s.cost>0 && number(s.clears) &&
      s.clears<=4 && validText(s.benefit) && (!j || s.clears>=b.steps[j-1].clears)),b.id+' 祝福购买条件错误');
  }
  assert.equal(f.boons.flatMap(b=>b.steps).reduce((n,s)=>n+s.cost,0),29200,'h-achivement 祝福总价不符');
  const profile = index(f.profiles, '人物档案', 67);
  const lessons = index(f.training, '培养', 64);
  const builds = index(f.builds, '练法');
  const jobs = new Map(f.classes.map(x => [x.name, x]));
  assert.equal(jobs.size,60,'兵种目录缺漏');
  assert.equal(f.classes.length, jobs.size,'兵种重名');
  const subject = new Set(subjects);
  const levels = /^[EDCBAS]\+?$/;
  for (const key of ['profiles', 'builds', 'classes', 'actions', 'training', 'tickets', 'mounts', 'armory', 'materials', 'dungeons']) f[key].forEach(checkSources);
  for (const c of f.classes) {
    requireRefs(c.use, subject, c.name + ' 可用科目');
    const requirements = c.all.concat(c.any);
    assert(requirements.every(([id,r]) => subject.has(id) && levels.test(r)), c.name + ' 考试组合');
    assert(validText(c.master) && c.move > 0 && (c.stage === '基础' || c.ticket && requirements.length),c.name + ' 精通、移动或票证');
    assert(c.stage === '基础' || c.stage === '神将' || c.name === '舞者' || f.tickets.some(t => t.name === c.ticket), c.name + ' 票证未登记');
  }
  for (const record of f.profiles) {
    const id = record.id;
    requireRefs([id], persons, '人物档案');
    assert(articles.get(profileId(id))?.group === 'people', id + ' 缺少人物页');
    assert(jobs.has(record.job) && validText(record.ability), id + ' 初始兵种或能力未登记');
    assert(['deity','normal','locked','ground','anna'].includes(record.access),id + ' 权限类型');
    assert.equal(record.access === 'deity', persons.get(id).mode === '神祇', id + ' 身份错误');
    assert.equal(record.access === 'ground', ['goliath','orchel'].includes(id), id + ' 骑乘权限');
    assert.equal(record.access === 'locked', ['klapka','tahonia'].includes(id), id + ' 转职权限');
    assert.equal(record.access === 'anna', id === 'anna', id + ' 安娜设施例外');
    const candidates = f.builds.filter(b => b.person === id);
    if (record.access === 'deity') {
      assert(!lessons.has(id) && !candidates.length && !record.growth,id+' 神祇不能培养');
    } else {
      assert(lessons.has(id) && record.growth?.length === 9 && record.growth.every(number),id+' 训练或成长率缺行');
      assert.equal(candidates.filter(b => b.type === '首选').length,1,id + ' 缺少唯一首选');
    }
    requireRefs(record.bonds.map(([key]) => key), persons, id + ' 支援');
    for (const [partner,tier] of record.bonds) {
      assert(partner !== id && /^[ABC]$/.test(tier) && profile.get(partner).bonds.some(([back,level]) => back === id && tier === level),id + ' 支援回链不符 '+partner);
    }
  }
  assert.equal(f.profiles.reduce((sum,p) => sum+p.bonds.length,0),460,'支援关系数量异常');
  for (const plan of f.training) {
    requireRefs([plan.id], persons, '培养对象');
    requireRefs([profileId(plan.id)], articles, '培养原稿');
    requireRefs(plan.lines.map(l => l.skill), subject,plan.id+' 科目');
    assert.equal(plan.lines.length, subjects.length, plan.id + ' 缺少科目');
    for (const line of plan.lines) {
      assert(vocabulary.has(line.skill) && levels.test(line.base), plan.id + ' 培养起点错误');
      assert(line.learned.every(([rank, name]) => levels.test(rank) && validText(name)) &&
        new Set(line.learned.map(([,name]) => name)).size === line.learned.length, plan.id + ' 习得信息错误');
      assert(line.learned.length || ['goliath','orchel','anna','klapka','tahonia'].includes(plan.id) &&
        ['flight','horse'].includes(line.skill), plan.id+' 个人习得缺漏 '+line.skill);
    }
    assert.equal(plan.secret.length,plan.id === 'dietrich' ? 9 : 0,plan.id+' 挑战秘传混入等级');
  }
  for (const b of f.builds) {
    const person = profile.get(b.person);
    const page = articles.get(b.id);
    assert(person && page?.group === 'builds' && page.person === b.person,b.id+' 练法归属错误');
    requireRefs(b.path,jobs,b.id+' 兵种');
    requireRefs([b.compare],persons,b.id+' 替补');
    assert(b.compare !== b.person && b.path.length && b.focus.length && ['首选','分支'].includes(b.type),b.id+' 缺少路线或替补');
    title(b.title,b.id);
    for (const n of b.path) assert(person.job === n || !blocked(person,jobs.get(n)),b.id+' 不可转为 '+n);
    for (const name of b.focus) {
      if (b.person === 'anna' && name === '猛攻' && b.path.includes('战象兵')) continue;
      const line = lessons.get(b.person)?.lines.find(row => row.learned.some(([,n]) => n === name));
      assert(line && b.path.some(n => usable(person,jobs.get(n),line.skill)), b.id+' 无法习得或装备 '+name);
    }
  }
  for (const a of f.actions) {
    assert(subject.has(a.skill) && ['战技','魔法'].includes(a.kind) && validText(a.name),a.name+' 战技或魔法类别');
  }
  index(f.mounts,'坐骑',20);
  const gear = index(f.armory,'武器图鉴',100);
  const actionData = new Map(f.actions.map(v=>[v.name,v]));
  const kits=index(f.loadouts,'出击装备',builds.size);
  const gearPairs=new Set();
  for(const k of kits.values()){
    const b=builds.get(k.id);
    const job=jobs.get(k.job);
    const actor=profile.get(b?.person);
    const where='loadouts/'+k.id;
    assert(b && job && k.job===b.path.at(-1) && b.focus.includes(k.move),where+' 兵种或招式不符');
    assert(validText(k.advice) && !gearPairs.has(k.advice),where+' 缺配装判断或重复');
    gearPairs.add(k.advice);
    checkSources(k);
    assert(k.sources.every(s=>articles.get(k.id).sources.includes(s)),where+' 出击来源缺失');
    assert(f.graces.some(g=>g.id===k.grace),where+' 加护不明');
    if(k.mate)assert(actor.bonds.some(([m])=>m===k.mate) && k.mate!==b.person,where+' 搭档需有双向支援');
    if(k.type==='elephant'){
      assert(k.move==='猛攻' && k.job==='战象兵' && b.person==='anna' && !k.gear.length,where+' 安娜的战象条件');
      continue;
    }
    const action=actionData.get(k.move);
    assert(action?.uses && +action.uses>0 && usable(actor,job,action.skill),where+' 招式消耗或兵种许可不符');
    for (const n of [k.move,...k.alternatives]) {
      const row=lessons.get(b.person).lines.find(l=>l.learned.some(([,value])=>value===n));
      assert(row && usable(actor,job,row.skill) && b.focus.includes(n),where+' 未确认可用 '+n);
    }
    if(k.type==='weapon'){
      assert(action.kind==='战技' && new Set(k.gear).size===2 && k.gear.length===2 && !k.alternatives.length,where+' 缺两种常规武器');
      for(const key of k.gear){
        const item=gear.get(key);
        assert(item?.grade && item.skill===action.skill && item.price && item.durability && !key.startsWith('prototype-'),where+' 装备科目或价格不符 '+key);
      }
      if(k.move==='集中投掷') assert(gear.get(k.gear[0]).name==='标枪',where+' 投掷武器条件');
    }else {
      assert(k.type==='spell' && action.kind==='魔法' && k.alternatives.length===2 && !k.gear.length,where+' 法术与替代行动不符');
    }
  }
  index(f.materials,'探索素材');
  for (const w of f.armory) {
    assert(subject.has(w.skill) && w.power >= 0 && w.durability > 0 && w.range,w.name+' 武器属性');
    const item = weapons.get(w.id);
    if (item) for (const key of ['power','hit','crit','durability','range','weight','avoid'])
      assert.equal(w[key],item.tiers[0][key],w.name+' 基础数值不一致 '+key);
  }
  for (const m of f.materials) for (const x of m.spots) {
    assert(validText(x.name) && x.path.split(' ').every(r => r === 'all' || routes[r]),m.name+' 采集地点或路线');
  }
  for (const d of f.dungeons) for (const phase of ['part1','part3']) {
    const list = d.chests[phase] ?? [];
    assert(list.every(x => validText(x) && x !== d.name && !x.includes('LV')),d.id+' 宝箱记录');
  }
  index(f.outfits, '特殊服装', 4);
  index(f.reviews, '复核', 6);
  index(f.recruitment, '招募', 4);
  for (const g of f.recruitment) {
    requireRefs([g.id], persons, '招募');
    requireRefs([g.id], articles, '招募页');
    requireRefs([g.entry], stages, '招募起点');
    validateSteps(g, articles, tasks);
  }
  for (const w of f.weapons) {
    assert.equal(w.id, 'prototype-' + w.number);
    assert.equal(w.number, { cai: 7, dietrich: 1, theodora: 11, leda: 5 }[w.owner], w.id + ' 主角不匹配');
    assert.equal(w.step, 'p1-' + w.owner + '-04');
    assert(tasks.get(w.quest)?.appears.includes(w.step) && w.quest.startsWith('to-' + w.owner + '-'), w.id + ' 委托路线错误');
    assert([w.accept, w.complete, w.equip, w.catchup].every(validText) && w.rewards.length, w.id + ' 取得信息不足');
    assert.equal(w.tiers.length, 4, w.id + ' 强化段数错误');
    assert(w.repair?.base === 500 && w.repair.material[0] === '阿加尔金属' && w.repair.material[1] === 1 &&
      w.repair.upgraded === null, w.id + ' 维修依据与 R04 不符');
    // Prices in the incremental table must reproduce the independently recorded cumulative price.
    let cumulative = 0;
    for (const [i, t] of w.tiers.entries()) {
      assert([t.gold, t.power, t.durability, t.weight, t.hit, t.crit, t.avoid].every(number) &&
        validText(t.range) && (i === 0 ? t.gold === 0 && t.material === null :
          t.gold > 0 && validText(t.material?.[0]) && number(t.material[1]) && t.material[1] > 0), w.id + ' 强化段错误 ' + i);
      cumulative += t.gold;
      assert.equal(cumulative, [0, 1500, 3500, 6500][i], w.id + ' 第 ' + i + ' 段累计费用与 R04 不符');
    }
    assert.equal(articles.get(w.owner + '-4')?.weapon, w.id, w.id + ' 章节指向错误');
    assert(articles.get(w.owner + '-4').body.includes('(@' + w.id + ')'), w.id + ' 缺委托正文入口');
    requireRefs([w.id, w.owner], articles, w.id);
  }

  // Cross-links span systems, recruitment steps, resource estimates and both finale battles.
  const operations = index(f.transfer,'继承操作',9);
  requireRefs(['resume','fresh','replay','war','skip','recall','repeat','fusion','section'],operations,'R06');
  const aspects=['人物与加入','等级和能力','技能与兵种','支援','地图与委托','名声','坐骑和军团兵','物品与材料','金钱','加护与碎片'];
  for (const op of f.transfer) {
    checkSources(op);
    title(op.name,op.id);
    assert(validText(op.when) && validText(op.care),op.id+' 缺操作与回退条件');
    assert.deepEqual(op.fields.map(([k])=>k),aspects,op.id+' R06 继承项目或顺序错误');
    assert(op.fields.every(v=>v.length===2 && validText(v[1])),op.id+' R06 缺具体对照');
  }
  for (const r of f.reviews) {
    title(r.name,r.id);
    assert([r.status,r.adopt,r.limit,r.fallback,r.capture].every(validText),r.id+' 复核结论与保留项不全');
  }
  for (const r of f.reviews) {
    assert(r.affected.length && new Set(r.affected).size===r.affected.length,r.id+' 缺少受影响页或条目重复');
    requireRefs(r.affected,articles,r.id+' 关联关卡与练法');
  }
  const shop=f.secretShop;
  checkSources(shop);
  assert.equal(shop.boon,'boon-16','salvation-shop 错用其他商店折扣');
  const discount=f.boons.find(o=>o.id===shop.boon);
  assert.equal(discount?.name,'道具购买折扣','boon-16 道具购买折扣名称');
  assert.deepEqual(discount.steps.map(x=>[x.benefit,x.cost,x.clears]),[['10%',300,0],['20%',300,1],['30%',300,2]],'boon-16 折扣费用或通关人数错误');
  assert.equal(shop.price,20000,'salvation-shop 单件原价与 shop-list 不一致');
  assert.equal(shop.items.length,6,'salvation-shop 仅六件');
  assert.equal(new Set(shop.items.map(([name])=>name)).size,6,'salvation-shop 重复库存');
  assert(shop.items.every(([name,effect])=>validText(name) && validText(effect)),'salvation-shop 缺道具效果');
  assert.equal(shoppingList(shop.price,shop.items.length,30).total,84000,'shop-log 七折总价');
  assert.equal(f.recruitment.find(r=>r.id==='anna').permissions.changeClass,true,'info2 安娜的资格考试');
  const temples = index(f.temples,'神殿',7);
  for (const [key,count] of [['restore',7],['grace',7],['request',6],['job',6],['person',3],['final',3]]) {
    const values=f.temples.map(t=>t[key]).filter(Boolean);
    assert(values.length===count && new Set(values).size===count,'temples 重复或遗漏 '+key);
  }
  for (const t of temples.values()) {
    checkSources(t);
    const r=f.rebuild.find(v=>v.id===t.restore);
    const g=f.graces.find(v=>v.id===t.grace);
    const site=locations.get(t.id);
    assert(r?.town===t.id && r.type==='神殿' && g && site?.name.startsWith(g.name.split('的')[0]+'神殿'),t.id+' 神殿、复兴与加护对应错误');
    assert.equal(r.gold,5000,t.id+' 复兴报酬');
    assert.equal(r.points,200,t.id+' 复兴救世值');
    if (t.request) {
      const q=requests.get(t.request);
      assert(q && q.name.startsWith(g.name.split('的')[0]) && q.appears.includes('p3-shared-02'),t.id+' 神殿委托错误');
      assert(jobs.has(t.job) && q.rewards.includes('兵种解锁 · '+t.job),t.id+' 兵种与委托报酬对应错误');
      assert.deepEqual(templePayment(q),{id:q.id,cost:[],gold:10000,points:100},q.id+' 委托报酬与预算不一致');
    } else assert(t.id==='fortunas-temple' && !t.job && !t.person,'芙托娜神殿无兵种委托');
    if(t.person) {
      const q=requests.get(t.final);
      const goal=f.recruitment.find(u=>u.id===t.person);
      assert(q?.needs.includes(t.request) && q.contacts.includes(t.person),t.id+' 神祇入队委托接续错误');
      assert(goal?.conditions.find(v=>v.id==='request')?.quest===t.request &&
        goal.conditions.find(v=>v.id==='final')?.quest===t.final,t.person+' 招募清单与神殿不符');
    } else assert(!t.final,t.id+' 无招募对象时不列最后委托');
  }
  const late = index(f.lateSeats,'终盘补位',4);
  requireRefs(f.recruitment.map(r=>r.id),late,'终盘招募候选');
  for(const x of late.values()){
    checkSources(x);
    assert(x.seats.length===2 && validText(x.advice),'salvation-6 '+x.id+' 缺少两战说明');
  }
  const finish=stages.get('p3-shared-06');
  for(const [i,m] of sorties.get(finish.id).maps.entries()){
    const {fixed,freeSlots}=finish.encounters[i];
    const party=lateParty({crew:[...fixed,...m.crew],roles:[...m.fills,...m.extraRoles],limit:fixed.length+freeSlots},f.lateSeats,[...late.keys()],i);
    assert(party && party.limit===[17,25][i],'salvation-6 第 '+(i+1)+' 战重复岗位、人物或席位越界');
  }

  const slots = new Set();
  for (const name of Object.values(groupLabels)) title(name, '分组');
  for (const p of pages) {
    const key = p.group + '/' + p.id;
    assert(groupLabels[p.group] && number(p.order) && !slots.has(p.group + p.order), key + ' 分组或排序重复');
    slots.add(p.group + p.order);
    assert(p.file === key + '.md', key + ' 文件路径必须匹配 ID');
    title(p.title, key);
    assert(validText(p.summary) && validText(p.body) &&
      p.body.replace(/^#+.*$/gm, '').replace(/\s+/g, '').length >= 50, key + ' 正式页空白或缺少内容');
    assert(!/(^|\n)# |<\w|[{}]|^import |^export /m.test(p.body), key + ' 只接收纯 Markdown 正文');
    for (const [, head] of p.body.matchAll(/^#{2,6}\s+(.+)$/gm)) title(head, key);
    checkSources(p);
    requireRefs(p.terms, vocabulary, key + ' 术语');
    requireRefs(p.related, articles, key + ' 相关阅读');
    for (const [, ref] of p.body.matchAll(/\]\(([^)]*)\)/g)) {
      assert(ref.startsWith('@') && articles.has(ref.slice(1)), key + ' 未知正文目标 ' + ref);
    }
    if (p.group === 'people' && p.id !== 'pair') requireRefs([p.person ?? p.id], persons, key);
    if (p.group === 'builds') requireRefs([p.id], builds, key);
    if (p.group === 'weapons') requireRefs([p.id], weapons, key);
    if (p.group === 'story') {
      const n = stages.get(p.stage);
      assert(n && p.id === stageId(n), key + ' 视角错误');
      if (p.weapon) assert.equal(weapons.get(p.weapon)?.owner, n.route, key + ' 跨线物品');
    }
  }
  requireRefs(['cai-3', 'cai-4', 'cai-5', 'pair', 'cai', 'tialla', 'dietrich', 'theodora', 'leda', 'eshmel', 'exams', 'roster',
    'calendar', 'quests', 'dungeons', 'paralogues', 'outfits', 'evidence', 'merge', 'centurio', 'temples'], articles, '首批目录');
  return model;
}
