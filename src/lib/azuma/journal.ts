import { allMarked, bindChecks, loadChecks } from './check-state';
import { bookId, openShelf, validId } from './journal-model.mjs';
import { choices, hub } from './paths';
import { dataset } from './ui';

export type Slot={checks:string[];pins:string[];recent:string[];last:{tag:string}|null};
export type Address={tag:string;href:string;key:string;label:string;detail:string};
export type Context={
  root:HTMLElement;log:ReturnType<typeof openShelf>;book:string;secret:boolean;chapter:string;
  dialog:HTMLDialogElement;container:HTMLElement;update:()=>void;sync:()=>void;
};
type Targets={items:[string,string,string,string][];lookup:Record<string,number>};
type CheckList={items:[string,string,string][];legacy:Record<string,string>};

export async function journalIndex(root:HTMLElement,secret:boolean,transfer=false) {
  const {makeIndex}=await import('./journal-transfer.mjs');
  if(secret) {
    const code=root.dataset.code!;
    const lookup:Record<string,number>={[code]:0};
    for(const el of document.querySelectorAll<HTMLElement>('[data-choice-target]'))lookup[el.dataset.choiceTarget!]=0;
    return makeIndex({items:[['C1',choices,'关键选择与后续影响',code]],lookup},
      {items:[],legacy:{}},JSON.parse(root.dataset.rows||'{}'),hub,true);
  }
  const [targets,checks,bookmarks]=await Promise.all([dataset<Targets>('targets'),dataset<CheckList>('checks'),
    transfer?dataset<Record<string,string|null>>('bookmarks'):Promise.resolve({})]);
  return makeIndex(targets,checks,bookmarks,hub,false);
}

export function mountJournal(root:HTMLElement) {
  const secret=root.dataset.journal==='choices',chapter=root.dataset.chapter||'',code=root.dataset.code!;
  const book=bookId(secret),log=openShelf(book,()=>localStorage);
  const open=root.querySelector<HTMLButtonElement>('[data-log-open]')!;
  const pin=root.querySelector<HTMLButtonElement>('[data-log-pin]');
  const resume=root.querySelector<HTMLAnchorElement>('[data-log-resume]');
  const count=root.querySelector<HTMLElement>('[data-log-count]')!;
  const message=root.querySelector<HTMLElement>('.az-log-warn')!;
  const dialog=root.querySelector('dialog')!;
  const container=dialog.querySelector<HTMLElement>('.az-log-content')!;
  const gate=document.querySelector<HTMLDetailsElement>('#az-choice-gate');
  const boxes=Array.from(document.querySelectorAll<HTMLInputElement>('.az-article input[data-check]'));
  const slot=():Slot=>log.active;
  let change=0;
  function here(){
    const hash=location.hash.slice(1);
    if(!validId(hash)||hash.startsWith('fig-'))return code;
    if(secret)return document.querySelector('[data-choice-target="'+hash+'"]')?hash:code;
    const el=document.getElementById(hash);
    if(!el?.closest('.az-article'))return code;
    return el.querySelector<HTMLElement>('[data-check]')?.dataset.check || hash;
  }
  function update(){
    const id=++change;
    const data=slot(),number=log.shelf.index+1;
    open.textContent='手账 '+number+'　·　'+(secret?'附录':data.checks.length+' 项');
    count.textContent=boxes.length?'本页已勾 '+boxes.filter(el=>data.checks.includes(el.dataset.check!)).length+' / '+boxes.length:
      '收藏 '+data.pins.length+'　最近 '+data.recent.length;
    if(pin) {
      const saved=data.pins.includes(here());
      pin.setAttribute('aria-pressed',String(saved));
      pin.textContent=saved?'已收藏 · 取消':here()===code?'收藏本页':'收藏此处';
    }
    message.textContent=log.error;
    message.hidden=!log.error;
    if(resume) {
      resume.hidden=true;
      const tag=data.last?.tag;
      if(tag)void journalIndex(root,false,/^(line|sec)-/.test(tag)).then(index=>{
        if(id!==change)return;
        const d=index.destination(tag);
        if(d){
          resume.href=d.href;
          resume.textContent='继续阅读　'+d.label;
          resume.hidden=false;
        }
      }).catch(()=>{ /* A network failure must not hide the directory. */ });
    }
  }
  function visit(){
    if(!code||(gate&&!gate.open)||new URLSearchParams(location.search).get('review')==='1')return;
    const data=slot(),tag=here();
    data.last={tag};
    data.recent=[tag,...data.recent.filter(t=>t!==tag)].slice(0,16);
    log.write();
    update();
  }
  function sync(){
    loadChecks(slot().checks);
    update();
  }
  bindChecks();
  addEventListener('az:changed',()=>{
    slot().checks=allMarked();
    log.write();
    update();
  });
  root.hidden=false;
  sync();
  visit();
  addEventListener('hashchange',visit);
  gate?.addEventListener('toggle',()=>{if(gate.open)visit();});
  pin?.addEventListener('click',()=>{
    const tag=here();
    const data=slot();
    data.pins=data.pins.includes(tag)?data.pins.filter(t=>t!==tag):[tag,...data.pins];
    log.write();update();
  });
  dialog.querySelector('[data-log-close]')?.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>container.replaceChildren());
  const context:Context={root,log,book,secret,chapter,dialog,container,update,sync};
  open.addEventListener('click',async()=>{
    dialog.showModal();
    container.textContent='正在读取本机手账…';
    try { (await import('./journal-dialog')).showJournal(context); }
    catch {container.textContent='管理界面暂时无法读取。关闭后可以再次打开，已保存的内容保留在浏览器内。';}
  });
  function reload(){
    if(dialog.open)dialog.close();
    if(log.reload())sync();
    else update();
  }
  addEventListener('storage',e=>{if(e.key===log.key || e.key===null)reload();});
  addEventListener('pageshow',e=>{if(e.persisted)reload();});
  dispatchEvent(new Event('az:mounted'));
}
