import { loadRoster, type Member } from './houses-catalog';
import { deployment } from './houses-enlist.mjs';
import { eventLabels } from './houses.mjs';
import { changeRecords, membership, objectives, playing, tasksFor, teamKey } from './houses-records.mjs';
import { describePosition, journalKey } from './houses-journal.mjs';
import { type Book, type Profile } from './houses-journal-view';
import { type CalendarItem, type Progress, guide } from './houses-reader';
import { draftEvent, readDraft, writeDraft, type Draft } from './houses-draft';
import { arrange } from './houses-team.mjs';
import { reconcile } from './houses-resources.mjs';
import { disclosure, link, node, roster, toolURL } from './houses-tools';

type Flag='prepare'|'complete'|'reward';
type Status=keyof typeof membership;
type Goal={category:keyof typeof objectives;text:string;done:boolean};
type Team=Draft & {at:Progress};
export type Records={
  members:Record<string,Status>;goals:Record<string,Goal>;
  events:Record<string,Partial<Record<Flag,boolean>>>;teams:Record<string,Team>;
};
export type Intent={person?:string;event?:string;section?:string;goal?:string};
type Change=(b:Book)=>Book;
type Activity={event:CalendarItem;status:string;pending:boolean};
let catalog:Promise<{calendar:CalendarItem[];book:unknown}>|undefined;
function loadEvents() {
  catalog??=fetch(guide+'../records/events.json').then(res=>{
    if (!res.ok) throw Error('missing calendar');
    return res.json();
  }).catch(e=>{catalog=undefined;throw e;});
  return catalog;
}

function pick(title:string,options:Record<string,string>,value:string,key:string) {
  const label=node('label',title);
  const field=node('select');
  field.dataset.logField=key;
  for (const [value,name] of Object.entries(options)) field.add(new Option(name,value));
  field.value=value;
  label.append(field);
  return {label,field};
}

export async function attachRecords(target:HTMLElement,p:Profile,here:Progress|null,intent:Intent,
  save:(change:Change,message:string)=>boolean,report:(message:string,bad?:boolean)=>void) {
  const loaded=await Promise.all([loadRoster(),loadEvents()]).catch(()=>null);
  if (!target.isConnected) return;
  if (!loaded) {
    target.textContent='资料暂时无法加载，记录未改变。请重新载入手账。';
    return;
  }
  const [people,{calendar,book}]=loaded;
  const ids=people.map(person=>person.id);
  const names=new Map(people.map(person=>[person.id,person.name]));
  const name=(id:string)=>names.get(id) ?? '待核对 · '+id;
  const {members,goals,events,teams}=p.records;
  const state=playing(p.at);
  const change=(fn:(r:Records)=>void,message:string)=>save(b=>changeRecords(b,fn,new Date().toISOString()),message);
  const details=(section:string,title:string,body:HTMLElement)=>{
    const box=disclosure(title,body);
    box.dataset.logSection=section;
    box.open=section===intent.section;
    box.ontoggle=()=>{
      if (box.open) intent.section=section;
      else if (section===intent.section) intent.section='';
    };
    target.append(box);
    return box;
  };
  const rosterName=Object.fromEntries(names);
  const peopleArea=node('div','','record-grid');
  const teamArea=node('div','','record-grid');
  const datesArea=node('div','','record-grid');
  const unfinished=Object.values(goals).filter(g=>!g.done).length;
  const peopleSection=details('people','人物与培养 · '+unfinished+' 项目标待完成',peopleArea);

  function showPerson(person:Member) {
    const id=person.id;
    const selected=pick('人物',rosterName,id,'person');
    selected.field.onchange=()=>{
      intent.person=selected.field.value;
      intent.goal='';
      showPerson(people.find(other=>other.id===selected.field.value)!);
      peopleArea.querySelector('select')?.focus({preventScroll:true});
    };
    const status=pick('我的在队记录',{'':'未记录',...membership},members[id]||'','membership');
    const rule=deployment(person,state);
    const explanation=node('p','攻略判断 · '+(p.at ? rule.title+'。'+rule.note : '记录进度后可查本章出击。'),'note');
    const form=node('form','','journal-line');
    const mark=node('button','保存状态');
    mark.dataset.journalFocus='membership';
    form.append(status.label,mark);
    form.onsubmit=e=>{
      e.preventDefault();
      intent.section='people';intent.person=id;
      change(r=>{
        if (status.field.value) r.members[id]=status.field.value as Status;
        else delete r.members[id];
      },name(id)+'的在队状态已保存。');
    };
    const old=goals[id];
    const goal=node('form','','record-grid');
    const category=pick('目标类型',objectives,old?.category||'subject','category');
    const label=node('label','下一项目标');
    const text=node('input');
    text.dataset.logField='goal';
    text.type='text';
    text.maxLength=120;
    text.required=true;
    text.placeholder='例如，弓 A · 近距离连射';
    text.value=old?.text || intent.goal || '';
    label.append(text);
    const actions=node('div','','choices');
    const saveGoal=node('button',old?'更新目标':'保存目标','tool-primary');
    saveGoal.dataset.journalFocus='goal';
    actions.append(saveGoal);
    if (old) {
      const toggle=node('button',old.done?'重新开启':'已完成');
      toggle.dataset.journalFocus='goal-status';
      toggle.type='button';
      toggle.onclick=()=>{
        intent.section='people';intent.person=id;
        change(r=>{r.goals[id].done=!old.done;},name(id)+(old.done?'的目标已重新开启。':'的目标已完成。'));
      };
      actions.append(toggle);
    }
    goal.append(category.label,label,actions);
    goal.onsubmit=e=>{
      e.preventDefault();
      const value=text.value.trim();
      if (!value) {report('请填写培养目标。',true);return;}
      intent.person=id;intent.section='people';intent.goal='';
      change(r=>{r.goals[id]={category:category.field.value as Goal['category'],text:value,done:false};},name(id)+'的培养目标已保存。');
    };
    peopleArea.replaceChildren(selected.label,explanation,form,goal,link('打开'+person.name+'的培养页 →',toolURL(person.url,state)));
    const logged=[...new Set([...Object.keys(members),...Object.keys(goals)])];
    if (logged.length) {
      const list=node('div','','record-grid');
      for (const key of logged) {
        const g=goals[key];
        const row=node('button',name(key)+' · '+(membership[members[key]]||'未记录在队情况')+
          (g?' · '+(g.done?'已完成 ':'待练 ')+g.text:''));
        row.disabled=!names.has(key);
        row.onclick=()=>{selected.field.value=key;selected.field.dispatchEvent(new Event('change'));selected.label.scrollIntoView();};
        list.append(row);
      }
      peopleArea.append(node('strong','本周目已记录'),list);
    }
  }
  showPerson(people.find(x=>x.id===intent.person) ?? people[0]);

  const {current,archive}=tasksFor(p,calendar) as {current:Activity[];archive:Activity[]};
  const datesSection=details('events','外传与待办 · 本章待核 '+current.length+' 项',datesArea);
  const flags:[[Flag,string],[Flag,string],[Flag,string]]=[['prepare','准备完毕'],['complete','外传完成'],['reward','奖励取得']];
  function eventCard({event:e,status}:Activity) {
    const card=node('div','','entry-card');
    card.dataset.recordEvent=e.id;
    const record=events[e.id];
    const label=eventLabels[status as keyof typeof eventLabels] || '其他进度';
    card.append(node('small',label+' · '+e.kind),node('h3',e.title));
    if (record?.complete && !record.reward) card.append(node('p','已完成，奖励尚未确认。','hint'));
    if (status!=='other') card.append(node('p',e.action));
    const checks=node('div','','record-checks');
    for (const [key,caption] of flags) {
      if (key!=='prepare' && e.kind!=='外传') continue;
      const l=node('label','','tool-check');
      const c=node('input');
      c.type='checkbox';c.checked=!!record?.[key];
      c.dataset.eventFlag=key;
        c.dataset.journalFocus=e.id+':'+key;
      c.onchange=()=>{
        intent.event=e.id;
        intent.section='events';
        if (!change(r=>{
          const values=r.events[e.id]??={};
          values[key]=c.checked;
          if (!Object.values(values).some(Boolean)) delete r.events[e.id];
        },e.title+' · '+(c.checked?'已记录':'已撤销')+caption)) c.checked=!c.checked;
      };
      l.append(c,document.createTextNode(e.kind==='外传'?caption:'已处理'));
      checks.append(l);
    }
    card.append(checks);
    return card;
  }
  if (!p.at) datesArea.append(node('p','请先记录本周目的进度。'));
  else if (!current.length) datesArea.append(node('p','本章暂无未处理的日历事项。'));
  if (intent.event && ![...current,...archive].some(row=>row.event.id===intent.event)) {
    const event=calendar.find(e=>e.id===intent.event);
    if (event) datesArea.append(node('p','所查事项不在已保存进度的日历内。请核对周目、章节和扩展票。','note'));
  }
  datesArea.append(...current.map(eventCard));
  if (archive.length) {
    const past=disclosure('已处理、过期及本章无法安排 · '+archive.length+' 项',...archive.map(eventCard));
    past.open=archive.some(row=>row.event.id===intent.event);
    datesArea.append(past);
  }
  if (p.at) datesArea.append(link('查看本章外传和条件 →',toolURL(guide+'reference/recruitment/#events',state)));

  const teamSection=details('team','编队与资源 · '+Object.keys(teams).length+' 章',teamArea);
  const destination=toolURL(roster+'#team',state);
  const key=p.at ? teamKey(p.at):'';
  if (p.at && key && here && key===teamKey(here) && p.at.paid===here.paid && document.querySelector('[data-roster]')) {
    const draft=readDraft(ids);
    const plan=arrange(people,book,state,draft.lineup);
    const stock=reconcile(draft.stock,plan.active).data;
    const summary=plan.active.map(name).join('、') || '尚未选择队员';
    const saveTeam=node('button',teams[key]?'更新本章已存名单':'保存本章编队与资源','tool-primary');
    saveTeam.dataset.saveTeam='';
    saveTeam.dataset.journalFocus='team';
    saveTeam.onclick=()=>{
      intent.section='team';
      change(r=>{r.teams[key]={lineup:draft.lineup,stock,at:p.at!};},'已保存本章的队伍和资源安排。');
    };
    teamArea.append(node('strong','当前草稿 · '+describePosition(p.at)),node('p',summary),saveTeam);
  } else teamArea.append(node('p','在名册中核对本章草稿。保存编队前，先把手账进度与查阅章节对齐。'));
  teamArea.append(link('打开已记录章节的编队 →',destination));
  for (const [savedKey,team] of Object.entries(teams)) {
    const saved=arrange(people,book,playing(team.at),team.lineup);
    const live=arrange(people,book,state,team.lineup);
    const card=node('div','','entry-card');
    card.dataset.savedLineup=savedKey;
    const peopleList=(list:string[])=>list.map(name).join('、')||'无';
    card.append(node('h3',describePosition(team.at)),node('p','出击 · '+peopleList(saved.active)),
      node('p','候补 · '+peopleList([...saved.reserve,...saved.overflow])),
      node('p','飞行团 · '+peopleList(team.stock.air.holders)+'。知识宝珠 · '+peopleList(team.stock.gem.holders)));
    if (saved.unavailable.length) card.append(node('p','原章待调整 · '+peopleList(saved.unavailable)));
    for (const [week,w] of Object.entries(team.stock.weeks)) {
      card.append(node('p',week+' 指导点 · '+Object.entries(w.spend).map(([id,n])=>name(id)+' '+n+' 点').join('、')+' / '+w.count+' 点'));
    }
    const warnings=new Set<string>();
    for (const id of new Set<string>([...saved.active,...team.lineup.order,...team.lineup.reserve,...saved.joining,...live.joining])) {
      if (!live.fields[id]) {warnings.add(name(id)+' · 人物标识待核对。');continue;}
      const field=live.fields[id];
      if (field.code==='out' || field.code==='reinforcement' || saved.fields[id]?.code!==field.code) warnings.add(name(id)+' · '+field.title+'。'+field.note);
      if (live.active.includes(id) && members[id]==='left') warnings.add(name(id)+' · 手账记录已离队，请改派。');
    }
    if (live.overflow.length) warnings.add('超额转候补 · '+peopleList(live.overflow));
    if (live.waves.length) warnings.add('本章按固定批次到场，无法替换。');
    for (const item of reconcile(team.stock,live.active).released) warnings.add(name(item.id)+' · '+(item.type==='air'?'飞行团':'知识宝珠')+'需要重新分配。');
    if (warnings.size) card.append(node('strong','按当前手账进度核对'),...[...warnings].map(s=>node('p',s)));
    const restore=node('button',key===savedKey?'恢复到本章草稿':'带到当前章核对');
    restore.dataset.restoreTeam=savedKey;
    restore.onclick=()=>{
      try {
        if (JSON.parse(localStorage.getItem(journalKey) ?? 'null')?.active!==p.id) {
          report('当前周目已更改，请重新载入手账。',true);return;
        }
      } catch { report('不能读取当前周目，未替换编队。',true);return; }
      if (!writeDraft(structuredClone(team))) {report('未能恢复到浏览器草稿，原编队仍保留。',true);return;}
      window.dispatchEvent(new Event(draftEvent));
      location.assign(destination);
    };
    card.append(node('p','恢复会替换本标签页的临时草稿，手账原记录保留。','hint'),restore);
    teamArea.append(card);
  }
  if (intent.section && intent.section!=='manage') {
    const section=({people:peopleSection,events:datesSection,team:teamSection} as Record<string,HTMLElement>)[intent.section];
    const specific=intent.section==='events' && intent.event ?
      [...datesArea.querySelectorAll<HTMLElement>('[data-record-event]')].find(el=>el.dataset.recordEvent===intent.event) : null;
    if (intent.goal && intent.section==='people') peopleArea.querySelector<HTMLInputElement>('input')?.focus({preventScroll:true});
    (specific||section)?.scrollIntoView({block:'start'});
  }
}
