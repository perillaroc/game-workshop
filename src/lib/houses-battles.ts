import { calendarStatus, eventLabels } from './houses.mjs';
import { setChapterLink, type Progress } from './houses-reader';

export function showBattles(list: HTMLElement, state: Progress) {
  let total = 0, due = 0, blocked = false;
  const groups = [...list.querySelectorAll<HTMLDetailsElement>('[data-battle-group]')];
  for (const group of groups) {
    let size = 0, urgent = 0, opening = 0, check = false;
    for (const card of group.querySelectorAll<HTMLElement>('[data-battle-id]')) {
      const date = calendarStatus(JSON.parse(card.dataset.date!), state);
      card.hidden = !date || ['expired','upcoming','catalogue'].includes(date.status);
      if (!date || card.hidden) continue;
      size++;
      if (date.status === 'deadline') urgent++;
      if (date.status === 'starting') opening++;
      if (date.status === 'check' || date.status === 'recommended') check = true;
      if (date.status === 'blocked') blocked = true;
      card.dataset.status = date.status;
      const label = eventLabels[date.status as keyof typeof eventLabels];
      const target = card.dataset.battleId === 'hilda' && state.route === 'ss' ? ' · 建议在第 ' + date.last + ' 章内完成' : ' · 至第 ' + date.last + ' 章';
      card.querySelector('[data-time-label]')!.textContent = label + (date.status === 'active' || date.status === 'starting' ? target : '') + '　';
      const silver = card.querySelector<HTMLElement>('[data-silver]');
      if (silver) silver.hidden = state.route !== 'ss';
      card.style.order = String(['deadline','recommended','check','starting','active','blocked'].indexOf(date.status));
    }
    const shown = [...group.querySelectorAll<HTMLElement>('[data-battle-id]:not([hidden])')];
    group.append(...shown.sort((a,b) => Number(a.style.order) - Number(b.style.order)));
    total += size;
    due += urgent;
    group.hidden = !size;
    group.open = size > 0 && (group.dataset.battleGroup === '优先' || group.dataset.battleGroup === '跨期' || check);
    group.querySelector('[data-group-count]')!.textContent = size + ' 场'
      + (urgent ? ' · ' + urgent + ' 场截止' : '') + (opening ? ' · ' + opening + ' 场开始' : '');
  }
  list.hidden = !total;
  if (!total) return;
  list.querySelector('[data-battle-total]')!.textContent = blocked ? '本章无自由出击日' :
    total + ' 场' + (due ? ' · ' + due + ' 场本章截止' : '');
  const note = list.querySelector<HTMLElement>('[data-free-day]')!;
  note.textContent = blocked
    ? '本章没有自由出击日。跨期外传可先查条件，下章再排。'
    : '满足条件才可出击。' + (due ? '本章截止的外传，最迟要在最后一个可出击的自由日完成。' : '提前留出自由日，月底课题不算自由出击。');
  // A lone deadline can otherwise be hidden among several longer windows.
  if (due === 1 && !blocked) {
    const target = list.querySelector<HTMLAnchorElement>('[data-battle-id][data-status=deadline]:not([hidden]) a')!;
    note.replaceChildren('本章截止 · ', target.cloneNode(true), '。满足条件时，最迟在本章最后一个可出击的自由日完成。');
  }
  for (const a of list.querySelectorAll<HTMLAnchorElement>('a')) setChapterLink(a, state);
  const toggle = list.querySelector<HTMLButtonElement>('[data-expand]')!;
  const visible = groups.filter(g => !g.hidden);
  const caption = () => { toggle.textContent = visible.every(g => g.open) ? '收起全部外传' : '展开全部外传'; };
  toggle.hidden = visible.length < 2;
  for (const group of groups) group.ontoggle = caption;
  caption();
  toggle.onclick = () => {
    const open = visible.some(g => !g.open);
    for (const g of visible) g.open = open;
    caption();
  };
}
