import teams from '../data/octopath/teams.json' with { type: 'json' };
import routes from '../data/octopath/routes.json' with { type: 'json' };
import variants from '../data/octopath/variants.json' with { type: 'json' };
import abilities from '../data/octopath/abilities.json' with { type: 'json' };

export const capabilities: Record<string, { weapons: string[]; support: string[] }> = abilities;

interface Section { number: string; parent?: string; href: string; type: string; markdown: string }
interface Member { identity: string; name: string; href: string }
interface Formation {
  number: string; id: string; stage: string; href: string; label: string; columns: (Member | null)[][];
  variants: number[]; adjustments: string;
}
interface Handbook {
  sections: Record<string, Section>;
  formations: Formation[];
  companions: (Member & { training: { supportUltimate: string }; skills: { name: string; mastery: { canCreate: boolean } }[] })[];
  jobs: (Member & { number: string })[];
  variants: { members: string[]; targets: { formation: string }[]; condition: string; href: string }[];
}

interface Kit {
  skills: string;
  support: string;
  gear: string;
  active: string[];
  passive: string[];
}
interface Choice extends Partial<Kit> {
  actor: string;
  role: string;
  jp: string;
  change: string;
  slots: string;
  swap: string;
}
interface Team {
  number: string;
  entry: string;
  resources: string[];
  record?: string;
  action: { label: string; text: string }[];
  reserve: string;
  compare?: string;
  members: Choice[];
}
interface Variant { number: string; members: string[]; note: string }
interface Step { name: string; why: string }
export interface Route {
  actor: string;
  start: string[];
  learn: Step[];
  stop: string;
  support: string;
  equipment: Step[];
  active: Step[];
  passive: Step[];
  give: Step[];
  noMastery?: string;
  storySkills?: string;
  emptyKit?: string;
  windows: { number: string; text: string; label?: string }[];
  transfer?: string;
}
interface Notes { teams: Team[]; routes: Route[]; variants: Variant[] }
const notes: Notes = { teams, routes, variants };

function check(condition: unknown, context: string): asserts condition {
  if (!condition) throw new Error('攻略配装数据 · ' + context);
}

function unique<T>(items: T[], key: (item: T) => string, label: string) {
  const map = new Map<string, T>();
  for (const item of items) {
    const id = key(item);
    check(id && !map.has(id), label + ' 标识缺失或重复 ' + id);
    map.set(id, item);
  }
  return map;
}

function required(values: string[], context: string) {
  check(values.every(value => value?.trim()), context + ' 缺少说明');
}

// The two original tables share the same first column. Link by identity, never
// array index: the order of either table can change independently of the board.
function originalKit(section: Section, members: Member[]) {
  const byName = new Map(members.map(m => [m.name, m.identity]));
  const result = new Map<string, Kit>();
  const rows = section.markdown.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('**', '')
    .split('\n').filter(line => /^\|\s*[①②③④]/.test(line));
  check(rows.length === members.length * 2, section.number + ' 双表行数与站位不符');
  for (const [index, row] of rows.entries()) {
    const [name, one, two] = row.split('|').slice(1, -1).map(cell => cell.trim());
    const actor = byName.get(name.slice(1).trim());
    const context = section.number + ' ' + name;
    check(actor && one && two, context + ' 双表成员或内容缺失');
    if (index < members.length) {
      check(!result.has(actor), context + ' 战技重复');
      result.set(actor, { skills: one, support: two, gear: '', active: [], passive: [] });
    } else {
      const kit = result.get(actor);
      check(kit && !kit.gear, context + ' 装备缺失或重复');
      kit.gear = two;
      if (one === '留空') continue;
      for (const group of one.split('。')) {
        const [, type, text] = /^(战技|支援)\s+(.+)$/.exec(group) ?? [];
        check(text, context + ' 未识别的额外精粹 ' + group);
        for (const item of text.split('、')) {
          const name = item.replace(/之?精粹(?=（|$)/, '');
          check(name !== item, context + ' 未识别的精粹 ' + item);
          kit[type === '战技' ? 'active' : 'passive'].push(name);
        }
      }
    }
  }
  return result;
}

export function masteryName(item: string) {
  return item.replace(/（(?:赶路|单段触顶后|第二枚|有余量|可选|长战|物理战)）$/, '');
}

function learnedSkills(data: Handbook, actor: string) {
  const companion = data.companions.find(c => c.identity === actor);
  if (companion) return companion.skills.map(s => s.name);
  const job = data.jobs.find(j => j.identity === actor)!;
  const list = data.sections[job.number + '.4'].markdown.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('**', '');
  return [...list.matchAll(/^- ([^，：\n]+)[，：]/gm)].map(match => match[1]);
}

// Read holder and craftability separately. Some names are shared by characters
// who can make a mastery and others who can only use the original skill.
const normalized = (name: string) => name.normalize('NFKC').replace(/[‘’“”]/g, '"').trim();
function skillIndex(section: Section, actors: Member[]) {
  const index = new Map<string, Map<string, boolean>>();
  for (const line of section.markdown.split('\n')) {
    if (!line.startsWith('| ') || !line.includes('](')) continue;
    const [, title, people, rule] = line.split('|').map(cell => cell.trim());
    const name = normalized(title);
    const owners = actors.filter(a => people.includes('](' + a.href + '-'));
    const eligible = rule.split('。')[0].split('，')[0];
    const makers = eligible === '列出的持有人均可制' ? owners.map(a => a.name)
      : eligible.endsWith('不可制') ? [] : eligible.slice(0, -2).split('、');
    check(!index.has(name), section.number + ' 技能名重复 ' + name);
    check(owners.length === people.split('、').length && eligible.endsWith('可制') &&
      makers.every(m => owners.some(a => a.name === m)), section.number + ' 制作资格未识别 ' + name);
    index.set(name, new Map(owners.map(a => [a.identity, makers.includes(a.name)])));
  }
  return index;
}

function verifySlots(data: Handbook, actor: string, kit: Pick<Kit, 'active' | 'passive'>, context: string) {
  const own = learnedSkills(data, actor);
  const { weapons, support } = capabilities[actor];
  for (const kind of ['active', 'passive'] as const) {
    const slots = kit[kind].map(masteryName);
    const type = kind === 'active' ? '主动' : '支援';
    check(slots.length <= (kind === 'active' ? 3 : 2) && new Set(slots).size === slots.length, context + ' ' + type + '槽超限或重复');
    for (const name of slots) {
      const section = data.sections[name];
      check(section?.href.includes('/appendix/masteries/') &&
        (section.markdown.startsWith('**' + type) || (kind === 'passive' && name === '突然必杀充能')),
        context + ' ' + type + '精粹类别或出处有误 ' + name);
      check(!own.includes(name), context + ' 重复自有战技 ' + name);
      check(!support.includes(name), context + ' 重复自有支援 ' + name);
      const weapon = section.markdown.match(/^\*\*主动 · [^*·]+ · ([^*]+)\*\*/)?.[1];
      check(!weapon || weapons.includes(weapon), context + ' 无法使用' + weapon + '技 ' + name);
    }
  }
}

export const kitId = (number: string, actor: string) => 'kit-' + number.replaceAll('.', '-') + '-' + actor;
export const variantId = (number: string, members: string[]) => 'reserve-' + number.replaceAll('.', '-') + '-' + members.join('-');

export function buildBook(data: Handbook, extra: Notes = notes) {
  const actors = new Map([...data.companions, ...data.jobs].map(a => [a.identity, a]));
  const activeIndex = skillIndex(data.sections['6.3.1'], [...actors.values()]);
  const supportIndex = skillIndex(data.sections['6.3.2'], [...actors.values()]);
  const items = Object.values(data.sections).filter(s => s.href.includes('/appendix/equipment/') && s.parent?.startsWith('6.2.'));
  const weaponTypes = new Map(['剑', '枪', '短剑', '斧', '弓', '杖', '书', '扇'].map((v, i) => ['6.2.' + (i + 3), v]));
  for (const [id, actor] of actors) {
    const spec = capabilities[id];
    check(spec && [1, 2].includes(spec.weapons.length) && spec.support.length === 4 && new Set(spec.support).size === 4,
      actor.name + ' 需要可用武器与四项自有支援');
    const section = 'training' in actor ? actor.training.supportUltimate : actor.number + '.5';
    const text = data.sections[section].markdown.replaceAll('＋', '+').replace(/\s/g, '');
    for (const name of spec.support) {
      check(text.includes(name) && supportIndex.get(normalized(name))?.has(id), actor.name + ' 未找到自有支援 ' + name);
    }
    for (const name of learnedSkills(data, id)) {
      const indexed = activeIndex.get(normalized(name))?.get(id);
      check(indexed !== undefined, actor.name + ' 未找到自有战技 ' + name);
      if ('skills' in actor) check(actor.skills.find(s => s.name === name)!.mastery.canCreate === indexed,
        actor.name + ' 反查表与战技制作资格不符 ' + name);
    }
  }
  const formations = new Map(data.formations.map(f => [f.number, f]));
  const tables = unique(Object.values(data.sections).filter(s => s.type === 'loadout'), s => s.parent!, '原稿双表');
  const plans = unique(extra.teams, t => t.number, '配队');
  const profiles = unique(extra.routes, r => r.actor, '培养路线');
  const changes = unique(extra.variants, v => variantId(v.number, v.members), '变阵');
  for (const number of [...plans.keys(), ...tables.keys()]) check(formations.has(number), '阵容不存在 ' + number);
  const seen = new Set<string>();
  const entries = data.formations.map(f => {
    const table = tables.get(f.number);
    const plan = plans.get(f.number);
    const roster = f.columns.flat().filter((m): m is Member => !!m);
    const original = table ? originalKit(table, roster) : new Map<string, Kit>();
    const choices = unique(plan?.members ?? [], m => m.actor, f.number);
    const firstCopies = new Set<string>();
    const rareGear = new Set<string>();
    if (plan) {
      required([plan.entry, plan.reserve, ...plan.resources], f.number);
      check(plan.action.length && plan.resources.length, f.number + ' 缺少实战或资源说明');
      for (const step of plan.action) required([step.label, step.text], f.number);
      if (plan.record !== undefined) {
        required([plan.record], f.number);
        check(/^\*\*资料与实战\*\*.*\]\(https?:\/\//m.test(f.adjustments), f.number + ' 玩家记录缺少出处');
      }
      check(!plan.compare || (formations.has(plan.compare) && plan.compare !== f.number), f.number + ' 换队目标无效');
      check(choices.size === roster.length, f.number + ' 开战人数与配置数不符');
    }
    const members = f.columns.flatMap((pair, column) => pair.flatMap((member, rank) => {
      if (!member) return [];
      const key = member.identity;
      const context = f.number + ' ' + member.name;
      const choice = choices.get(key);
      const base = original.get(key);
      if (base) verifySlots(data, key, base, context + ' 原稿');
      if (!plan) return [];
      check(choice, context + ' 缺少开战配置');
      const { skills, support, gear, active, passive } = { ...base, ...choice };
      check(skills && support && gear && active && passive, context + ' 缺少技能、装备或精粹');
      required([choice.role, choice.jp, choice.change, choice.slots, choice.swap, skills, support, gear], context);
      verifySlots(data, key, { active, passive }, context);
      for (const item of items) {
        if (!gear.includes(item.number)) continue;
        const weapon = weaponTypes.get(item.parent!);
        check(!weapon || capabilities[key].weapons.includes(weapon), context + ' 无法装备 ' + item.number);
        if (/^(历战|禁忌|圣剑|被诅咒|霸者的)/.test(item.number)) {
          check(!rareGear.has(item.number), context + ' 稀有装备重复分配 ' + item.number);
          rareGear.add(item.number);
        }
      }
      for (const slot of [...active, ...passive]) {
        if (/（第二枚|（有余量/.test(slot)) continue;
        const name = masteryName(slot);
        check(!firstCopies.has(name), context + ' 同队精粹需标出第二枚或有余量 ' + name);
        firstCopies.add(name);
      }
      const id = kitId(f.number, key);
      return [{ ...member, ...choice, skills, support, gear, active, passive, id,
        href: f.href.split('#')[0] + '#' + id, profile: member.href, column: column + 1,
        rank: rank === 0 ? '前排' : '后排', partner: pair[1 - rank] }];
    }));
    for (const member of members) {
      for (const slot of [...member.active, ...member.passive]) {
        check(firstCopies.has(masteryName(slot)), f.number + ' 缺少首枚优先人选 ' + slot);
      }
    }
    const alternatives = f.variants.map(index => {
      const variant = data.variants[index];
      const id = variantId(f.number, variant.members);
      const note = changes.get(id)?.note;
      if (changes.has(id)) required([note!], id);
      seen.add(id);
      return { ...variant, note, id, people: variant.members.map(key => actors.get(key)!) };
    });
    return { formation: f, plan, members, table, original, alternatives, compare: plan?.compare ? formations.get(plan.compare) : undefined };
  });
  for (const id of changes.keys()) check(seen.has(id), '未登记的战前变阵 ' + id);
  for (const [id, route] of profiles) {
    check(actors.has(id), '角色不存在 ' + id);
    const companion = data.companions.find(c => c.identity === id);
    const order = [...route.start, ...route.learn.map(s => s.name)];
    check(route.start.length === 2 && route.learn.length === 5 && new Set(order).size === 7, id + ' 需要两项起步战技与五项新增战技');
    const ownSkills = learnedSkills(data, id);
    check(ownSkills.length === 7 && order.every(s => ownSkills.includes(s)), id + ' 学习路线与自有战技不符');
    check(route.start.every((name, i) => name === ownSkills[i]), id + ' 起步战技与技能表前两项不符');
    if (!companion) required([route.transfer!], id + ' 转职');
    if (route.emptyKit) {
      check(route.storySkills && !route.active.length && !route.passive.length, id + ' 临时同行不应套用成型配置');
    } else {
      check(route.active.length === 3 && route.passive.length === 2, id + ' 未列齐成型五格');
    }
    required([route.stop, route.support, ...order], id);
    for (const step of [...route.learn, ...route.equipment, ...route.active, ...route.passive, ...route.give]) required([step.name, step.why], id);
    for (const step of route.give) {
      const own = companion?.skills.find(s => s.name === step.name);
      check(!own || own.mastery.canCreate, id + ' 无法制作 ' + step.name);
      const source = data.sections[step.name]?.markdown.match(/\*\*自带可制\*\*([^\n*]+)/)?.[1];
      check(ownSkills.includes(step.name) || capabilities[id].support.includes(step.name), id + ' 不能制作其他人的技能 ' + step.name);
      if (source) check(source.includes(actors.get(id)!.href), id + ' 不在可制来源中 ' + step.name);
      const index = ownSkills.includes(step.name) ? activeIndex : supportIndex;
      check(index.get(normalized(step.name))?.get(id), id + ' 缺少可制作依据 ' + step.name);
    }
    const cannotTeach = companion && !companion.skills.some(s => s.mastery.canCreate) &&
      !capabilities[id].support.some(name => supportIndex.get(normalized(name))?.get(id));
    check(cannotTeach ? !route.give.length && !!route.noMastery?.trim() : route.give.length && !route.noMastery,
      id + ' 制作说明与自有技能资格不符');
    check(route.equipment.length && route.windows.length, id + ' 缺少装备或出场说明');
    for (const w of route.windows) {
      check(formations.has(w.number), id + ' 未知阵容 ' + w.number);
      required([w.text], id);
    }
    verifySlots(data, id, { active: route.active.map(s => s.name), passive: route.passive.map(s => s.name) }, id);
  }
  return { teams: new Map(entries.map(entry => [entry.formation.number, entry])), profiles };
}
export type TeamBuild = ReturnType<typeof buildBook>['teams'] extends Map<string, infer T> ? T : never;
export type Seat = TeamBuild['members'][number];
