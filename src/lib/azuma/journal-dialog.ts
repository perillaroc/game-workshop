import { button, dataset, group, link, node, select } from './ui';
import { journalIndex, type Address, type Context, type Slot } from './journal';
import { emptySlot, encodeSlot, fresh, mergeData } from './journal-model.mjs';
import { acceptedData, maxBytes, parseSlot, previewSlot } from './journal-transfer.mjs';
import { allMarked } from './check-state';

type Index=Awaited<ReturnType<typeof journalIndex>>;
type Row={state:string;field:string;source:string;number:number;target:Address|null};
const summary=(d:Slot)=>`勾选 ${d.checks.length} 项 · 收藏 ${d.pins.length} · 最近 ${d.recent.length}`;
const label:Record<string,string>={checks:'勾选',pins:'收藏',recent:'最近',last:'续读'};
const part:Record<string,string>={ok:'可恢复',candidate:'待确认',repeat:'文件内重复',unknown:'未匹配',invalid:'字段无效'};
const tabs:Record<string,string>={current:'本页清单',progress:'完成进度',pins:'收藏与最近',transfer:'导入与备份'};
// Offline V2 check labels are excerpts capped at 60 characters.
function excerpt(d:Address) {
  const text=d.detail;
  if(!text)return d.tag;
  return Array.from(text).length===60&&!/[。！？…」]$/.test(text)?text+'…':text;
}
function checkbox(caption:string) {
  const wrap=node('label','az-agree');
  const input=node('input');input.type='checkbox';
  wrap.append(input,caption);
  return {wrap,input};
}
function download(book:string,data:Slot,index:number,backup=false) {
  const url=URL.createObjectURL(new Blob([encodeSlot(book,data)],{type:'application/json'}));
  const a=node('a');
  a.href=url;
  a.download=book+'-web-'+(index+1)+(backup?'-backup':'')+'.json';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function linked(d:Address,dialog:HTMLDialogElement,text?:string){
  const a=link(d.href,text||d.label,'az-log-link');
  a.addEventListener('click',()=>dialog.close());
  return a;
}

export function showJournal(ctx:Context) {
  const {log,container,root,secret,dialog}=ctx;
  const active=():Slot=>log.active;
  const pageIds=Array.from(document.querySelectorAll<HTMLInputElement>('.az-article input[data-check]'),el=>el.dataset.check!);
  let tab=pageIds.length?'current':'pins',serial=0;
  const controls=group(),nav=group();
  const message=node('p','az-log-hint');
  message.setAttribute('role','status');
  const stats=node('p','az-log-stats');
  const content=node('div','az-log-page');
  const warn=node('p','az-log-warn');
  const note=node('p','az-log-hint',secret?'独立附录单独保存。打开收藏仍需确认剧透提示。':
    '只保存在此网站的当前浏览器中，不读取游戏存档。换浏览器前请逐份导出。');
  container.replaceChildren(controls,stats,warn,nav,message,content,note);
  function status(){
    stats.textContent=summary(active());warn.textContent=log.error;warn.hidden=!log.error;
    controls.replaceChildren();
    for(let i=0;i<3;i++){
      const btn=button('第 '+(i+1)+' 份',()=>{
        if(i===log.shelf.index)return;
        log.switchTo(i);ctx.sync();
        show(tab,'已切换到第 '+(i+1)+' 份。');
      });
      btn.setAttribute('aria-pressed',String(i===log.shelf.index));
      controls.append(btn);
    }
  }
  function show(next:string,feedback=''){
    tab=next;
    const request=++serial;
    content.replaceChildren();
    message.textContent=feedback;
    status();nav.replaceChildren();
    for(const [id,name] of Object.entries(tabs)){
      if((id==='current'&&!pageIds.length)||(id==='progress'&&secret))continue;
      const btn=button(name,()=>show(id));
      btn.setAttribute('aria-pressed',String(id===tab));
      nav.append(btn);
    }
    if(tab==='transfer'){transfer(ctx,content,feedback=>show('transfer',feedback));return;}
    if(tab==='current'){
      const value=node('strong');
      const updateCount=()=>value.textContent='本页已勾 '+pageIds.filter(t=>allMarked().includes(t)).length+' / '+pageIds.length;
      updateCount();content.append(value);
      for(const id of pageIds){
        const input=document.querySelector<HTMLInputElement>('.az-article input[data-check="'+id+'"]')!;
        const paragraph=input.closest('li,p');
        const label=paragraph?.textContent?.trim() || (input.getAttribute('aria-label')||id).replace(/^完成　/,'');
        const box=checkbox(label);
        box.input.dataset.check=id;box.input.checked=input.checked;
        box.input.addEventListener('change',()=>queueMicrotask(()=>{updateCount();status();}));
        const item=node('div','az-log-item');
        const go=link('#'+id,'定位 ↗','az-log-link');
        go.addEventListener('click',()=>{dialog.close();dispatchEvent(new Event('az:mounted'));});
        item.append(box.wrap,go);content.append(item);
      }
      return;
    }
    const wait=node('p','az-log-hint','正在读取目录…');content.append(wait);
    const tags=[...active().pins,...active().recent,active().last?.tag||''];
    void journalIndex(root,secret,tags.some(k=>/^(line|sec)-/.test(k))).then(async index=>{
      if(request!==serial)return;
      if(tab==='progress'){
        const atlas=await dataset<{points:string[][]}>('map');
        if(request!==serial)return;
        progress(content,index,atlas.points,active(),dialog);
      } else {
        const data=active();
        const last=index.destination(data.last?.tag);
        if(last)content.append(linked(last,dialog,'继续阅读　'+last.label));
        for(const [title,keys] of [['收藏',data.pins],['最近阅读',data.recent]] as const) {
          content.append(node('h3','',title+' · '+keys.length));
          if(!keys.length)content.append(node('p','az-log-hint',title==='收藏'?'在章节标题下选择「收藏本页」或「收藏此处」。':'打开章节后，会保留最近 16 个阅读位置。'));
          for(const tag of keys){
            const d=index.destination(tag);
            const row=node('div','az-log-item');
            if(d)row.append(linked(d,dialog),node('small','',excerpt(d)));
            else row.append(node('span','','旧位置暂未匹配　'+tag));
            if(title==='收藏')row.append(button('移除',()=>{
              data.pins=data.pins.filter(k=>k!==tag);log.write();ctx.update();show('pins');
            }));
            content.append(row);
          }
        }
      }
      wait.remove();
    }).catch(()=>{wait.textContent='无法读取目录。可重试或在「导入与备份」中导出本机数据。';});
  }
  show(tab);
}

function progress(content:HTMLElement,index:Index,points:string[][],data:Slot,dialog:HTMLDialogElement) {
  const seen=new Set(data.checks);
  const areas=new Map<string,string[]>();
  for(const row of points){
    const name=row[3]!,tags=areas.get(name)||[];
    tags.push(row[1]!);areas.set(name,tags);
  }
  const total=points.filter(r=>seen.has(r[1]!)).length;
  content.append(node('strong','',`全书 ${seen.size} / ${index.tasks.size}　地图 ${total} / ${points.length}`));
  const region=select('查看记录','log-filter',[['','全书已完成'],...Array.from(areas,([name,ids])=>[name,`${name}　${ids.filter(t=>seen.has(t)).length} / ${ids.length}`] as [string,string])],'');
  const list=node('div','az-log-list');
  function draw(){
    const ids=areas.get(region.el.value)||[...data.checks].reverse();
    list.replaceChildren();
    for(const tag of ids){
      const d=index.destination(tag);
      if(!d)continue;
      list.append(linked(d,dialog,(seen.has(tag)?'✓ ':'○ ')+d.key+'　'+(d.detail?excerpt(d):d.label)));
    }
    if(!ids.length)list.append(node('p','az-log-hint','还没有勾选记录。选取地区可查看该区全部编号。'));
  }
  region.el.addEventListener('change',draw);draw();
  content.append(region.container,list);
}

function transfer(ctx:Context,body:HTMLElement,done:(message:string)=>void) {
  const {log,book,root,secret,sync,dialog}=ctx;
  const i=log.shelf.index;
  const old=log.shelf.undo[i];
  const backup=group(button('导出第 '+(i+1)+' 份',()=>download(book,log.active,i)));
  const confirm=node('div','az-log-page');
  const ask=(label:string,action:()=>void)=>{
    const no=button('取消',()=>confirm.replaceChildren());
    confirm.replaceChildren(node('p','az-log-warn',label),group(no,button('确认操作',action,'az-log-danger')));
    no.focus();
  };
  if(old)backup.append(button('导出操作前备份',()=>download(book,old,i,true)),
    button('撤销上次操作',()=>ask('用本份操作前的备份还原。此后新增的勾选也会撤销，请先导出当前进度。',()=>{
      log.undo();sync();done('已还原第 '+(i+1)+' 份。');
    })));
  backup.append(button('清空本份',()=>ask('将清空第 '+(i+1)+' 份。操作前会替换该份上一次的撤销备份。',()=>{
    log.replace(i,fresh());sync();done('已清空第 '+(i+1)+' 份，可在此撤销。');
  })));
  const file=node('input');file.type='file';file.accept='.json,application/json';
  file.setAttribute('aria-label','选择手账 JSON 文件');
  const area=node('div','az-log-page');
  body.append(backup,confirm,node('p','az-log-hint','每份各保留一次合并、覆盖或清空前的记录。需要长期保存时请下载备份。'),
    node('h3','','从文件恢复'),node('p','az-log-hint','选择本册的离线 V2 或网页版导出文件，每次一份，最大 2 MB。先预览再写入。'),file,area);
  file.addEventListener('change',async()=>{
    const f=file.files?.[0];
    area.replaceChildren();
    if(!f)return;
    file.disabled=true;
    area.textContent='正在核对编号…';
    try {
      if(f.size>maxBytes)throw new Error('文件超过 2 MB。');
      const value=parseSlot(await f.text(),book);
      const index=await journalIndex(root,secret,true);
      if(!area.isConnected||!dialog.open)return;
      const rows=previewSlot(value,index) as Row[];
      area.replaceChildren();
      preview(ctx,rows,area,done,()=>{area.replaceChildren();file.value='';});
    } catch(e) {
      area.textContent='未导入。'+(e instanceof Error?e.message:'无法读取文件，请核对格式。');
    } finally {file.disabled=false;}
  });
}

function preview(ctx:Context,rows:Row[],body:HTMLElement,done:(message:string)=>void,cancel:()=>void) {
  const {log,sync}=ctx;
  const candidates=rows.filter(r=>r.state==='candidate');
  const approved=new Set<number>();
  const stats=node('p','az-log-stats',Object.entries(part).map(([id,label])=>label+' '+rows.filter(r=>r.state===id).length).join(' · '));
  stats.dataset.preview='counts';
  body.append(node('h3','','导入预览'),stats);
  const details=node('details','az-log-preview');
  const list=node('div','az-log-list');
  const state=select('按识别结果查看','preview-filter',Object.entries(part),
    candidates.length?'candidate':rows.some(r=>r.state==='unknown')?'unknown':'ok');
  const next=button('下一组',()=>{offset+=100;drawList();});
  const prev=button('上一组',()=>{offset-=100;drawList();});
  const page=node('small');
  const all=checkbox('已逐项核对，选择全部 '+candidates.length+' 个候选');
  const why=node('p','az-log-warn','旧导出没有原稿指纹，行号可能变化。按文字核对后选择，未勾选的候选会跳过。');
  why.hidden=all.wrap.hidden=!candidates.length;
  details.open=!!candidates.length;
  details.append(node('summary','','逐项查看与确认'),why,all.wrap,state.container,list,group(prev,page,next));
  let offset=0;
  function drawList(){
    const matches=rows.filter(r=>r.state===state.el.value);
    list.replaceChildren();
    for(const r of matches.slice(offset,offset+100)){
      const line=node('div','az-proposal');
      const txt=(label[r.field]||r.field)+'　'+r.source;
      if(r.state==='candidate'){
        const box=checkbox(txt);
        box.input.checked=approved.has(r.number);
        box.input.addEventListener('change',()=>{
          if(box.input.checked)approved.add(r.number);else approved.delete(r.number);
          refresh();
        });
        line.append(box.wrap);
      } else line.append(node('span','',txt));
      if(r.target){
        const review=link(r.target.href.replace('#','?review=1#'),r.target.label+' ↗','az-log-link');
        review.target='_blank';review.rel='noopener';
        line.append(review,node('small','',excerpt(r.target)));
      }
      list.append(line);
    }
    prev.hidden=next.hidden=page.hidden=matches.length<=100;
    prev.disabled=offset===0;
    next.disabled=offset+100>=matches.length;
    page.textContent=`${offset+1}–${Math.min(matches.length,offset+100)} / ${matches.length}`;
    if(!matches.length)list.append(node('p','az-log-hint','本组没有记录。'));
    list.scrollTop=0;
  }
  all.input.addEventListener('change',()=>{
    approved.clear();
    if(all.input.checked)for(const r of candidates)approved.add(r.number);
    drawList();refresh();
  });
  state.el.addEventListener('change',()=>{offset=0;drawList();});
  const destination=select('写入位置','log-target',[0,1,2].map(i=>[String(i),'第 '+(i+1)+' 份 · '+(emptySlot(log.shelf.slots[i])?'空位':summary(log.shelf.slots[i]))] as [string,string]),String(log.firstEmpty()));
  const action=select('方式','log-method',[['merge','合并，保留本份续读位置'],['replace','覆盖整份']],'merge');
  const accept=checkbox('我确认用导入内容覆盖目标手账');
  const result=node('p','az-log-stats');
  const submit=button('确认合并',()=>{
    const target=Number(destination.el.value);
    const incoming=acceptedData(rows,approved) as Slot;
    if(emptySlot(incoming)||action.el.value==='replace'&&!accept.input.checked)return;
    const value=action.el.value==='merge'?mergeData(log.shelf.slots[target],incoming):incoming;
    log.replace(target,value);sync();
    done('已'+(action.el.value==='merge'?'合并到':'覆盖')+'第 '+(target+1)+' 份。'+(log.error?'当前仅在本页生效。':'已保留操作前备份。'));
  });
  function refresh(){
    const replace=action.el.value==='replace';
    const incoming=acceptedData(rows,approved) as Slot;
    const target=log.shelf.slots[Number(destination.el.value)] as Slot;
    const merged=replace?incoming:mergeData(target,incoming);
    all.input.checked=approved.size===candidates.length;
    all.input.indeterminate=approved.size>0&&!all.input.checked;
    accept.wrap.hidden=!replace;
    submit.textContent=replace?'确认覆盖':'确认合并';
    submit.disabled=emptySlot(incoming)||(replace&&!accept.input.checked);
    result.textContent='将跳过 '+(candidates.length-approved.size)+' 个候选。写入后　'+summary(merged)+'。最近阅读保留 16 个位置。';
  }
  for(const el of [destination.el,action.el])el.addEventListener('change',()=>{accept.input.checked=false;refresh();});
  accept.input.addEventListener('change',refresh);
  body.append(details,destination.container,action.container,result,accept.wrap,group(submit,button('取消导入',cancel)));
  drawList();refresh();
}
