import { bindProgress } from './houses-picker';
import { progressLabel } from './houses-enlist.mjs';
import { arrange, editLineup } from './houses-team.mjs';
import { roles } from './houses-roles.mjs';
import { withRoster, type Member } from './houses-catalog';
import { draftEvent, readDraft, writeDraft } from './houses-draft';
import { journalKey } from './houses-journal.mjs';
import { supplies } from './houses-resource-view';
import { reconcile } from './houses-resources.mjs';
import { disclosure, link, mountDrawer, node, roster, toolURL } from './houses-tools';

type Mission = {limit:number;required:string[];waves:{ids:string[];trigger:string;text:string}[]};
export function setupTeam(drawer:HTMLDetailsElement) {
  let quick = '';
  let add:(id:string)=>void;
  const container = drawer.closest<HTMLElement>('[data-roster]')!;
  container.addEventListener('click',event=>{
    const trigger = event.target instanceof Element && event.target.closest<HTMLElement>('[data-team-add]');
    if (!trigger) return;
    const id = trigger.dataset.teamAdd!;
    const url = new URL(location.href);
    url.hash = 'team';
    history.replaceState(history.state,'',url);
    drawer.open = true;
    if (add) add(id); else quick = id;
    drawer.scrollIntoView({block:'start'});
  });
  if (location.hash==='#resources') drawer.open=true;
  mountDrawer(drawer,root=>{
    const state = bindProgress(root,'team');
    const book:Record<string,Mission> = JSON.parse(root.dataset.missions!);
    const counts = root.querySelector<HTMLElement>('[data-counts]')!;
    const select = root.querySelector<HTMLSelectElement>('[data-new-member]')!;
    const form = root.querySelector<HTMLFormElement>('.team-add')!;
    const status = root.querySelector<HTMLOutputElement>('[data-team-status]')!;
    const list = root.querySelector<HTMLElement>('[data-team-list]')!;
    withRoster(counts,people=>{
      const member = new Map(people.map(p=>[p.id,p]));
      const ids = [...member.keys()];
      let draft = readDraft(ids);
      const evaluate = ()=>arrange(people,book,state,draft.lineup);
      let team = evaluate();
      const resources = root.querySelector<HTMLDetailsElement>('#resources')!;
      const showResources = supplies(root.querySelector('[data-stock-box]')!,state,member,stock=>{
        draft={...draft,stock,at:state};
        return writeDraft(draft);
      });

      function change(id:string,action:string) {
        const p=member.get(id);
        if (!p) return;
        let message = '';
        if (action==='add' && (team.required.includes(id) || team.fixed.includes(id) || team.joining.includes(id))) {
          message = p.name+'已列在本章名单中，无需重复添加。';
        } else {
          const lineup = editLineup(draft.lineup,id,action);
          if (lineup===draft.lineup) message = p.name+'已在草稿中，未重复添加。';
          else {
            const before = team.starters;
            draft = {...draft,lineup,at:state};
            team = evaluate();
            message = p.name + (action==='remove' ? '已移出草稿。' : team.unavailable.includes(id) ?
              '本章不能出击，已保留待调整。' : team.overflow.includes(id) ? '超出名额，已列为候补。' :
              action==='bench' ? '已转入候补。' : '已加入队伍。');
            const replaced = before.find((s:string)=>team.overflow.includes(s));
            if (replaced) message += member.get(replaced)!.name+'转为超额候补。';
            if (!writeDraft(draft)) message += '当前无法写入浏览器，刷新或换章前请自行保留名单。';
            render();
          }
        }
        status.textContent = message;
        if (action!=='add') status.focus({preventScroll:true});
      }

      function item(p:Member,actions:string[][]=[]) {
        const row = node('div','','team-member');
        row.dataset.teammate = p.id;
        const info=node('div');
        info.append(link(p.name,toolURL(p.url,state)));
        const field=team.fields[p.id];
        if (['check','out','reinforcement','unknown'].includes(field.code)) {
          info.append(node('p',field.title+' · '+field.note));
        }
        row.append(info);
        const controls=node('div','','team-buttons');
        for (const [label,action] of actions) {
          const button=node('button',label);
          button.setAttribute('aria-label',label+' · '+p.name);
          button.dataset.lineupAction=action;
          button.onclick=()=>change(p.id,action);
          controls.append(button);
        }
        if (actions.length) row.append(controls);
        return row;
      }

      function render() {
        const {required,waves,limit,active,joining,overflow,unavailable,starters,reserve,free,fields,gaps}=team;
        list.replaceChildren();
        const fixed=!!waves.length;
        let headline = '先拟一份队伍名单';
        let note = '本章可先排人，暂不推算部署上限。金鹿第 1 章和战争篇可核对名额。';
        if (fixed) {
          headline = '固定到场 · 齐员时 '+active.length+' 人';
          note = '不能自由补位。按超难地图列出批次，实际到场以存活情况为准。';
        } else if (limit!==null) {
          headline = '首发 '+active.length+' / '+limit+' 人 · 还可选 '+free+' 人';
          note = '必上 '+required.length+' 人已计入。'+(overflow.length ? '另有 '+overflow.length+' 人超额，列入候补。' : '待确认入队者暂占预留名额。');
          if (state.n===1) note='主角和库罗德已计入。可选雷欧妮、伊古纳兹、玛莉安奴。'+(overflow.length?'超出名额的队员列入候补。':'');
        }
        counts.replaceChildren(node('h3',headline),node('p',note));
        form.hidden=fixed;
        select.replaceChildren(new Option('选择人物',''));
        for (const p of people) {
          const used=active.includes(p.id) || joining.includes(p.id) || reserve.includes(p.id) ||
            overflow.includes(p.id) || unavailable.includes(p.id);
          const tag=used ? '已列入' : fields[p.id].title;
          const option=new Option(p.name+' · '+tag,p.id);
          option.disabled=used;
          select.add(option);
        }
        const {data,released}=reconcile(draft.stock,active);
        draft.stock=data;
        showResources(data,active,released);
        if (draft.at && (progressLabel(draft.at)!==progressLabel(state) || draft.at.paid!==state.paid)) {
          const old=arrange(people,book,draft.at,draft.lineup);
          const changes=node('div','','note');
          changes.append(node('strong','从'+progressLabel(draft.at)+'调整'));
          const ids = new Set<string>([...old.active,...active,...old.joining,...joining,...draft.lineup.order,...draft.lineup.reserve]);
          for (const id of ids) {
            const before=old.fields[id], after=fields[id];
            if (before.code!==after.code || old.required.includes(id)!==required.includes(id) ||
              old.active.includes(id)!==active.includes(id)) {
              const label=required.includes(id)?'本章必上':overflow.includes(id)?'名额不足，转候补':after.title;
              changes.append(node('p',member.get(id)!.name+' · '+label+'。'+after.note));
            }
          }
          if (changes.children.length>1) list.append(changes);
        }
        const section=(key:string,title:string,picks:string[],actions:string[][]=[])=>{
          if (!picks.length) return;
          const box=node('section');
          box.dataset.lineup=key;
          box.append(node('h3',title+' · '+picks.length+' 人'));
          for (const id of picks) box.append(item(member.get(id)!,actions));
          list.append(box);
        };
        for (const wave of waves as Mission['waves']) {
          const group=node('section');
          group.dataset.lineup='wave';
          group.append(node('h3',wave.trigger),node('p',wave.ids.map(id=>member.get(id)!.name).join('、')),node('p',wave.text,'hint'));
          list.append(group);
        }
        const remove=['移出','remove'];
        const recall=[['调回首发','promote'],remove];
        section('required','必上',required);
        section('starters',limit===null?'拟上场':'已选首发',starters,[['转候补','bench'],remove]);
        section('joining','战中到场 · 不占首发',joining);
        section('overflow','超额候补',overflow,[...recall,['固定候补','bench']]);
        section('reserve','候补',reserve,recall);
        section('unavailable','本章不能出击 · 保留草稿',unavailable,[remove]);
        if (!fixed && gaps.length) {
          const jobLinks=node('nav','','choices');
          for (const job of gaps as (keyof typeof roles)[]) {
            jobLinks.append(link(roles[job][0],toolURL(roster+'#roles',state,new URLSearchParams({job}))));
          }
          list.append(node('h3','可能需要补足的岗位'),jobLinks,
            node('p','只按首发的常用培养方向提示。请核对职业、已习得招式和在队情况，可按自己的安排保留缺口。','hint'));
        }
        if (active.length) {
          const details=active.map((id:string)=>{
            const p=member.get(id)!;
            return node('p',p.name+' · '+p.entries.map(e=>roles[e.role as keyof typeof roles][0]).join('、'));
          });
          list.append(disclosure('核对本战成员的培养方向',...details));
        }
      }
      form.onsubmit=e=>{e.preventDefault();change(select.value,'add');select.focus();};
      add=id=>change(id,'add');
      const reloadDraft=()=>{
        draft=readDraft(ids);
        team=evaluate();
        status.textContent='';
        render();
      };
      window.addEventListener(draftEvent,reloadDraft);
      window.addEventListener('storage',e=>{if(e.key===journalKey || e.key===null) reloadDraft();});
      window.addEventListener('pageshow',e=>{if(e.persisted) reloadDraft();});
      render();
      if (location.hash==='#resources') {
        resources.open=true;
        resources.scrollIntoView({block:'start'});
      }
      if (quick) add(quick);
    });
  });
}
