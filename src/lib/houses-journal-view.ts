import { compatible, currentProfile, describePosition, journalKey, parseBook, readingPosition, resume, updateProfile, writeBook } from './houses-journal.mjs';
import { guide, type Progress } from './houses-reader';
import { disclosure, link, node } from './houses-tools';
import { discardDraft, draftEvent, readDraft, writeDraft } from './houses-draft';
import { attachBackup, downloadText } from './houses-backup-view';
import { attachRecords, type Records, type Intent } from './houses-record-view';

export interface Profile {
  id:string; name:string; school:string; branch:string; at:Progress|null; updated:string; records:Records;
}
export interface Book {format:string;version:number;active:string;profiles:Profile[]}

const label=(p:Profile)=>p.name+' · '+describePosition(p.at)+' · '+p.id.slice(-6);
function failure(error:unknown) {
  if (error instanceof DOMException) return error.name==='QuotaExceededError' ?
    '浏览器空间不足，本次更改未保存。原记录仍可查看。' : '当前浏览器禁止保存。攻略可以继续阅读。';
  return error instanceof Error ? error.message : '未能保存，原有记录已保留。';
}

export function setupJournal(drawer:HTMLDetailsElement) {
  const body=drawer.querySelector<HTMLElement>('[data-journal-body]')!;
  const message=drawer.querySelector<HTMLOutputElement>('[data-journal-message]')!;
  let book:Book, raw:string|null;
  let intent:Intent={};
  const today=()=>readingPosition(location.search,location.hash,!!document.querySelector('[data-orders]'));
  const report=(s:string,bad=false,focus=bad)=>{
    message.textContent=s;
    message.dataset.problem=String(bad);
    if (focus) message.focus();
  };
  function refresh() {
    body.replaceChildren();
    report('');
    raw=null;
    try {
      raw=localStorage.getItem(journalKey);
      book=parseBook(raw);
      render();
    } catch(e) {
      report(failure(e),true);
      const original=raw;
      if (original!==null) {
        const download=node('button','导出原始记录以便修复');
        download.onclick=()=>downloadText(original,'原始记录');
        body.replaceChildren(download);
      }
    }
  }
  function commit(change:(b:Book)=>Book,success:string,reset:string[]=[],creating=false) {
    try {
      const next=change(book);
      // A first-time player can arrive with an anonymous tab draft.
      // Never carry a previous profile's choices into a new run.
      const carry=creating && !book.active && next.active && intent.section==='team' ?
        readDraft([...document.querySelectorAll<HTMLElement>('[data-member]')].map(e=>e.dataset.member!)) : null;
      raw=writeBook(localStorage,raw,next);
      for (const id of reset) discardDraft(id);
      if (carry && !writeDraft(carry)) success+='临时编队仅保留在本页，请及时保存。';
      if (book.active!==next.active || reset.includes(next.active)) {
        if (book.active) intent={};
        window.dispatchEvent(new Event(draftEvent));
      }
      const trigger=document.activeElement;
      const focus=trigger instanceof HTMLElement ? trigger.dataset.journalFocus : undefined;
      book=next;
      render(focus);
      report(success,false,!focus);
      return true;
    } catch(e) { report(failure(e),true);return false; }
  }
  function update(action:string,success:string,name='',id='') {
    commit(b=>updateProfile(b,action,{name,id,at:today(),now:new Date().toISOString()}),success,[],action==='create');
  }
  function nameForm(profile?:Profile) {
    const form=node('form','','journal-line');
    const caption=node('label',profile?'新名称':'周目名称');
    const input=node('input');
    input.type='text';
    input.value=profile?.name ?? '';
    input.required=true;
    input.maxLength=64;
    input.placeholder='例如，第一周目';
    input.dataset.profileName=profile?'rename':'create';
    caption.append(input);
    const save=node('button',profile?'保存名称':today()?'创建并记录本章':'创建周目','tool-primary');
    save.dataset.profileAction=profile?'rename':'create';
    form.append(caption,save);
    form.onsubmit=e=>{
      e.preventDefault();
      if (profile) update('rename','名称已保存。',input.value);
      else update('create',today()?'已创建周目并记录本章。':'已创建周目。选择章节后可记录进度。',input.value,crypto.randomUUID());
    };
    return form;
  }
  function render(focus?:string) {
    const p:Profile|undefined=currentProfile(book);
    const at=today();
    body.replaceChildren();
    const position=node('div','','decision');
    position.append(node('small','当前查阅'),node('h3',at?describePosition(at):'尚未选择完整进度'));
    if (!at) position.append(link('从学院日历选择章节 →',guide+'summary/teams/#academy'));
    body.append(position);
    if (p) {
      const active=node('div','','journal-current');
      active.dataset.profile=p.id;
      const heading=node('h3',p.name);
      const summary=node('p',describePosition(p.at));
      const time=node('p','上次保存　'+new Date(p.updated).toLocaleString('zh-CN',{hour12:false})+' · '+p.id.slice(-6),'hint');
      const actions=node('div','','choices');
      const go=link(p.at?'从上次进度继续 →':'选择进度 →',resume(guide,p.at));
      go.dataset.resumeProfile='';
      actions.append(go);
      if (at && compatible(p,at)) {
        const save=node('button','记录到手账','tool-primary');
        save.dataset.profileAction='save';
        save.onclick=()=>update('save','已将本章记录到「'+p.name+'」。');
        actions.append(save);
      } else if (at) active.append(node('p','学级或路线与当前周目不符，请切换或新建周目。','note'));
      active.append(heading,summary,time,actions);
      body.append(active);
      const switcher=node('form','','journal-line');
      if (book.profiles.length>1) {
        const select=node('select');
        select.dataset.profileSwitch='';
        const caption=node('label','选择周目');
        for (const [i,other] of book.profiles.entries()) select.add(new Option((i+1)+' · '+label(other),other.id));
        select.value=p.id;
        const preview=node('p','','hint');
        select.onchange=()=>{preview.textContent=label(book.profiles.find(x=>x.id===select.value)!);};
        caption.append(select,preview);
        switcher.append(caption,node('button','切换周目'));
        switcher.onsubmit=e=>{e.preventDefault(); update('switch','已切换周目，查阅的章节没有改变。','',select.value);};
        body.append(switcher);
      }
      const records=node('div','','record-grid');
      body.append(records,disclosure('管理周目 · 改名或新建',nameForm(p),nameForm()));
      void attachRecords(records,p,at,intent,commit,report).then(()=>{
        // Completing a calendar item can move it into the archive. Keep its
        // checkbox reachable after rebuilding, without overriding a later Tab.
        if (!records.isConnected || !focus || document.activeElement!==document.body) return;
        const target=[...records.querySelectorAll<HTMLElement>('[data-journal-focus]')]
          .find(el=>el.dataset.journalFocus===focus);
        (target ?? message).focus();
      });
    } else body.append(node('p','新建一个周目，保存当前进度。不同周目可重名，记录互相独立。'),nameForm());
    attachBackup(drawer,body,book,commit);
  }
  drawer.hidden=false;
  drawer.querySelector<HTMLButtonElement>('[data-journal-refresh]')!.onclick=refresh;
  // Initialising both here and in the opener can reset a new selection
  // when the delayed toggle event finally arrives.
  drawer.ontoggle=()=>{
    if (drawer.open) refresh();
    else {body.replaceChildren();intent={};}
  };
  function openJournal() {
    if (drawer.open) refresh();
    else drawer.open=true;
    drawer.querySelector('summary')?.focus({preventScroll:true});
    drawer.scrollIntoView({block:'start'});
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-open-journal]')) {
    button.hidden=false;
  }
  drawer.closest('.guide-reader')!.addEventListener('click',event=>{
    const el=event.target instanceof Element && event.target.closest<HTMLElement>('[data-open-journal]');
    if (!el) return;
    const {logPerson:person,logEvent:activity,logTeam}=el.dataset;
    intent=person ? {person,section:'people'} : activity ? {event:activity,section:'events'} : logTeam!==undefined ? {section:'team'} : {};
    openJournal();
  });
  if (location.hash==='#journal') openJournal();
  window.addEventListener('hashchange',()=>{if (drawer.open) refresh();});
  window.addEventListener('pageshow',e=>{if (e.persisted && drawer.open) refresh();});
  window.addEventListener('storage',e=>{
    if (drawer.open && (e.key===journalKey || e.key===null)) report('其他页面已更新手账，请重新载入后再操作。',true,false);
  });
}
