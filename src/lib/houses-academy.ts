import { calendarStatus, chapterName, eventLabels, progress, schools, wars } from './houses.mjs';
import { bindBranch, updateLinks } from './houses-reader';
import { showBattles } from './houses-battles';
import { battleLink } from './houses-walkthrough';

export function setupAcademy(panel: HTMLElement) {
  const form = panel.querySelector('form')!;
  const refresh = bindBranch(form);
  const story = panel.querySelector<HTMLDetailsElement>('[data-branch-story]')!;
  const titles:Record<number,string> = {
    0:'先看伤害预报，再选学级', 1:'确定模拟战的五人分工', 2:'带齐本班，先练中级证需要的科目',
    3:'补齐第十席，给主力配骑士团', 4:'先看胜利条件，再决定是否绕行',
    5:'先办课题前的邀请，再查支援', 6:'先给级长找一名替补', 7:'先招搭档，再排外传',
    8:'先看外传期限，备好开锁手段', 9:'先定白鹭杯代表，再核对支援',
    10:'留一个自由日，带钥匙取知识宝珠', 11:'先邀请，再安排最后的出击日', 12:'核对支援，分好武器和补给',
  };
  return (list: HTMLElement) => {
    const query = new URLSearchParams(location.search);
    const branch = location.hash === '#black-eagles';
    const selected = progress(query, branch ? location.hash : '');
    const n = selected.n !== null && selected.n <= 12 ? selected.n : 0;
    const state = { ...selected, n, route:n === selected.n ? selected.route : '' };
    const { house, route, paid } = state;
    const be = house === 'be';
    const silver = n === 12 && route === 'ss';
    const set = (name:string, value:string) => { form.querySelector<HTMLSelectElement>('[name=' + name + ']')!.value = value; };
    set('house', house);
    set('chapter', String(n));
    set('route', route);
    form.querySelector<HTMLInputElement>('[name=dlc]')!.checked = paid;
    refresh();
    const label = schools[house as keyof typeof schools] || '共通';
    const side = be && route ? ' · ' + wars[route as keyof typeof wars] : '';
    panel.querySelector('[data-class-label]')!.textContent = label + side;
    panel.querySelector('[data-chapter-name]')!.textContent = chapterName(n);
    const title = panel.querySelector<HTMLElement>('[data-plan-title]')!;
    title.hidden = be && n === 11;
    title.textContent = silver ? '先邀请希尔妲，再给本班备装'
      : be && n === 10 ? '先确认支援，再安排本月出击'
      : n === 12 && route === 'cf' ? '安排治疗，准备下一战的十一人' : titles[n];
    panel.querySelector<HTMLElement>('[data-save]')!.hidden = !be || n !== 11;
    panel.querySelector<HTMLElement>('[data-undecided]')!.hidden = n !== 12 || !be || !!route;
    panel.querySelector<HTMLElement>('[data-eleven]')!.hidden = n !== 11;
    panel.querySelector<HTMLElement>('[data-branch-link]')!.hidden = !be || n > 11;
    panel.querySelector<HTMLElement>('[data-opening]')!.hidden = !!house || (n > 2 && n < 11);
    const battle=panel.querySelector<HTMLAnchorElement>('[data-walkthrough]')!;
    battle.hidden=house!=='gd' || n!==1;
    battle.href=battleLink(paid);
    panel.querySelector('[data-pick-label]')!.textContent = n >= 11 ? '选学级查看本班的限时事项与分线准备。' : '选学级查看第一场模拟战的 5 人名单。';
    for (const a of panel.querySelectorAll<HTMLAnchorElement>('[data-pick]')) {
      a.search = '?house=' + a.dataset.pick + '&chapter=' + (n || 1) + (paid ? '&dlc=1' : '');
    }
    for (const team of panel.querySelectorAll<HTMLElement>('[data-opening-team]')) {
      team.hidden = team.dataset.openingTeam !== house || n > 2;
    }
    story.open = branch;
    const tasks = panel.querySelector<HTMLElement>('[data-priorities]')!;
    let count = 0;
    for (const card of tasks.querySelectorAll<HTMLElement>('[data-task]')) {
      const date = calendarStatus(JSON.parse(card.dataset.date!), state);
      card.hidden = !date || ['upcoming','expired'].includes(date.status);
      if (!date || card.hidden) continue;
      count++;
      const id = card.dataset.task;
      const label = id === 'visit' ? '对话前' : id === 'cup' ? '第二周结束前' : id === 'lance' ? '课题前'
        : id === 'alois' || id === 'invite-hilda' ? '仅本章' : eventLabels[date.status as keyof typeof eventLabels];
      card.querySelector('[data-time-label]')!.textContent = label;
      card.style.order = date.status === 'prepare' && id !== 'edelgard-c' ? '2' : '1';
    }
    tasks.hidden = !count;
    const visible = [...tasks.querySelectorAll<HTMLElement>('[data-task]:not([hidden])')];
    tasks.append(...visible.sort((a,b) => Number(a.style.order) - Number(b.style.order)));
    panel.querySelector<HTMLElement>('[data-chapter-twelve]')!.hidden = n !== 12 || !route;
    for (const el of panel.querySelectorAll<HTMLElement>('[data-prep]')) el.hidden = el.dataset.prep !== route;
    for (const link of panel.querySelectorAll<HTMLAnchorElement>('[data-next-war]')) link.search = '?chapter=13' + (paid ? '&dlc=1' : '');
    for (const el of panel.querySelectorAll<HTMLElement>('[data-period]')) {
      const [a,b] = el.dataset.period!.split('-').map(Number);
      el.hidden = n < a || n > b;
    }
    for (const el of panel.querySelectorAll<HTMLElement>('[data-class]')) {
      el.hidden = el.dataset.class !== house || (be && n === 12);
    }
    panel.querySelector('[data-day-slot]')!.append(list);
    showBattles(list, state);
    updateLinks(panel, state);
  };
}
