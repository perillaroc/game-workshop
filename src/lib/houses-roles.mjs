import { deployment } from './houses-enlist.mjs';
import { validChapter } from './houses.mjs';

// The handbook describes alternatives, not a tier list. The reason, cost
// and fallback are editorial. Personal rank requirements come from §12.
export const roles = {
  bow: ['弓手','要远处削血，还是贴身连射？','远射先看射程和命中，贴身要留退路。猎箭齐发需精通并留在狙击手。','archers','10.3'],
  fly: ['飞行','谁能及时跨过山水？','核对当前飞行职业、指挥等级和可用的飞行骑士团，别忘了弓箭威胁。','fliers','10.2'],
  guard: ['前排','谁能守住这个窄口？','分开查看物理和魔法威胁，逐个核对追击、计策与克制。先手击破不等于能接敌。','enemy-phase','10.5'],
  heal: ['治疗','分兵后谁能远程补血？','远程圣疗要有可施法的职业、足够的距离和次数。确认这回合还可行动。','magic-team','10.4'],
  magic: ['魔法输出','怎样从安全位置攻击高防目标？','核对理学、可施法的职业、射程和剩余次数。看敌方反击与预报，不能按成长率判断能否击破。','magic-team','10.4'],
  move: ['位移辅助','要送过去，还是救回来？','传送要先相邻，救援要留接应格。先查施法职业、距离与次数，再数落点附近的敌人。','magic-team','10.4'],
};

const advice = {
  bow:[
    ['ashe','远射','狙击','开锁兼远射，远距离出手先看命中。'],
    ['ignatz','远射','破坏射击','先降防再让队友击破。要稳定打两箭需投入狙击手精通。'],
    ['shamir','远射','','自带狙击手射程，省弓 A 考试。回去补弓箭手精通会占用出击机会。'],
    ['claude','远射','合围之箭','用定身保护后排。飞行射击要另核对职业、骑士团和撤离位置。'],
    ['bernadetta','远射','合围之箭','拦住穿过前排的敌人。准备弓骑士还要练枪和马术。'],
    ['felix','远射','','已有弓系投入可练到弓 A 转狙击手，否则先评估格斗路线的机会成本。'],
    ['anna','远射','破坏射击','补降防和远射，指挥是弱项，先挑能携带的地面团。'],
    ['leonie','贴身连射','近距离连射','个人战技可带上马。需靠近到一格，出手后用再移动撤离。'],
    ['cyril','贴身连射','近距离连射','早期即可练成个人连射，转飞行仍能用。近身前看敌方反击。'],
  ],
  fly:[
    ['claude','越障攻击','合围之箭','用专属飞行职业控场，优先保留能用范围计策的飞行团。'],
    ['hilda','越障攻击','','斧 B、飞行 C 朝飞龙骑士准备。缺团先用地面斧职业。'],
    ['edelgard','越障攻击','','用斧与飞行越过障碍，守近侧时可留地面重装，把团给队友。'],
    ['petra','越障攻击','','斧与飞行换跨墙接应，已有剑术可暂留地面收尾。'],
    ['ingrid','越障攻击','','先练枪和飞行转飞马，远侧接敌前确认专用团与撤离格。'],
    ['ferdinand','越障攻击','连击','已有圣骑士可留地面。转飞龙另练斧 B、飞行 C，失去圣骑士的枪术专家。'],
    ['sylvain','越障攻击','连击','枪系连击跟人。没有额外飞行指导和团时，地面圣骑士仍有再移动。'],
    ['seteth','越障攻击','连击','加入时已有飞行职业，先补枪术再决定是否继续练斧和飞行。'],
    ['cyril','越障攻击','近距离连射','飞行职业能带贴身连射。缺团时用地面弓过渡。'],
    ['byleth','越障攻击','','贝雷丝可在 10 级后按枪 C、飞行 D 备考飞马。先算教员研修的活动点。'],
    ['constance','飞行施法','救援','暗飞马骑士能越障接人，物攻团未必增加魔法伤害。要更多施法次数可留地面。'],
  ],
  guard:[
    ['dedue','物理守点','','待命增防，再看重装和盾牌。魔法与破甲威胁交给其他人。'],
    ['gilbert','物理守点','','用重装保护同伴，先排除魔法和追击威胁，避免同时引来两队。'],
    ['edelgard','物理守点','','守近侧可走重装斧系。移动较慢，留意魔防和破甲。'],
    ['catherine','物理守点','','刀剑将领（剑圣）起步。无团或团战力归零时有减伤，带团后须重新看预报。'],
    ['balthus','物理守点','汲取强打','先看半血增益和敌方追击。格斗回复可能让半血增益失效。'],
    ['ingrid','回避接敌','','飞行练警戒姿态，需要待命。本回合主动进攻就不能同时获得待命收益。'],
    ['petra','回避接敌','','飞行与速度适合回避，待命前查看地形实际加成和敌方计策。'],
    ['dimitri','先手反击','','练指挥并同时装备两项阵系能力。团战力须在触发区间内，另查反击射程。'],
    ['jeritza','先手清路','','骑乘用枪先清威胁再撤回。杀意的命中奖励只在主动攻击时生效。'],
    ['alois','先手清路','','勇士用斧和手斧补缺，若改练拳要额外投入格斗，先看能否承受反击。'],
    ['raphael','先手清路','','主练格斗，综合格斗家精通后主动三连。保留行动时可改用力量支援。'],
    ['caspar','先手清路','','格斗近身降低相邻敌人回避，先让弓手削血。避免把后续法师也引过来。'],
  ],
  magic:[
    ['lysithea','对骑兵','暗黑冲击T','对骑兵有特效，先练理学会推迟信仰的传送。'],
    ['hubert','限制移动','报丧Θ','命中后限制行动范围，先看命中和队友撤离方向。'],
    ['dorothea','中远距离','托隆','可在三格出手，跳舞与攻击占同一回合的行动。'],
    ['hanneman','中远距离','托隆','先用三格射程，陨石还要理学 A+。敌人可能有长射程反击。'],
    ['annette','补伤害','风刃','术师补伤害，若队友差一点能追击，考虑把行动留给支援。'],
    ['lorenz','补伤害','光箭','用理学攻击低魔防目标。近身可另练枪 C+ 冰枪，先看反击。'],
    ['constance','中远距离','雷暴','远距离支援要留次数。飞行机动与地面职业的次数加成需取舍。'],
    ['hapi','限制移动','报丧Θ','命中后减移动，注意敌人免疫。同回合不能再用治疗或传送。'],
  ],
  move:[
    ['lysithea','传送','传送','较早可送队友越墙，信仰优先会延后理学攻击魔法。'],
    ['linhardt','传送','传送','兼顾治疗。传送前把本回合的治疗交给另一人。'],
    ['manuela','传送','传送','能换取位置，也能留行动给沉默。先决定哪一边风险更大。'],
    ['hapi','传送','传送','传送、治疗与控场共用行动，须提前分工。'],
    ['flayn','救援','救援','把突进队友接回身边，先留出落点。'],
    ['bernadetta','救援','救援','专走弓或枪的职业不能直接施法，须有信仰投入和可用职业。'],
    ['constance','救援','救援','可借暗飞马骑士跨地形接人，留意目标与落点的距离。'],
    ['anna','救援','救援','弓手路线转施法要额外练信仰，先看现职能否使用白魔法。'],
    ['yuri','换位','','欺诈师精通后在本职业交换 1～5 格内友军。自己会到危险格，须先算生存。'],
  ],
};

// Include every verified Physic learner, explicitly distinguishing secondary builds.
const healing = {
  linhardt:'信仰优先，后续还可传送。传送回合请另一人补血。',
  mercedes:'适合主治疗。先用远程单体回复，保留全体治疗次数。',
  marianne:'可走主教提升白魔法次数和回复，若兼职舞者则须在跳舞与治疗间取舍。',
  dorothea:'适合副治疗。先确认这次行动是否已经留给舞者或远程攻击。',
  hapi:'远程补血与传送都能学，但一回合只能用其中一项。',
};

export function roleRoster(panels) {
  return panels.recruitment.profiles.map(({id,name,url,paid,side,windows,fixed}) => {
    const {learned} = panels[id];
    const skills = learned.groups.flatMap(g=>g.skills);
    const entries = [];
    function add(role,facet,move,reason) {
      const skill = skills.find(s=>s.name===move);
      if (move && !skill) throw Error(name+' 的个人习得缺少 '+move+'，请复核岗位依据');
      entries.push({ role, facet, move, reason, rank:skill ? skill.subject+' '+skill.level : '' });
    }
    for (const [role,group] of Object.entries(advice)) {
      for (const [person,facet,move,reason] of group) if (id===person) add(role,facet,move,reason);
    }
    if (skills.some(s=>s.name==='远程圣疗')) {
      add('heal',healing[id]?'常用治疗':'转职补位','远程圣疗',healing[id] || '可作补位人选。主修物理时须另投信仰和可施法的职业，不能直接接手治疗。');
    }
    const builds = panels[id].builds;
    return { id,name,url,paid,side,windows,fixed,entries,pick:builds.pick,buildCount:builds.routes.length };
  });
}

export function shortlist(roster,state,role,facet='') {
  const groups = { ready:[], check:[], fixed:[], reinforcement:[], unknown:[], out:[], excluded:[] };
  for (const p of roster) {
    const entry = p.entries.find(e=>e.role===role && (!facet || e.facet===facet));
    if (!entry) continue;
    const field = validChapter(state) ? deployment(p,state) : null;
    const key = p.paid && !state.paid ? 'excluded' : field?.code ?? 'unknown';
    groups[key].push({ person:p, entry, field });
  }
  return groups;
}
