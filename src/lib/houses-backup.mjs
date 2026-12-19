import { currentProfile, emptyBook, format, parseBook, validateBook, validDate } from './houses-journal.mjs';
import { teamIDs } from './houses-records.mjs';

export function exportBook(book,scope,now) {
  if (!book.profiles.length) throw Error('暂无可导出的周目。');
  const profiles=scope==='one' ? [currentProfile(book)] : book.profiles;
  return JSON.stringify({...validateBook({...emptyBook(),profiles,active:book.active}),exportedAt:now},null,2)+'\n';
}

export function unknownReferences(book,people,events) {
  const errors=new Set();
  for (const p of book.profiles) {
    const {members,events:dates,goals,teams}=p.records;
    const ids=[...Object.keys(members),...Object.keys(goals),...Object.values(teams).flatMap(teamIDs)];
    for (const id of ids) if (!people.includes(id)) errors.add(p.name+' · 未识别人物 '+id);
    for (const id of Object.keys(dates)) if (!events.includes(id)) errors.add(p.name+' · 未识别事项 '+id);
  }
  return [...errors];
}

export function readBackup(text,people,events) {
  const book=parseBook(text.replace(/^\uFEFF/,''));
  if (book.format!==format || !book.profiles.length || !validDate(book.exportedAt)) {
    throw Error('请选择包含周目和导出日期的手账备份。');
  }
  const errors=unknownReferences(book,people,events);
  if (errors.length) throw Error(errors.slice(0,5).join('。')+'。未改动现有手账。');
  return book;
}

export function recordCount(profile) {
  const {members,goals,events,teams}=profile.records;
  const count=map=>Object.keys(map).length;
  return '在队记录 '+count(members)+' · 目标 '+count(goals)+' · 日历 '+count(events)+' · 编队 '+count(teams);
}

// Plan the exact post-import document once. Confirmation writes that same
// snapshot only if the original tab's storage revision is still current.
export function prepareImport(book,incoming,replace,makeID) {
  const profiles=[...book.profiles];
  const ids=new Set([...profiles,...incoming.profiles].map(p=>p.id));
  const changes=[];
  let active=book.active;
  for (const p of incoming.profiles) {
    const index=book.profiles.findIndex(x=>x.id===p.id);
    const conflict=index>=0;
    // A full restore to an empty browser must preserve same-name playthroughs.
    const duplicate=book.profiles.some(x=>x.name===p.name);
    let result=p;
    if (conflict && replace) profiles[index]=p;
    else {
      let name=p.name, id=p.id;
      if (conflict) {
        id=makeID();
        if (ids.has(id)) throw Error('副本编号冲突，请重新预览。');
        ids.add(id);
      }
      if (duplicate) {
        let n=1;
        do { name=p.name.slice(0,53).replace(/[\uD800-\uDBFF]$/,'')+'（副本 '+n+'）'; n++; }
        while(profiles.some(x=>x.name===name) || incoming.profiles.some(x=>x.name===name));
      }
      result={...p,id,name};
      profiles.push(result);
    }
    if (!active && incoming.active===p.id) active=result.id;
    changes.push({source:p,result,previous:conflict?book.profiles[index]:null,duplicate,overwrite:conflict&&replace});
  }
  const next=validateBook({...emptyBook(),active,profiles});
  return {next,changes,replaced:changes.filter(c=>c.overwrite).map(c=>c.result.id)};
}

export function withoutProfiles(book,all) {
  if (all) return emptyBook();
  const profiles=book.profiles.filter(p=>p.id!==book.active);
  return validateBook({...emptyBook(),active:profiles[0]?.id||'',profiles});
}
