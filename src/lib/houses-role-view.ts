import { roles, shortlist } from './houses-roles.mjs';
import { withRoster, type Job, type Member } from './houses-catalog';
import { guide } from './houses-reader';
import { bindProgress } from './houses-picker';
import { disclosure, link, lookup, node, pairURL, pickParams, roleKeys, toolURL } from './houses-tools';

type Candidate = { person:Member; entry:Job; field:{title:string; note:string} | null };
const groups = [
  ['ready','本章可出击'],['check','先确认已在队'],['fixed','按关卡固定到场'],
  ['reinforcement','战中到场，不占首发'],['unknown','培养候选 · 选章节后核对出击'],['out','本章不能上场'],
] as const;

export function setupRoles(root:HTMLElement) {
  const job = root.querySelector<HTMLSelectElement>('[data-job]')!;
  const facet = root.querySelector<HTMLSelectElement>('[data-facet]')!;
  const intro = root.querySelector<HTMLElement>('[data-role-intro]')!;
  const picked = root.querySelector<HTMLElement>('[data-shortlist]')!;
  const list = root.querySelector<HTMLElement>('[data-role-results]')!;
  const params = pickParams(new URLSearchParams(location.search),roleKeys);
  const state = bindProgress(root,'roles',()=>params);
  const initial = params.get('job');
  if (initial && Object.hasOwn(roles,initial)) job.value = initial;
  const controls = new Map<string,HTMLButtonElement>();
  const destinations = new Map<HTMLAnchorElement,()=>string>();
  let choices = [...new Set(['pickA','pickB'].map(k=>params.get(k)).filter((s):s is string=>!!s))];

  withRoster(list,people=>{
    function filterOptions() {
      const facets = new Set(people.flatMap(p=>p.entries.filter(e=>e.role===job.value).map(e=>e.facet)));
      facet.replaceChildren(new Option('全部需求',''));
      for (const f of facets) facet.add(new Option(f,f));
      const old = params.get('focus');
      if (old && facets.has(old)) facet.value = old;
    }

    function sync(change:boolean) {
      choices = choices.filter(id=>controls.has(id));
      params.set('job',job.value);
      if (facet.value) params.set('focus',facet.value); else params.delete('focus');
      for (const [i,k] of ['pickA','pickB'].entries()) {
        if (choices[i]) params.set(k,choices[i]); else params.delete(k);
      }
      if (change) {
        const url = new URL(location.href);
        for (const k of roleKeys) url.searchParams.delete(k);
        for (const [k,v] of params) url.searchParams.set(k,v);
        url.hash = 'roles';
        history.replaceState(history.state,'',url);
      }
      const names = choices.map(id=>people.find(p=>p.id===id)!.name);
      picked.replaceChildren(node('span',names.length ? names.join(' / ') : '选两人对比培养与出击'));
      if (names.length===2) {
        const pair = new URLSearchParams(params);
        pair.set('left',choices[0]);
        pair.set('right',choices[1]);
        picked.append(link('对比这两人 →',pairURL(state,pair)));
      }
      if (names.length) {
        const clear = node('button','清空已选');
        clear.onclick = ()=>{choices=[]; sync(true); job.focus();};
        picked.append(clear);
      }
      for (const [id,b] of controls) {
        const selected = choices.includes(id);
        b.textContent = selected ? '取消选择' : '加入对比';
        b.disabled = !selected && choices.length===2;
        b.setAttribute('aria-pressed',String(selected));
      }
      for (const [a,url] of destinations) a.href = url();
    }

    function personCard({person:p,entry:e,field}:Candidate) {
      const box = node('article');
      box.dataset.roleMember = p.id;
      const title = node('div','','tool-heading');
      const name = link(p.name,p.url);
      destinations.set(name,()=>toolURL(p.url,state,params));
      const h = node('h3');
      h.append(name);
      title.append(h,node('small',e.facet));
      box.append(title);
      if (field) box.append(node('p',field.title+' · '+field.note,'role-field'));
      if (e.move) {
        const move = link(e.rank+' · '+e.move+' ↗',lookup);
        destinations.set(move,()=>{
          const data = new URLSearchParams(params);
          data.set('skill',e.move);
          data.set('learner',p.id);
          return toolURL(lookup+'#skill-match',state,data);
        });
        box.append(move);
      }
      box.append(node('p',e.reason));
      box.append(node('p',p.buildCount+' 条培养路线 · '+p.pick));
      const actions = node('nav','','tool-actions');
      const button = node('button');
      button.setAttribute('aria-label','对比人选 · '+p.name);
      button.onclick = ()=>{
        choices = choices.includes(p.id) ? choices.filter(id=>id!==p.id) : [...choices,p.id];
        sync(true);
      };
      controls.set(p.id,button);
      const study = link('培养依据',p.url);
      destinations.set(study,()=>toolURL(p.url,state,params));
      actions.append(study,button);
      box.append(actions);
      return box;
    }

    function render(change=false) {
      const [,question,cost,anchor,section] = roles[job.value as keyof typeof roles];
      intro.replaceChildren(node('h3',question),node('p',cost),
        link('手册 §'+section+' · 选人依据',guide+'summary/topics/#'+anchor));
      controls.clear();
      destinations.clear();
      list.replaceChildren();
      const results = shortlist(people,state,job.value,facet.value) as Record<string,Candidate[]>;
      if (!results.ready.length && !results.check.length && !results.unknown.length) {
        const info = node('div','','note');
        info.append(node('p',results.fixed.length ? '本章按固定名单到场，不能用其他人补位。' : '当前条件下没有可选的首发。换章或放宽需求再试。'));
        const adjust = node('button',facet.value ? '查看全部需求' : '更改章节');
        adjust.onclick = ()=>{
          if (facet.value) {facet.value=''; render(true); facet.focus();}
          else {
            const picker=root.querySelector<HTMLElement>('[data-pick-progress]')!;
            if (picker.hidden) root.querySelector<HTMLButtonElement>('[data-edit-progress]')!.click();
            root.querySelector<HTMLElement>('[data-pick-chapter]')!.focus();
          }
        };
        info.append(adjust);
        list.append(info);
      }
      for (const [key,label] of groups) {
        const items = results[key];
        if (!items.length) continue;
        const title = label + ' · ' + items.length + ' 人';
        const cards = node('div','','role-cards');
        cards.append(...items.map(personCard));
        const section = key==='out' ? disclosure(title,cards) : node('section');
        section.dataset.roleGroup = key;
        if (key!=='out') section.append(node('h3',title),cards);
        list.append(section);
      }
      if (results.excluded.length) list.append(node('p','未含扩展票人物 '+results.excluded.length+' 人。可在章节筛选中开启。','hint'));
      list.append(node('p','个人习得列出学习门槛。出击前仍需核对实际熟练度、当前职业和剩余次数。','hint'));
      sync(change);
    }
    filterOptions();
    job.onchange=()=>{choices=[];params.delete('focus');filterOptions();render(true);};
    facet.onchange=()=>{choices=[];render(true);};
    render();
  });
}
