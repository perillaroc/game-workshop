// Run with Node.js 24. The tables are an editorial view of the validated site snapshot.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { gameId, root, synchronize } from './import.mjs';
import { profileId } from '../../src/lib/fortunes/planning.mjs';
import { shoppingList } from '../../src/lib/fortunes/shop.mjs';
import { total } from '../../src/lib/fortunes/math.mjs';

const model = JSON.parse(readFileSync(join(root, 'src/data/fortunes/library.json'), 'utf8'));
synchronize(model);
if (!process.argv[2]) throw new Error('请指定调研表输出目录');
const directory = resolve(process.argv[2]);
mkdirSync(directory, { recursive: true });
const { pages, facts: f } = model;
const { routes, guests, terms, groupLabels } = f.vocabulary;
const names = { ...Object.fromEntries(f.people.map(p => [p.id, p.name])), ...guests };
const tasks = new Map([...f.quests, ...f.paralogues].map(q => [q.id, q.name]));
const human = x => x === null ? '待核' : x ? '可以' : '不可';
const refs = new Map();
const origin = (kind, key, ids) => {
  for (const id of ids) {
    if (!refs.has(id)) refs.set(id, new Set());
    refs.get(id).add(kind + '/' + key);
  }
  return ids.join(' ');
};
const write = (name, headings, rows) => {
  const names = headings.split(' ');
  const lines = [names, ...rows].map((row, i) => {
    assert.equal(row.length, names.length, name + ' 第 ' + i + ' 行列数不符');
    return row.map(field => {
      assert.notEqual(field, undefined, name + ' 第 ' + i + ' 行存在未定义字段');
      assert(field===null || typeof field!=='object',name+' 第 '+i+' 行未展开的字段');
      const value=String(field ?? '待核').replace(/[\t\r\n]+/g, ' ');
      return typeof field==='string' && /^\s*[=+@-]/.test(value) && !/^[+-]?\d+$/.test(value) ? "'"+value : value;
    }).join('\t');
  });
  writeFileSync(join(directory, name + '.tsv'), '\ufeff' + lines.join('\r\n') + '\r\n', 'utf8');
  console.log(name + '　' + rows.length + ' 行');
};
const location = p => '/games/' + gameId + '/guide/' + p.group + '/' + p.id + '/';
const routeKeys = Object.keys(routes).filter(k => k !== 'shared');
const regions = ['序幕', '第一部', '战争篇', '救世篇'];
const availability = (id, field) => f.progress.filter(p => p.encounters.some(e => e[field]?.includes(id))).map(p => p.id).join(' ') || '资料未列';
const memberList = arr => arr === null ? null : arr.map(k => names[k]).join('、') || '未列';
const edition = { base:'本篇', 'pass-2':'扩充票第 2 弹', '1.2.0':'1.2.0 更新' };
write('01-角色名册', '角色ID 简中 日文 英文 版本来源 主要加入方式 核对说明 独立攻略ID 固定出战位置 客将出战位置 非操作友军 争议 依据ID', f.people.map(p => [
  p.id, p.name, p.jp, p.en, edition[p.edition], p.mode, p.join, pages.find(s => s.id === profileId(p.id))?.id,
  availability(p.id, 'fixed'), availability(p.id, 'guests'), availability(p.id, 'allies'), p.uncertain ?? '—', origin('名册', p.id, p.sources),
]));
write('02-分线挖角', '角色ID 姓名 视角 参考章节 名声 支援 交涉或外传线索 加入提醒 待核 分线来源 全部依据ID', f.people.flatMap(p => Object.entries(p.scout).map(([key,v]) => [
  p.id, p.name, routes[key], v.chapter, v.renown, v.support, v.extra ?? '未列', p.join, p.uncertain ?? '—', v.source, p.sources.join(' '),
])));
const free = n => n.free === null ? '未采用日期' : n.free.join('、') || '按章整备';
write('03-进度位置', '进度ID 部 视角 序号 章名 剧情起点 自由行动 破门作战 战斗名 战斗日期 参考等级 出击记录数 同场其他视角 说明 章节攻略ID 依据ID',
  f.progress.map(n => [
    n.id, regions[n.part], routes[n.route], n.no, n.title, n.start ?? '未列', free(n), n.operation ?? '—', n.battle ?? '未单列', n.date ?? '未单列', n.recommended ?? '未列',
    n.encounters.length, n.also?.join(' ') || '—', n.note ?? '—', pages.find(p => p.stage === n.id)?.id ?? '查阅表', origin('进度', n.id, n.sources),
  ]));
write('04-逐场出击', '进度ID 场次 地图或战斗 已列固定 自选 本队合计 地图单列上限 客将 非操作友军 对照说明 依据ID', f.progress.flatMap(n => n.encounters.map((e,i) => [
  n.id, i+1, e.map ?? n.battle ?? n.title, memberList(e.fixed), e.freeSlots, e.freeSlots === null ? null : e.fixed.length + e.freeSlots,
  e.limit ?? '—', memberList(e.guests), memberList(e.allies || []), n.note ?? '—', n.sources.join(' '),
])));
write('05-外传窗口', '外传ID 外传 关联人物 凯伊篇 迪托利希篇 赛奥朵拉篇 蕾达篇 依据ID', f.paralogues.map(q => [
  q.id, q.name, names[q.person], ...routeKeys.map(k => q.windows[k]?.join('、') || '本线未列'),
  origin('外传',q.id,q.sources),
]));
write('06-迷宫对照', '地点ID 名称 第一部参考等级 救世篇参考等级 依据ID',
  f.dungeons.map(d => [d.id, d.name, d.part1, d.part3, origin('迷宫',d.id,d.sources)]));
write('07-委托索引', '委托ID 委托 首次列出位置 凯伊篇 迪托利希篇 赛奥朵拉篇 蕾达篇 救世篇 依据ID', f.quests.map(q => [
  q.id, q.name, q.appears.join(' '), ...[...routeKeys, 'shared'].map(k =>
    q.appears.filter(i => i.slice(3,-3) === k).map(i => Number(i.slice(-2))).join('、') || '未列'),
  origin('委托',q.id,q.sources),
]));
write('08-试作品取得', '武器ID 视角 武器 进度ID 任务名 地点 结算 奖励 装备许可 特效 补领 基础维修金 基础维修材料 强化后维修价 依据ID', f.weapons.map(w => [
  w.id, names[w.owner], w.kind, w.step, tasks.get(w.quest), w.accept, w.complete, w.rewards.join('、'), w.equip,
  w.effective ?? '—', w.catchup, w.repair.base, w.repair.material.join(' ×'), w.repair.upgraded, origin('武器',w.id,w.sources),
]));
write('09-试作品强化', '武器ID 等级 威力 命中 必杀 重量 回避 射程 耐久 效果 本段金 本段素材 累计金 累计素材 依据ID', f.weapons.flatMap(w => w.tiers.map((t,i) => {
  const sum = total(w.tiers, 0, i);
  return [w.id, i ? '强化 ' + i : '基础', t.power, t.hit, t.crit, t.weight, t.avoid, t.range, t.durability, t.effect ?? '—',
    t.gold, t.material?.join(' ×') ?? '—', sum.gold, sum.costs.join('、') || '—', pages.find(p => p.id === w.id).sources.join(' ')];
})));
write('10-招募条件与权限', '目标ID 姓名 目标阶段 兵种 条件ID 需要前置 操作 任务ID 前置攻略 经验成长 训练 转职 设施 装备许可 依据ID',
  f.recruitment.flatMap(g => g.conditions.map(c => {
    const a = g.permissions;
    return [g.id, names[g.id], g.entry, g.role, c.id, c.needs.join(' + ') || '本分支起点', c.label, c.quest ?? '—', c.page ?? '本页',
      human(a.experience), human(a.training), human(a.changeClass), a.facilities, human(a.equip), origin('招募',g.id,g.sources)];
  })));
write('11-特殊服装', '服装ID 名称 效果 触发 单线上限 四线上限 补领 持有 装备许可 依据ID', f.outfits.map(o => [
  o.id, o.name, o.effect, o.trigger, o.perRoute, o.limit, o.catchup, o.owned ?? '查本档', human(o.equipPermission), origin('服装',o.id,o.sources),
]));
write('12-逐级习得', '人物ID 姓名 科目 初始等级 习得等级 能力 依据ID',
  f.training.flatMap(t => t.lines.flatMap(l => l.learned.map(([rank, skill]) => [
    t.id, names[t.id], terms[l.skill], l.base, rank, skill, origin('习得',t.id,t.sources),
  ]))));
write('13-争议复核', '编号 事项 处理 采用范围 保留项 替代判断 待实机核验 受影响条目 依据ID', f.reviews.map(r => [
  r.id,r.name,r.status,r.adopt,r.limit,r.fallback,r.capture,r.affected.join(' '),origin('复核',r.id,r.sources),
]));
write('14-攻略目录', '文章ID 分组 标题 摘要 地址 原稿 进度ID 关联文章 依据ID',
  Object.keys(groupLabels).flatMap(group => pages.filter(p => p.group === group).sort((a,b) => a.order - b.order).map(p => [
    p.id, groupLabels[p.group], p.title, p.summary, location(p), p.file, p.stage ?? '—', p.related.join(' '), origin('原稿',p.id,p.sources),
  ])));
const line = a=>a?.length ? a.join('、') : '—';
const routeName = k=>k==='shared'?'救世篇':routes[k];
const placeName = id=>f.places.find(x=>x.id===id)?.name;
const refNames = p=>p.map(([k,n])=>terms[k]+' '+n).join('、')||'—';
const access={normal:'可培养',ground:'不能转为骑乘或飞行兵种',locked:'固定兵种',deity:'神祇，固定且不升级',anna:'设施受限，能考试'};
write('16-个人能力','人物ID 姓名 性别 培养范围 初始兵种 参考等级 个人特技 血印 圣焰战技 自动特技 可装备特技 擅长 苦手 生命 力量 魔力 速度 技巧 防守 魔防 幸运 魅力 依据ID',
  f.profiles.map(p=>[p.id,names[p.id],p.sex,access[p.access],p.job,p.level,p.ability,line(p.seal),line(p.blaze),line(p.auto),line(p.equip),
    line(p.good),line(p.weak),...p.growth?.map(v=>v+'%')??Array(9).fill('不适用'),origin('档案',p.id,p.sources)]));
write('17-练法与对照','练法ID 人物ID 姓名 类型 岗位 练法 路线 重点能力 对照ID 对照姓名 依据ID',
  f.builds.map(b=>[b.id,b.person,names[b.person],b.type,b.role,b.title,b.path.join(' → '),line(b.focus),b.compare,names[b.compare]??'—',origin('练法',b.id,b.sources)]));
write('18-兵种资格','兵种 英文 别名 层级 兵种类型 移动 推荐等级 名声 票证 限女性 必要组合 任选一项 附加条件 可用科目 特技 精通 精通点 依据ID',
  f.classes.map(c=>[c.name,c.en,c.alias??'—',c.stage,c.type,c.move,c.level??'—',c.renown??'—',c.ticket??'—',c.female?'是':'—',refNames(c.all),refNames(c.any),c.note??'—',line(c.use.map(k=>terms[k])),line(c.benefit),c.master,c.points,origin('兵种',c.name,c.sources)]));
write('19-战技魔法','名称 科目 类别 威力 命中 必杀 射程 次数或消耗 重量 依据ID',
  f.actions.map(x=>[x.name,terms[x.skill],x.kind,x.pow,x.hit,x.crit,x.range,x.uses,x.weight??'—',origin('招式',x.name,x.sources)]));
write('20-挑战秘传','人物ID 姓名 科目 名称 依据ID',f.training.flatMap(t=>t.secret.map(([key,move])=>[t.id,names[t.id],terms[key],move,origin('挑战',t.id,t.sources)])));
write('21-支援组合','人物A 姓名A 人物B 姓名B 最高等级 依据ID',f.profiles.flatMap(p=>p.bonds.filter(([id])=>p.id<id).map(([id,rank])=>[
  p.id,names[p.id],id,names[id],rank,origin('支援',p.id+'-'+id,p.sources)])));
write('22-礼物偏好','人物ID 姓名 非常喜欢 喜欢 依据ID',f.profiles.filter(p=>p.presents.length||p.other.length).map(p=>[p.id,names[p.id],line(p.presents),line(p.other),origin('礼物',p.id,p.sources)]));
write('23-武器图鉴','武器ID 名称 别名 科目 等级 威力 命中 必杀 射程 耐久 重量 回避 诅咒 价格 可查商店与数量 依据ID',
  f.armory.map(x=>[x.id,x.name,x.alias??'—',terms[x.skill],x.grade,x.power,x.hit,x.crit,x.range,x.durability,x.weight,x.avoid,x.curse??'—',x.price,line(x.shops.map(([shop,n])=>shop+' ×'+n)),origin('图鉴',x.id,x.sources)]));
write('24-坐骑','坐骑ID 名称 暂译 分类 偏好 能力修正 地点 依据ID',
  f.mounts.map(x=>[x.id,x.name,x.temp?'暂译':'—',x.kind,x.food,x.adjust,x.place,origin('坐骑',x.id,x.sources)]));
write('25-考试票证','票证 单价 第一部 救世篇 依据ID',f.tickets.map(v=>[v.name,v.price,v.first,v.last,origin('票证',v.name,v.sources)]));
write('26-委托时限与前置','委托ID 游戏原名 类别 进度ID 提示章 最后接取 章节截止 最后交付 延迟提示 接取人 接取地 目的地 前置说明 前置ID 行动 报酬 联系人 依据ID',
  f.quests.flatMap(q=>q.periods.map(d=>[q.id,q.name,q.kind,d.stage,d.notice,d.acceptBy,d.chapterEnd??'—',d.finish,d.limit??'—',q.giver||'—',d.place||q.place,d.target||'—',q.requires||'—',line(q.needs),q.objective,line(q.rewards),line(q.contacts.map(k=>names[k])),origin('期限',q.id,q.sources)])));
write('27-外传行动','外传ID 名称 视角 接取起 接取止 交付期限 检查日 地点 目标 战术 物品 金钱 名声 战后 依据ID',
  f.paralogues.flatMap(q=>q.periods.flatMap(t=>t.pickup.map(range=>[q.id,q.name,routes[t.route],...range,t.finish,t.check,q.place,q.goal,q.plan,q.prize,q.gold,q.renown,q.after,origin('外传战役',q.id,q.sources)]))));
write('28-地点与驿站','地点ID 地名 地区 类型 可用路线 直达站ID 直达站名 依据ID',
  f.places.map(t=>[t.id,t.name,t.region,t.type,line(t.routes.map(routeName)),line(t.next),line(t.next.map(placeName)),origin('地点',t.id,t.sources)]));
write('29-分期宝箱','地点ID 名称 阶段 参考等级 表列序号 内容 依据ID',
  f.dungeons.flatMap(t=>['part1','part3'].flatMap(key=>(t.chests[key]||[]).map((item,i)=>[
    t.id,t.name,key==='part1'?'第一部':'救世篇',t[key],i+1,item,origin('宝箱',t.id,t.sources)]))));
write('30-探索素材','材料ID 名称 记录地 路线 依据ID',
  f.materials.flatMap(m=>m.spots.map(o=>[m.id,m.name,o.name,o.path==='all'?'第一部四线':line(o.path.split(' ').map(routeName)),origin('素材',m.id,m.sources)])));
write('31-军团兵','军团ID 名称 分类 等级 力量 魔力 速度 技巧 防守 魔防 幸运 魅力 计策 地点 教学 依据ID',
  f.army.map(x=>[x.id,x.name,x.type,x.rank,...x.stats,x.action,line(x.locations.map(placeName)),x.tutorial?'指南':'—',origin('军团',x.id,x.sources)]));
write('32-复兴清单','复兴ID 地点ID 地点 类型 材料 救世值 金额 异名 依据ID',
  f.rebuild.map(x=>[x.id,x.town,placeName(x.town),x.type,line(x.cost.map(v=>v.join(' ×'))),x.points,x.gold,x.alias||'—',origin('复兴',x.id,x.sources)]));
write('33-加护与白沙','加护ID 名称 普通 困难 一阶 二阶 三阶 吉日 说明 依据ID',
  f.graces.map(g=>[g.id,g.name,g.normal,g.hard,...[0,1,2].map(i=>g.effects[i]??'不适用'),g.day||'固定',g.example,origin('神之加护',g.id,g.sources)]));
write('34-救世祝福','祝福ID 名称 类别 阶段 效果 本档碎片 累计碎片 通关人数 依据ID',
  f.boons.flatMap(b=>b.steps.map((s,i)=>[b.id,b.name,b.kind,i+1,s.benefit,s.cost,b.steps.slice(0,i+1).reduce((a,t)=>a+t.cost,0),s.clears,origin('祝福',b.id,b.sources)])));
write('35-逐场战例','进度ID 共用战场ID 视角 场次 地点 胜利条件 败北条件 先带 有条件 缺口 追加岗位 本场行动 缺员替换 普通首轮 困难经典 结束后 差异 依据ID',
  f.sorties.flatMap(r=>{
    const b=f.battles.find(b=>b.id===r.battle);
    return r.maps.map((m,i)=>[r.id,r.battle,r.line||'—',i+1,m.where||b.tag,b.goals[i].win,b.goals[i].loss,
      line(m.crew.map(id=>names[id])),line(m.conditional.map(id=>names[id])),line(m.fills),line(m.extraRoles),m.action||b.position,r.swap||'固定阵容',b.fight,b.backup,b.after,b.exception||'—',origin('战例',r.id,r.sources)]);
  }));
write('36-救世篇分线补缺','进度ID 未通关 一条线 多线 依据ID',f.sorties.filter(r=>r.plans.length).map(r=>[r.id,...r.plans,origin('救世篇',r.id,r.sources)]));
write('37-继承与回退','操作ID 操作 时点 类别 采用说明 确认前 依据ID',f.transfer.flatMap(r=>r.fields.map(([a,b])=>[r.id,r.name,r.when,a,b,r.care,origin('继承',r.id,r.sources)])));
write('38-主殿与委托','地点ID 名称 复兴ID 神之加护ID 兵种委托ID 兵种 同伴 入队委托ID 依据ID',
  f.temples.map(t=>[t.id,placeName(t.id),t.restore,t.grace,t.request??'—',t.job??'—',names[t.person]??'—',t.final??'—',origin('神殿',t.id,t.sources)]));
write('39-安娜商店','商品 效果 原价 九折 八折 七折 依据ID',f.secretShop.items.map(([name,effect])=>[
  name,effect,...[0,10,20,30].map(off=>shoppingList(f.secretShop.price,1,off).total),origin('秘密商店',f.secretShop.id,f.secretShop.sources)]));
write('40-终盘补位','人物ID 姓名 首战替换 决战替换 出战建议 依据ID',f.lateSeats.map(t=>[t.id,names[t.id],...t.seats,t.advice,origin('替补',t.id,t.sources)]));
write('41-逐人配装','练法ID 成型兵种 优先动作 首选武器 备用武器 替代行动 支援对象 可选加护 行动判断 依据ID',f.loadouts.map(t=>[
  t.id,t.job,t.move,...[0,1].map(i=>f.armory.find(w=>w.id===t.gear[i])?.name??'—'),line(t.alternatives),names[t.mate]??'—',f.graces.find(g=>g.id===t.grace).name,t.advice,origin('配装',t.id,t.sources)]));
const kinds = {official:'官方',reference:'资料与流程',play:'战报'};
const cited = f.sources.filter(s => refs.has(s.id));
assert.equal(cited.length, refs.size);
write('15-引用目录', '来源ID 类型 名称 地址 核对日期 引用对象数 引用对象', cited.map(s => [
  s.id,kinds[s.authority],s.label,s.url,s.checked,refs.get(s.id).size,[...refs.get(s.id)].sort().join(' '),
]));
console.log('引用目录只统计攻略及事实记录实际引用的条目。');
