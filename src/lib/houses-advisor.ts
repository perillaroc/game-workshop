import { deployment, enlistment, trial } from './houses-enlist.mjs';
import { validChapter } from './houses.mjs';
import { bindProgress } from './houses-picker';
import { guide, setChapterLink, type RecruitProfile } from './houses-reader';

type Control = HTMLInputElement | HTMLSelectElement;
const valueKeys = ['avatar','bond','amount','rank','inherited','side'] as const;

export function setupAdvisor(root:HTMLElement) {
  const profiles:RecruitProfile[] = JSON.parse(root.dataset.profiles!);
  const single = root.dataset.unit;
  const choose = root.querySelector<HTMLSelectElement>('[data-unit-choice]');
  const box = root.querySelector<HTMLElement>('[data-plan-result-wrap]')!;
  const field = (name:string) => root.querySelector<Control>('[data-value="' + name + '"]')!;
  const visible = (el:HTMLElement,show:boolean) => { el.hidden = !show; };
  const show = (name:string,on:boolean) => visible(field(name).parentElement!,on);
  const text = (key:string,value:string) => { root.querySelector('[data-' + key + ']')!.textContent = value; };
  const q = new URLSearchParams(location.search);
  let person = single ? profiles[0] : profiles.find(p => p.id === q.get('unit'))
    ?? profiles.find(p => p.name === q.get('person'));
  const inherited = field('inherited') as HTMLInputElement;
  const results = root.querySelector<HTMLElement>('.decision')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-reset-trial]')!;
  const target = root.querySelector<HTMLAnchorElement>('[data-trial-target]')!;
  const support = root.querySelector<HTMLAnchorElement>('[data-support-link]')!;
  function values() {
    const saved = new URLSearchParams();
    if (!person) return saved;
    saved.set('unit',person.id);
    for (const key of valueKeys) {
      const control = field(key);
      if (control.parentElement!.hidden) continue;
      if (key === 'inherited') {
        if (inherited.checked) saved.set(key,'1');
      } else if (control.value && control.value !== '无' && (key !== 'amount' || /^\d{1,2}$/.test(control.value))) saved.set(key,control.value);
    }
    return saved;
  }
  const state = bindProgress(root,single || 'trial',values);
  if (validChapter(state)) setChapterLink(support,state);
  function fill(params = new URLSearchParams()) {
    for (const key of valueKeys) {
      const c = field(key);
      if (key === 'inherited') inherited.checked = params.get(key) === '1';
      else {
        c.value = params.get(key) ?? '';
        if (c instanceof HTMLSelectElement && c.selectedIndex < 0) c.selectedIndex = 0;
      }
    }
  }
  function save() {
    const url = new URL(location.href);
    for (const key of ['unit',...valueKeys]) url.searchParams.delete(key);
    for (const [key,value] of values()) url.searchParams.set(key,value);
    if (!single) url.hash = 'trial';
    history.replaceState(history.state,'',url);
  }
  function render() {
    visible(box,!!person && (!single || state.n !== null));
    if (single) visible(root.querySelector('[data-plan-jump]')!,state.n === null);
    visible(root.querySelector('[data-choose-tip]')!,!person);
    if (choose) {
      for (const option of choose.querySelectorAll<HTMLOptionElement>('[data-needs-pass]')) {
        option.hidden = !state.paid && option.value !== person?.id;
      }
      choose.value = person?.id ?? '';
    }
    if (!person) return;
    const p = person;
    const entry = enlistment(p,state);
    const grade = field('bond').value;
    const sex = field('avatar').value;
    const level = p.limits.find(l=>l.grade===grade);
    const askSex = entry.code === 'invite' && p.female;
    const ask = entry.code === 'invite' && (!p.female || sex === 'male');
    const numeric = ask && !!level?.need;
    const result = trial(p,state,{ grade, sex, amount:field('amount').value, rank:field('rank').value,
      inherited:inherited.checked, side:field('side').value });
    const mission = deployment(p,state,entry);
    const interactive = entry.code === 'invite' || entry.code === 'side';
    visible(root.querySelector('[data-numbers]')!,interactive);
    show('avatar',askSex);
    show('bond',ask);
    show('amount',numeric);
    show('rank',numeric && !!p.subject);
    show('side',entry.code === 'side');
    const unlock = ask && (grade === 'A' || (['B','B+'].includes(grade) && (p.inheritedB || (p.id === 'leonie' && (state.n ?? 0)<10))));
    show('inherited',unlock);
    visible(reset,interactive);
    visible(support,ask);
    text('amount-label',p.subject ? '基础' + p.attribute : '主角等级');
    text('rank-label',p.subject + '等级');
    const gate = numeric ? '所需' + p.attribute + ' ' + level!.need + (p.subject ? ' · ' + p.subject + ' ' + level!.rank : '') : '入队条件';
    text('threshold',p.name + '　/　' + gate);
    text('verdict',result.title);
    text('instruction',result.note);
    results.dataset.outcome = result.code;
    text('field-title','本章主线 · ' + mission.title);
    text('field-note',mission.note === result.note ? '' : mission.note);
    const tip = root.querySelector<HTMLElement>('[data-trial-tip]')!;
    tip.textContent = (p.subject ? '填主角基础属性，扣除职业和装备加成。' : '') + '隐藏的 C+、B+ 可在用餐或合唱时查看。';
    tip.hidden = !numeric;
    target.href = single ? guide + 'reference/recruitment/#trial' : p.url;
    target.removeAttribute('data-original-link');
    if (validChapter(state)) setChapterLink(target,state);
    const params = new URLSearchParams(target.search);
    for (const [key,value] of values()) params.set(key,value);
    target.search = params.toString();
    if (!single) target.textContent = '查看' + p.name + '培养 →';
  }
  function switchUnit(id:string) {
    person = profiles.find(p=>p.id===id);
    fill();
    render();
    save();
  }
  if (choose) {
    choose.onchange = () => switchUnit(choose.value);
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-try]')) {
      button.onclick = () => {
        switchUnit(button.dataset.try!);
        const trialBox = root.closest('details')!;
        trialBox.open = true;
        trialBox.scrollIntoView({ block:'start' });
        choose.focus({ preventScroll:true });
      };
    }
  }
  root.querySelector<HTMLElement>('[data-numbers]')!.oninput = () => { render(); save(); };
  reset.onclick = () => { fill(); render(); save(); };
  if (person && (!q.has('unit') || q.get('unit') === person.id)) fill(q);
  render();
  root.hidden = false;
}
