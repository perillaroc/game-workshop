import { describePosition, currentProfile } from './houses-journal.mjs';
import { exportBook, prepareImport, readBackup, recordCount, unknownReferences, withoutProfiles } from './houses-backup.mjs';
import { disclosure, node } from './houses-tools';
import type { Book, Profile } from './houses-journal-view';

export type BackupCommit=(change:(b:Book)=>Book,message:string,reset?:string[])=>boolean;
export function downloadText(text:string,scope:string) {
  const url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}));
  const a=node('a');
  a.href=url;
  a.download='风花雪月手账-'+scope+'-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function confirmBox(caption:string,scope:string,review:HTMLElement,opener:HTMLElement,onAccept:()=>void) {
  const actions=node('div','','choices');
  const accept=node('button',caption);
  accept.dataset.accept=scope;
  const cancel=node('button','取消');
  cancel.dataset.cancel=scope;
  cancel.onclick=()=>{
    review.replaceChildren();
    opener.focus();
  };
  actions.append(cancel,accept);
  accept.onclick=onAccept;
  review.append(actions);
  return accept;
}

export function attachBackup(drawer:HTMLElement,body:HTMLElement,book:Book,commit:BackupCommit) {
  const people:string[]=JSON.parse(drawer.dataset.people!);
  const events:string[]=JSON.parse(drawer.dataset.events!);
  const unknown=unknownReferences(book,people,events);
  if (unknown.length) {
    body.prepend(node('p','以下记录的标识暂时无法匹配，原数据保留，可先导出备份。'+unknown.join('。'),'note'));
  }
  const active:Profile|undefined=currentProfile(book);
  const area=node('div','','record-grid');
  const hint=node('p','文件只在本机处理。换设备或清除浏览器数据前请导出 JSON，在新设备中选择该文件恢复。文件包含私人记录，注意保管。','hint');
  area.append(hint);
  function exportNow(one:boolean) {
    downloadText(exportBook(book,one?'one':'all',new Date().toISOString()),one?'当前周目':'全部');
  }
  if (active) {
    const buttons=node('div','','choices');
    for (const scope of ['one','all']) {
      const button=node('button',scope==='one'?'导出当前周目':'导出全部手账');
      button.dataset.exportBook=scope;
      button.onclick=()=>exportNow(scope==='one');
      buttons.append(button);
    }
    area.append(buttons);
  }
  const label=node('label','选择手账备份');
  const input=node('input');
  input.type='file';
  input.accept='.json,application/json';
  input.dataset.importBook='';
  label.append(input);
  const preview=node('div','','record-grid');
  preview.dataset.importPreview='';
  preview.setAttribute('aria-live','polite');
  let sequence=0;
  function review(incoming:Book & {exportedAt:string},replace=false) {
    const {next,changes,replaced}=prepareImport(book,incoming,replace,()=>crypto.randomUUID());
    const scope='新增 '+(changes.length-replaced.length)+' 个周目，替换 '+replaced.length+' 个周目';
    const heading=node('div','','decision');
    heading.append(node('h3',scope),node('p','备份时间 · '+new Date(incoming.exportedAt).toLocaleString('zh-CN',{hour12:false})));
    preview.replaceChildren(heading);
    if (changes.some((c:{previous:Profile|null})=>!!c.previous)) {
      const toggle=node('label','冲突处理');
      const mode=node('select');
      mode.dataset.conflictMode='';
      mode.add(new Option('另存副本','copy'));
      mode.add(new Option('替换同标识周目','replace'));
      mode.value=replace?'replace':'copy';
      mode.onchange=()=>{
        review(incoming,mode.value==='replace');
        preview.querySelector('select')?.focus();
      };
      toggle.append(mode);
      preview.append(toggle);
    }
    for (const {result,previous,duplicate,overwrite} of changes) {
      const card=node('div','','entry-card');
      const verb=overwrite?'替换':previous?'另存副本':duplicate?'同名，另存为':'新增';
      card.append(node('strong',verb+' · '+result.name),node('p',describePosition(result.at)),node('p',recordCount(result)));
      if (previous) card.append(node('p','本机 · '+previous.name+' · '+describePosition(previous.at)+' · '+previous.id.slice(-6)));
      preview.append(card);
    }
    const warning=node('input');
    if (replaced.length) {
      warning.type='checkbox';
      warning.dataset.confirmReplace='';
      const wrap=node('label','','tool-check');
      wrap.append(warning,document.createTextNode('确认替换上述周目的进度、人物、日历、编队和临时草稿。'));
      preview.append(wrap);
    }
    const accept=confirmBox('确认导入','import',preview,input,()=>{
      if (!replaced.length || warning.checked) commit(()=>next,'导入成功。'+scope+'。',replaced);
    });
    accept.disabled=replaced.length>0;
    warning.onchange=()=>{accept.disabled=!warning.checked;};
  }
  input.onchange=async ()=>{
    const id=++sequence;
    const file=input.files?.[0];
    preview.replaceChildren();
    if (!file) return;
    input.value='';
    preview.textContent='正在读取文件…';
    try {
      const incoming=readBackup(await file.text(),people,events);
      if (id===sequence && preview.isConnected) review(incoming);
    } catch(e) {
      if (id===sequence) preview.replaceChildren(node('p',e instanceof Error ? e.message : '备份读取失败。','note'));
    }
  };
  area.append(label,preview);
  const backup=disclosure('备份与恢复 · 导出或导入',area);
  backup.dataset.backup='';
  body.append(backup);
  if (!active) return;
  const danger=node('div','','record-grid');
  const choices=node('div','','choices');
  const confirm=node('div','','record-grid');
  confirm.dataset.erasePreview='';
  for (const scope of ['one','all']) {
    const all=scope==='all';
    const button=node('button',all?'清空全部手账':'删除当前周目');
    button.dataset.erase=scope;
    button.onclick=()=>{
      const affected:Profile[]=all?book.profiles:[active];
      const note=node('p','将永久删除 '+affected.length+' 个周目的手账及本标签页对应草稿。可先导出再继续。','note');
      const download=node('button',all?'先导出全部':'先导出当前周目');
      download.onclick=()=>exportNow(!all);
      confirm.replaceChildren(note,...affected.map(p=>node('p',p.name+' · '+describePosition(p.at)+' · '+p.id.slice(-6)+'。'+recordCount(p))),download);
      confirmBox(all?'确认清空全部':'确认删除当前周目','erase',confirm,button,()=>{
        commit(b=>withoutProfiles(b,all),all?'已清空本机手账。':'已删除当前周目。',affected.map(p=>p.id));
      });
      note.tabIndex=-1;
      note.focus();
    };
    choices.append(button);
  }
  danger.append(choices,confirm);
  const erase=disclosure('删除周目或清空手账',danger);
  erase.dataset.eraseBook='';
  body.append(erase);
}
