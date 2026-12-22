import { guide, type RecruitProfile } from './houses-reader';
import { node } from './houses-tools';

export type Job = {role:string; facet:string; move:string; rank:string; reason:string};
export type Member = Pick<RecruitProfile,'id'|'name'|'url'|'windows'|'fixed'|'side'|'paid'> & { entries:Job[]; pick:string; buildCount:number };
let request:Promise<Member[]> | undefined;

export async function loadRoster() {
  request ??= fetch(guide+'../records/roster.json').then(res=>{
    if (!res.ok) throw Error('roster unavailable');
    return res.json() as Promise<Member[]>;
  }).catch(e=>{request=undefined;throw e});
  return request;
}

export async function withRoster(target:HTMLElement, ready:(members:Member[])=>void) {
  let roster:Member[];
  try { roster = await loadRoster(); }
  catch {
    const retry = node('button','重试');
    retry.onclick = () => void withRoster(target,ready);
    target.replaceChildren(node('p','人物资料暂时无法读取。可先从名册查阅培养原文。'),retry);
    return;
  }
  ready(roster);
}
