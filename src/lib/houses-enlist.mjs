import { chapterName, schools, validChapter, wars } from './houses.mjs';

export const skillRanks = ['E','E+','D','D+','C','C+','B','B+','A','A+','S','S+'];
const lords = ['edelgard','dimitri','claude'];
const message = (code,title,note) => ({ code, title, note });
const join = (title,note) => message('invite',title,note);
const closed = (title,note) => message('closed',title,note);
const waiting = note => message('choose','先选章节',note);
const condition = (title,note) => message('conditional',title,note);

export function progressLabel({n,house,route}) {
  if (n === null) return '尚未选择章节';
  const name = n < 12 || n === 12 && !route ? schools[house] : wars[route];
  return (name || '共通') + ' · ' + chapterName(n);
}

// Before the Black Eagles split, only report the shared school period. Do not
// reveal the two rosters, or use future membership as a proxy for eligibility.
function windowAt(person, state) {
  if (state.route) return person.windows[state.route];
  if (state.house === 'be' && state.n < 12) return person.windows.cf;
  const choices = Object.values(person.windows);
  return choices.every(w => JSON.stringify(w) === JSON.stringify(choices[0])) ? choices[0] : null;
}

export function enlistment(person, state) {
  const { n, house, route, paid } = state;
  const { id } = person;
  if (person.paid && !paid) return closed('需要扩展票','勾选「含扩展票」后再核对解锁进度。');
  if (n === null) return waiting('选好学级和章节，即可核对入队时机与出击限制。');
  if (!validChapter(state)) return waiting('请选本线实际存在的章节。');
  if (id === 'byleth') return message('home','主角','序章起入队。');
  if (n === 0) return closed('还没到招募时间','第 1 章选择学级，普通跨班邀请从第 2 章开始。');
  const row = windowAt(person,state);
  if (!row && house === 'be' && n === 12 && !route) return waiting('第 12 章请选定黑鹫走向，核对本线的入队与去留。');
  if (!row) return waiting('请选择学级或路线，确认本班与跨班条件。');
  if (row.kind === 'none') {
    if (house === 'be' && n < 12 && person.windows.ss.kind !== 'none') {
      return closed('本章不能邀请','先推进到第 12 章，再按选定的走向核对。');
    }
    return closed('本线无法加入','请按本线名册选择其他人选。');
  }
  if (row.leave && n > row.leave) return closed('已离开队伍','本线已无法继续出击，请把该位置交给在队成员。');
  if (row.kind === 'home') {
    if (row.conditional && n >= 13) {
      const note = '学院篇须完成「弱者之战」且杜笃存活。';
      if (n < 16) return message('away','第 13～15 章缺席',note + '满足条件才会在第 16 章归队。');
      if (n === 16) return message('reinforcement','本章有条件归队',note + '第 2 回合归队，一回合过关则战后归队。');
      return condition('核对是否已归队',note + '第 16 章未归队就无法补招。');
    }
    return message('home','本班成员','选择学级后入队，无需另外邀请。');
  }
  if (row.auto && n >= row.auto) {
    if (row.conditional) return condition('有条件自动加入','第 12 章按剧情加入，经典模式须确保芙莲未永久退场。');
    if (row.reinforcement && n === row.auto) return message('reinforcement','战中自动加入','作为援军到场，无需散步邀请。');
    return message('auto',n === row.auto ? '本章自动加入' : '已到剧情加入阶段',
      '第 ' + row.auto + ' 章' + (row.reinforcement ? '战中' : '') + '加入，无需检查数值。');
  }
  if (row.kind === 'story') return closed('暂未到加入时间', '第 ' + row.auto + ' 章再核对剧情加入条件。');
  if (row.recall && n >= 13) {
    const rule = '须在学院篇招入且存活，之后在第 ' + row.recall + ' 章击败并说服。';
    if (n <= row.recall) return message('away',n === row.recall ? '本章战后可归队' : '暂时缺席',rule);
    return condition('核对战后是否归队',rule + '漏掉任一条件就无法补招。');
  }
  if (row.persuade && n >= 13) {
    if (n <= row.persuade) return condition(n === row.persuade ? '本章可战后说服' : '还有一次说服机会',
      '若学院篇漏招，可在第 ' + row.persuade + ' 章由我方任一人击败后选择说服。');
    return condition('确认是否已加入','学院篇已招入，或第 ' + row.persuade + ' 章已说服，才可继续使用。');
  }
  if (n < row.first) return closed('尚未开放邀请','最早第 ' + row.first + ' 章散步时邀请。');
  if (n > row.last) return message('expired','已过邀请期限','最迟第 ' + row.last + ' 章散步时邀请。已招入的成员请按实际在队情况判断。');
  if (id === 'anna') {
    if ((route === 'cf' && [12,18].includes(n)) || (n === 13 && route !== 'cf') || (route === 'am' && n === 22)) {
      return message('rest','本章没有普通散步日','只能在有散步机会时邀请，已招入的成员仍按本章出击规则处理。');
    }
    return message('free','散步时直接邀请','在最后一次可散步的日子前找安娜，无需支援。');
  }
  if (person.side) return message('side','核对支线进度','通关「煤暗之章」第 ' + person.side + ' 章后，在阿比斯与本人交谈。');
  const when = row.last === n ? '本章' : '第 ' + row.last + ' 章';
  const action = house === 'be' && n < 12 && row.first !== row.last ? '建议在第 11 章分线前办妥邀请。' :
    row.auto ? '目前可主动邀请。' : '最迟在' + when + '最后一次散步时邀请。';
  return join('本章可尝试邀请',action);
}

// Availability means a slot in the story mission, not whether the character
// has already joined, survived classic mode, or met a stat threshold.
export function deployment(person, state, entry = enlistment(person,state)) {
  const { id, fixed } = person;
  const { n, route } = state;
  const no = note => message('out','不能上场',note);
  if (entry.code === 'choose') return message('unknown','待确认','可按章节查看出击条件。');
  if (n === 0 && lords.includes(id)) return message('fixed','序章同行','仅本战同行，之后按学级决定。');
  if (n === 13 && route && route !== 'cf') {
    if (!fixed[route]) return no('本章固定到场，不能用其他成员替换。');
    return message('fixed','固定到场',fixed[route] + '。以存活情况为准。');
  }
  if (entry.code === 'closed' || entry.code === 'away') return no(entry.note);
  if (n === 6 && lords.includes(id)) return no('级长缺席本章课题。');
  if (n === 7 && ['catherine','shamir','cyril'].includes(id)) return no('这场学级对抗战不能部署该成员。');
  if (n === 11 && ['edelgard','hubert'].includes(id)) return no('本章课题缺席，先准备其他前排和输出。');
  if (entry.code === 'reinforcement') return message('reinforcement','战中到场',entry.note);
  if (entry.code === 'home' || entry.code === 'auto') return message('ready','可出击','以成员存活和本战名额为准。');
  return message('check','需已在队',entry.code === 'conditional' ? '开战前已加入且存活才可部署。' :
    '须在本场战斗前正式入队且存活。');
}

function numeric(value,min) {
  if (value === '' || value === undefined || value === null) return null;
  const n = Number(value);
  return /^\d{1,2}$/.test(String(value)) && n >= min && n <= 99 ? n : NaN;
}

// Decisions are deliberately stateless. An empty field is not a zero, and
// a successful roll for a transfer is never assumed.
export function trial(person, state, input = {}) {
  const entry = enlistment(person,state);
  if (entry.code === 'side') {
    const n = Number(input.side);
    if (!Number.isInteger(n) || n < 0 || n > 7 || input.side === '') return entry;
    return n >= person.side ? message('met','可直接邀请','本章散步时去阿比斯找本人。')
      : message('short','支线还差 ' + (person.side - n) + ' 章',entry.note);
  }
  if (entry.code !== 'invite') return entry;
  if (person.female && input.sex === 'female') return message('met','可直接邀请','女主角无需检查魅力和理学。' + entry.note);
  if (person.female && input.sex !== 'male') return message('missing','先选主角','女主角可直接邀请，男主角需检查魅力与理学。');
  const grade = input.grade ?? '无';
  const level = person.limits.find(l => l.grade === grade);
  if (!level) return message('invalid','支援档位无效','请查看手册 §11.2 的原始折算表。');
  const storyLocked = ['B','B+'].includes(grade) && (person.inheritedB || (person.id === 'leonie' && state.n < 10));
  if ((grade === 'A' || storyLocked) && !input.inherited) {
    const note = grade === 'A' ? '学院篇按继承支援 A 处理。' : person.inheritedB
      ? '一周目学院篇最高按隐藏 C+ 规划。' : '一周目须在第 9 章结束后才能看 B 对话。';
    return message('locked','请确认支援能否解锁',note + '若已继承，请勾选确认。');
  }
  if (!level.need) return message('met','可直接邀请','已解锁支援 A，免数值要求。' + entry.note);
  const isLevel = !person.subject;
  const current = numeric(input.amount, isLevel ? 1 : 0);
  const index = skillRanks.indexOf(input.rank);
  if (Number.isNaN(current) || (!isLevel && input.rank && index < 0)) {
    return message('invalid','请检查输入',isLevel ? '主角等级填 1～99 的整数。' : '基础属性填 0～99 的整数，并选择有效科目等级。');
  }
  const shortages = [], missing = [];
  if (current === null) missing.push(isLevel ? '主角等级' : '基础' + person.attribute);
  else if (current < level.need) shortages.push(isLevel ? '还差 ' + (level.need-current) + ' 级' : person.attribute + '还差 ' + (level.need-current));
  if (!isLevel && index < 0) missing.push(person.subject);
  else if (!isLevel && index < skillRanks.indexOf(level.rank)) shortages.push(person.subject + '需升到 ' + level.rank);
  const chance = !isLevel && ['B','B+'].includes(grade) ? '平日有机会主动转班，不能保证。' : '';
  const hint = (missing.length ? '请补填' + missing.join('和') + '。' : '') + chance + entry.note;
  if (shortages.length) return message('short', shortages.join('，'), hint);
  if (missing.length) return message('missing','待核对数值',hint);
  return message('met','可直接邀请',entry.note);
}
