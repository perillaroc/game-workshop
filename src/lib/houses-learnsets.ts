import { deployment, skillRanks } from './houses-enlist.mjs';
import { bindProgress, planState } from './houses-picker';
import { pairURL, pickParams, roleKeys, roster, toolURL } from './houses-tools';
import { fromChapter, keepChapter, updateLinks, type RecruitProfile } from './houses-reader';

type Profile = Pick<RecruitProfile,'id'|'fixed'|'paid'|'side'|'windows'>;
const lower = (s:string) => s.trim().toLowerCase();
const order = (level:string) => {
  const i = skillRanks.indexOf(level);
  return i < 0 ? skillRanks.length : i; // 才能开花没有可比较的等级。
};

export function setupLearnsets(root:HTMLElement) {
  const q = new URLSearchParams(location.search);
  const state = fromChapter(root);
  const form = root.querySelector<HTMLFormElement>(':scope > form')!;
  const search = form.querySelector<HTMLInputElement>('[name=skill]')!;
  const category = form.querySelector<HTMLSelectElement>('[name=category]')!;
  const paid = form.querySelector<HTMLInputElement>('[name=dlc]')!;
  const available = form.querySelector<HTMLInputElement>('[name=available]')!;
  const list = root.querySelector<HTMLElement>('.learners')!;
  const title = root.querySelector<HTMLElement>('[data-match-title]')!;
  const note = root.querySelector<HTMLElement>('[data-match-note]')!;
  const hits = root.querySelector<HTMLOutputElement>('[data-hits]')!;
  const profiles:Profile[] = JSON.parse(root.dataset.rosters!);
  const terms = new Map<string,HTMLAnchorElement>();
  const people = [...list.querySelectorAll<HTMLElement>('[data-learn]')].map(card => {
    const p = profiles.find(p=>p.id===card.dataset.learn)!;
    const groups = [...card.querySelectorAll<HTMLElement>('[data-category]')].map(group => {
      const skills = [...group.querySelectorAll<HTMLAnchorElement>('[data-skill]')].map(a => {
        const name = a.dataset.move!;
        const english = a.dataset.skill!;
        terms.set(lower(name),a);
        if (english) terms.set(lower(english),a);
        const caution = [...group.querySelectorAll<HTMLElement>('[data-caution]')].find(el => el.dataset.caution === name);
        return { a, name, caution, rank:order(a.dataset.level!), text:lower(a.textContent + ' ' + english) };
      });
      return { group, skills };
    });
    return { card, p, groups, rank:0, field:card.querySelector<HTMLElement>('[data-field]')! };
  });

  search.value = q.get('skill') ?? '';
  category.value = q.get('category') ?? '';
  if (category.selectedIndex < 0) category.selectedIndex = 0;
  available.parentElement!.hidden = available.disabled = !state;
  available.checked = !!state && q.get('available') === '1';
  const learner = () => search.value === q.get('skill') ? q.get('learner') : null;
  const filters = () => {
    const params = pickParams(q,roleKeys);
    if (search.value) params.set('skill',search.value);
    if (category.value) params.set('category',category.value);
    if (available.checked) params.set('available','1');
    const id = learner();
    if (id) params.set('learner',id);
    return params;
  };
  bindProgress(root,'skill-match',filters);
  root.querySelector<HTMLElement>('.lookup-context')!.hidden = false;
  paid.checked = state ? state.paid : q.get('dlc') !== '0';
  if (state) keepChapter(form,state);
  form.addEventListener('formdata',e => {
    e.formData.set('dlc',paid.checked ? '1' : '0');
    const id = learner();
    if (id) e.formData.set('learner',id);
  });

  function syncLinks(initial = false) {
    if (q.has('job')) {
      const back = root.querySelector<HTMLAnchorElement>('[data-role-return]')!;
      back.hidden = false;
      back.href = toolURL(roster+'#roles',{ ...(state ?? planState()), paid:paid.checked },pickParams(q,roleKeys));
    }
    // Keep the chapter and expansion setting when switching skill or opening
    // a learner. The same check drives the two archers and the character page.
    if (state) {
      if (!initial) updateLinks(root,{ ...state, paid:paid.checked });
    }
    else for (const a of root.querySelectorAll<HTMLAnchorElement>('a[data-related]')) {
      const u = new URL(a.dataset.originalLink ??= a.href);
      u.searchParams.set('dlc',paid.checked ? '1' : '0');
      a.href = u.href;
    }
    const clear = form.querySelector<HTMLAnchorElement>('a')!;
    const url = new URL(clear.href);
    url.searchParams.set('dlc',paid.checked ? '1' : '0');
    clear.href = url.href;
  }

  function filter() {
    const query = lower(search.value);
    const exact = terms.get(query);
    const move = exact?.dataset.move;
    const starting = learner();
    let shown = 0, excluded = 0, unavailable = 0, hidden = 0;
    const ordered = [...people];
    for (const item of people) {
      const { card,p,groups,field } = item;
      const byName = !exact && card.dataset.name!.includes(query);
      let matches = false;
      for (const {group,skills} of groups) {
        let found = false;
        for (const {a,name,rank,text,caution} of skills) {
          a.hidden = exact ? name !== move : !byName && !text.includes(query);
          if (caution) caution.hidden = a.hidden;
          if (!a.hidden) {
            found = true;
            if (exact) item.rank = rank;
          }
        }
        group.hidden = (!!category.value && category.value !== group.dataset.category) || !(found || byName);
        if (!group.hidden) matches = true;
      }
      card.hidden = true;
      if (!matches) continue;
      if (p.paid && !paid.checked) { excluded++; continue; }
      if (state) {
        const status = deployment(p,{ ...state,paid:paid.checked });
        if (status.code === 'out') {
          unavailable++;
          if (available.checked) { hidden++; continue; }
        }
        field.hidden = false;
        field.dataset.field = status.code;
        field.textContent = status.title;
        field.title = status.note;
      }
      card.hidden = false;
      card.querySelector<HTMLElement>('[data-origin]')!.hidden = !exact || p.id !== starting;
      shown++;
    }
    list.classList.toggle('comparison',!!exact);
    if (exact) ordered.sort((a,b) => a.rank-b.rank);
    const first = (starting && profiles.some(p=>p.id===starting) ? starting : '') ||
      ordered.find(item=>!item.card.hidden)?.p.id;
    for (const {card,p} of ordered) {
      const compare = card.querySelector<HTMLAnchorElement>('[data-compare-learner]')!;
      compare.hidden = !exact || p.id === first || !first;
      if (compare.hidden) continue;
      const params = filters();
      params.set('left',first!);
      params.set('right',p.id);
      params.set('skill',move!);
      compare.href = pairURL({ ...(state ?? planState()),paid:paid.checked },params);
      compare.textContent = '和' + people.find(item=>item.p.id===first)!.card.dataset.name + '对比 →';
    }
    // Keep DOM and keyboard traversal in the same order as the visual list.
    if (ordered.some(({card},i)=>list.children[i]!==card)) list.append(...ordered.map(item=>item.card));
    title.hidden = !exact;
    title.textContent = exact ? move + (exact.dataset.skill ? ' · ' + exact.dataset.skill : '') : '';
    const counts = [shown ? (exact ? '习得者 ' : '符合条件 ') + shown + ' 人' : '未找到符合条件的人物'];
    if (unavailable) counts.push(hidden ? '已隐藏不能上场的 ' + hidden + ' 人' : '本章不能上场 ' + unavailable + ' 人');
    if (excluded) counts.push('未含扩展票 ' + excluded + ' 人');
    hits.textContent = counts.join(' · ');
    if (!shown) {
      note.textContent = hidden ? '取消隐藏可查全部习得者与等级。' : '试试放宽筛选条件或缩短名称。';
    } else if (exact) {
      const magic = exact.closest<HTMLElement>('[data-category]')?.dataset.category !== '个人战技';
      const candidates = ordered.filter(({card,p,field})=>!card.hidden && p.id !== starting && field.dataset.field !== 'out');
      const names = candidates.slice(0,3).map(item=>item.card.dataset.name).join('、');
      let advice = shown === 1 ? '当前范围内仅此一人习得。' : '按习得等级排序，才能开花另列。';
      if (state && !candidates.length && !hidden && unavailable === shown) advice = '本章无法部署这些习得者。';
      else if (starting && candidates.length) {
        advice = '同招式还可考虑' + names + (candidates.length > 3 ? '等 ' + candidates.length + ' 人。' : '。');
      } else if (starting && state && unavailable) advice = '本章没有其他可上场的习得者。';
      note.textContent = advice + (candidates.length ? '请确认已入队、存活且学会招式。' : '') +
        (magic ? '施法要选可用魔法的职业。' : '');
    } else note.textContent = '点招式比较习得者，点人名查看培养。';
  }
  form.oninput = event => {
    if (event.target === paid) syncLinks();
    filter();
    const url = new URL(location.href);
    for (const key of ['skill','category','learner','available']) url.searchParams.delete(key);
    for (const [key,value] of filters()) url.searchParams.set(key,value);
    url.searchParams.set('dlc',paid.checked ? '1' : '0');
    history.replaceState(history.state,'',url);
  };
  syncLinks(true); // fromChapter has already applied the initial chapter.
  filter();
  if (terms.has(lower(search.value)) && list.querySelector('[data-learn]:not([hidden])')) {
    const panel = form.querySelector<HTMLDetailsElement>('.lookup-search')!;
    panel.open = false;
    panel.querySelector('summary')!.textContent = '改查招式或人物';
  }
}
