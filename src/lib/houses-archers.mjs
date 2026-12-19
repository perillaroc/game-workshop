import { finalChapters, validChapter } from './houses.mjs';
import { deployment, enlistment } from './houses-enlist.mjs';

// A future chapter may be known without knowing the Black Eagles branch.
export function nextMission(state) {
  const { n, route } = state;
  if (!validChapter(state) || (route && n === finalChapters[route])) return null;
  if (n === 12 && !route) return null;
  return { ...state, n:n+1, house:n >= 12 ? '' : state.house };
}

export function archers(profiles, state) {
  const { n,route } = state;
  const next = nextMission(state);
  const pair = profiles.map(p => {
    const current = deployment(p,state);
    const later = next && deployment(p,next);
    const held = current.code === 'out';
    const invitation = enlistment(p,state);
    const ashe = p.id === 'ashe';
    const equipment = route === 'am' && n === 12 ? ashe
      ? '课题前把能用的轻弓和伤药留在本人身上，另备可交给同伴的武器。'
      : '把第一把轻弓和药还给亚修，有余弓再留给自己。'
      : route === 'am' && n === 13 ? ashe
      ? '用随身弓远射掩护，必要时与吉尔伯特交换补给。'
      : '本章不能入场交接，检查已到场成员的随身物品。'
      : held ? '本章不占用主力武器，交由实际能上场的成员使用。'
      : ashe ? '留一把本人能用的轻弓，开箱或绕侧翼时备药。' : '铁弓＋用于常规射击，必杀弓＋留给强敌。';
    return { id:p.id, current, later, equipment,
      enabled:!held && current.code !== 'unknown',
      gate:current.code === 'check' && invitation.code === 'invite' ? '须先在散步时正式邀请。' : current.note,
    };
  });
  const [a,s] = pair;
  let title = '同一张图，谁更适合这个弓手位？';
  let note = '先选进度，再比较本章和下一战。可先阅读下方的培养代价。';
  if ([a,s].some(p=>p.current.code === 'unknown')) return { pair, title, note };
  if (route === 'am' && n === 12) {
    title = '课题前给亚修留好弓和药';
    note = '本章可按战斗预报选人。第 13 章亚修随吉尔伯特到场，萨米亚不能替换他。';
  } else if (a.current.code === 'fixed') {
    title = '亚修固定到场，萨米亚不能替换';
    note = '第 3 回合在左上接应吉尔伯特。若亚修已永久退场，该位置也不能换成其他弓手。';
  } else if (!a.enabled && !s.enabled) {
    title = '本章两人都不能部署';
    note = '按本章实际到场名单安排远射，别把关键物资留在场外。';
  } else if (!a.enabled || !s.enabled) {
    title = (!a.enabled ? '亚修' : '萨米亚') + '本章不能部署';
    note = '另一人仍须已经入队且存活。缺人时让能上场的队员接手远射。';
  } else {
    title = '两人都在队时，先看能否击破';
    note = '只有萨米亚能可靠打掉威胁时先选她。两人都够用时，可让亚修开锁、积累职业经验。';
  }
  return { pair,title,note };
}

export function forecast(hp, damage, strikes, hit) {
  if (![hp,damage,strikes,hit].every(v=>v !== '' && v != null)) return '填入同一敌人的战斗预报。';
  if (![hp,damage,strikes,hit].every(v=>/^\d{1,3}$/.test(String(v))) || +hp < 1 || +hit > 100 || ![1,2,3,4].includes(+strikes)) {
    return '请检查数值。体力须大于 0，命中填 0～100 的整数。';
  }
  const total = +damage * +strikes;
  if (+hit === 0) return '显示命中为 0%，无法击破。';
  const result = total < +hp ? '仍差 ' + (+hp-total) + ' 点' : '至少需命中 ' + Math.ceil(+hp / +damage) + ' 次';
  return '全中 ' + total + ' 点，' + result + '。单击命中 ' + hit + '%。';
}
