import { comparePeople, pairSelection } from './houses-compare.mjs';
import { chapterName, finalChapters, validChapter } from './houses.mjs';
import { bindProgress } from './houses-picker';
import { guide, type RecruitProfile } from './houses-reader';
import { disclosure, link, lookup, lookupKeys, node, pairKeys, pickParams, roleKeys, roster, teamButton, toolURL } from './houses-tools';

type Profile = Pick<RecruitProfile,'id'|'name'|'url'|'paid'|'windows'|'side'|'fixed'>;
interface Fighter extends Profile {
  mode:string; direction:string; trait:string; notes:string[];
  train:{header:string[]; rows:string[][]};
  stats:{label:string; initial:string; growth:string}[];
  skills:{category:string; empty:string; skills:{name:string; label:string; subject:string; level:string; caveat?:string}[]}[];
}
const cache = new Map<string, Fighter>();
async function load(id:string) {
  const known = cache.get(id);
  if (known) return known;
  const res = await fetch(guide + '../records/' + id + '.json');
  if (!res.ok) throw Error('missing record');
  const person:Fighter = await res.json();
  if (person.id !== id) throw Error('wrong record');
  cache.set(id,person);
  return person;
}

const routeDetail = /红花|银雪|分线|离队|退队/;
const sharedDirection:Record<string,string> = {
  edelgard:'飞行主攻或重装守点，先分配飞行指导和骑士团。',
  petra:'机动斧手，先核对斧术、飞行和可用骑士团。',
  jeritza:'从现有职业和武器等级接着练。',
};

function training(p:Fighter, key:string, params:URLSearchParams, update:()=>void, protect:boolean) {
  const box = node('div');
  const {header,rows} = p.train;
  const text = node('div');
  function option(label:string, values:string[], suffix:string) {
    const control = node('label',label);
    const pick = node('select');
    const field = key + suffix;
    pick.setAttribute('aria-label',p.name + ' · ' + label);
    values.forEach((v,i) => {
      const name = protect && routeDetail.test(v) ? v.replace(/或银雪晚招/,'或晚招').replace(/至分线/,'').replace(/红花|银雪/,'战争篇') : v;
      pick.add(new Option(name,String(i+1)));
    });
    pick.value = params.get(field) ?? '1';
    if (pick.selectedIndex < 0) pick.selectedIndex = 0;
    pick.onchange = () => {
      params.set(field,pick.value);
      show();
      update();
    };
    control.append(pick);
    box.append(control);
    return pick;
  }
  const stage = option(header[0],rows.map(r=>r[0]),'Stage');
  const branch = p.mode === 'paths' ? option('培养方向',header.slice(1),'Path') : null;
  function show() {
    const columns = rows[stage.selectedIndex].slice(1);
    text.replaceChildren();
    columns.forEach((value,i) => {
      if (branch && branch.selectedIndex !== i) return;
      if (columns.length > 1) text.append(node('small',header[i+1]));
      if (protect && routeDetail.test(value)) {
        const safe = value.split(/(?<=。)/).filter(s=>!routeDetail.test(s)).join('');
        if (safe) text.append(node('p',safe));
        text.append(disclosure('完整训练建议（含后续剧情）',node('p',value)));
      } else text.append(node('p',value));
    });
  }
  show();
  box.append(text,disclosure('成型配置与科目（含后续剧情）',...p.notes.map(s=>node('p',s))));
  return box;
}

function stats(people:Fighter[]) {
  const table = node('table');
  const head = table.createTHead().insertRow();
  head.append(node('th','属性'),...people.map(p=>node('th',p.name)));
  const body = table.createTBody();
  people[0].stats.forEach((s,i) => {
    const row = body.insertRow();
    row.append(node('th',s.label));
    for (const p of people) row.insertCell().textContent = p.stats[i].initial + ' / ' + p.stats[i].growth;
  });
  return disclosure('Lv.1 基准 / 个人成长率',node('p','不含职业修正。成长有随机性，请以存档面板为准。'),table);
}

export function setupCompare(root:HTMLElement) {
  const drawer = root.closest('details')!;
  const selects = [...root.querySelectorAll<HTMLSelectElement>('[data-side]')];
  const [left,right] = selects;
  const known = Array.from(left.options,o=>o.value).filter(Boolean);
  const query = new URLSearchParams(location.search);
  const choice = pairSelection(query,known);
  const params = pickParams(query,pairKeys);
  const state = bindProgress(root,'compare',()=>params);
  const status = root.querySelector<HTMLOutputElement>('[data-pair-status]')!;
  const results = root.querySelector<HTMLElement>('[data-pair-results]')!;
  const swap = root.querySelector<HTMLButtonElement>('[data-swap]')!;
  const clear = root.querySelector<HTMLButtonElement>('[data-clear-pair]')!;
  left.value = choice.left;
  right.value = choice.right;
  let revision = 0;
  function update() {
    const url = new URL(location.href);
    for (const key of pairKeys) url.searchParams.delete(key);
    for (const [k,v] of params) url.searchParams.set(k,v);
    url.hash = 'compare';
    history.replaceState(history.state,'',url);
    for (const a of results.querySelectorAll<HTMLAnchorElement>('[data-study]')) {
      a.href = toolURL(a.dataset.study!,state,params);
    }
  }

  async function render(invalid = false, initial = false) {
    const ticket = ++revision;
    const chosen = selects.filter(s=>s.value);
    for (const s of selects) {
      const key = s.dataset.side!;
      if (s.value) params.set(key,s.value);
      else for (const suffix of ['','Path','Stage']) params.delete(key + suffix);
    }
    swap.disabled = !chosen.length;
    clear.disabled = !chosen.length && !params.size && !invalid;
    results.replaceChildren();
    if (params.has('job')) results.append(link('← 返回同岗位推荐',toolURL(roster+'#roles',state,pickParams(params,roleKeys))));
    if (!initial) update();
    const warning = invalid ? '人选重复或链接失效，请重新选择。' : '';
    status.textContent = warning || (chosen.length ? '正在读取培养资料…' : '选两个人，按同一章比较出击与培养。');
    if (!chosen.length) return;
    let people:Fighter[];
    try {
      people = await Promise.all(chosen.map(s=>load(s.value)));
    } catch {
      if (ticket !== revision) return;
      status.textContent = '未能读取培养资料。可以重试，或从名册查阅原文。';
      const retry = node('button','重试');
      retry.onclick = () => void render(invalid);
      results.append(retry);
      return;
    }
    if (ticket !== revision) return;
    const move = params.get('skill') || '';
    const rows = comparePeople(people,state,move);
    const pair = people.map(p=>p.id).sort().join('/');
    const hasChapter = validChapter(state);
    const protect = !state.route && (!state.house || state.house === 'be');
    const final = state.route && state.n === finalChapters[state.route as keyof typeof finalChapters];
    status.textContent = warning || (chosen.length === 1 ? '已选' + people[0].name + '，再选一人即可对比。' : '');
    function row(title:string, renderCell:(p:Fighter,i:number,cell:HTMLElement)=>void) {
      const area = node('section','','compare-row');
      const cells = node('div','','compare-cells');
      area.append(node('h3',title),cells);
      people.forEach((p,i) => {
        const cell = node('div');
        cell.dataset.candidate = p.id;
        cell.append(node('strong',p.name));
        const info = node('div');
        renderCell(p,i,info);
        cell.append(info);
        cells.append(cell);
      });
      results.append(area);
    }
    if (hasChapter || people.some(p=>p.paid && !state.paid)) row('本章出击',(p,i,cell) => {
      const {field,entry} = rows[i];
      cell.dataset.availability = field.code;
      cell.append(node('b',p.paid && !state.paid ? '需要扩展票' : field.title),node('p',field.note));
      if (field.code === 'check' && entry.code === 'invite') cell.append(node('p','可在散步时尝试邀请。'));
    });
    if (move) {
      row('个人习得 · ' + move,(p,i,cell) => {
        cell.append(node('b',rows[i].requirement || '个人习得表未列此招'));
        if (move==='传送') {
          const heal = p.skills.flatMap(g=>g.skills).find(s=>s.name==='远程圣疗');
          if (heal) cell.append(node('p','另有远程圣疗 · ' + heal.subject + ' ' + heal.level));
        }
      });
      const note = move==='近距离连射' ? '贴身主动攻击两次，先看有没有退路。' :
        move==='传送' ? '把相邻友军送往远处，先核对施法职业、距离和剩余次数。' : '魔法还需可施法的职业和剩余次数。';
      results.append(node('p',note + '请确认已经学会。','hint'));
      results.append(link('← 回到招式反查',toolURL(lookup+'#skill-match',state,pickParams(params,lookupKeys))));
    }
    if (pair === 'ashe/shamir') {
      results.append(link(state.route==='am' && state.n===12 ? '课题前给亚修留好弓和药 · 查交接与预报' : '弓手专题 · 查装备交接与战斗预报',toolURL(roster+'#bow-pair',state)));
    }
    if (pair === 'claude/hilda') {
      results.append(node('p','库罗德可用专属飞行职业，希尔妲要练斧与飞行。只有一支飞行团时，先核对指挥等级和本战谁需要越过地形。','note'),
        link('§10.2 · 留在地面的替代方案',guide+'summary/topics/#fliers'));
    }
    row('培养取舍',(p,_i,cell) => {
      const a = link('查看培养 →',toolURL(p.url,state,params));
      a.dataset.study = p.url;
      const actions=node('div','','tool-actions');
      const record=node('button','记培养目标');
      record.dataset.openJournal='';
      record.dataset.logPerson=p.id;
      actions.append(a,teamButton(p),record);
      cell.append(node('p',protect && routeDetail.test(p.direction) ?
        sharedDirection[p.id] ?? '请按当前进度查看下方训练建议。' : p.direction),actions);
    });
    if (hasChapter && !final && rows[0].next) row('下一战 · ' + chapterName(state.n!+1),(_p,i,cell) => {
      const next = rows[i].next!;
      cell.append(node('b',next.title),node('p',next.note));
    });
    else if (final) results.append(node('p','已到本线终章。','hint'));
    row('按实际进度看训练与精通',(p,i,cell) => cell.append(training(p,chosen[i].dataset.side!,params,update,protect)));
    row('个人特技',(p,_i,cell) => cell.append(node('p',p.trait)));
    row('战技与魔法',(p,_i,cell) => {
      for (const g of p.skills) {
        cell.append(node('small',g.category));
        const group = node('div',g.empty,'pair-skills');
        for (const skill of g.skills) {
          const q = new URLSearchParams({skill:skill.name,category:g.category,learner:p.id});
          group.append(link(skill.label,toolURL(lookup+'#skill-match',state,q)));
        }
        cell.append(group);
        for (const skill of g.skills) {
          if (skill.caveat) cell.append(node('p',skill.name + ' · 等级待核　' + skill.caveat,'hint'));
        }
      }
    });
    results.append(stats(people),link('职业考试、精通和整备 →',guide+'certification/'));
  }
  for (const s of selects) s.onchange = () => {
    const duplicate = !!left.value && left.value === right.value;
    if (duplicate) s.value = '';
    for (const suffix of ['Path','Stage']) params.delete(s.dataset.side! + suffix);
    void render(duplicate);
  };
  swap.onclick = () => {
    [left.value,right.value] = [right.value,left.value];
    for (const suffix of ['Path','Stage']) {
      const a = params.get('left'+suffix), b = params.get('right'+suffix);
      if (a) params.set('right'+suffix,a); else params.delete('right'+suffix);
      if (b) params.set('left'+suffix,b); else params.delete('left'+suffix);
    }
    void render();
  };
  clear.onclick = () => {
    left.value = right.value = '';
    for (const key of pairKeys) params.delete(key);
    void render();
    left.focus();
  };
  void render(choice.invalid,true);
  drawer.addEventListener('toggle',()=>{ if (drawer.open && !location.hash) update(); });
}
