import type { Progress } from './houses-reader';
import { cleanLineup } from './houses-team.mjs';
import { cleanResources } from './houses-resources.mjs';
import { journalKey } from './houses-journal.mjs';

export interface Lineup {order:string[]; reserve:string[]}
export interface Resources {
  air:{count:number;holders:string[]}; gem:{count:number;holders:string[]};
  profiles:Record<string,{type:string;rank:string}>; need:string;
  weeks:Record<string,{count:number;spend:Record<string,number>}>;
}
export type Draft = { lineup:Lineup; at?:Progress; stock:Resources };
const prefix = 'houses.lineup.v1';
export function draftKey() {
  try {
    const owner=JSON.parse(localStorage.getItem(journalKey) ?? 'null')?.active;
    return owner ? prefix+'.'+owner : prefix;
  } catch {return prefix;}
}
const volatile=new Map<string,Draft>();
export const draftEvent='houses-draft-change';

export function discardDraft(owner:string) {
  const key=prefix+'.'+owner;
  volatile.delete(key);
  try { sessionStorage.removeItem(key); } catch { /* Session storage may be disabled. */ }
}

export function readDraft(ids:string[]):Draft {
  const key=draftKey();
  const memory=volatile.get(key);
  if (memory) return structuredClone(memory);
  let saved;
  try { saved=JSON.parse(sessionStorage.getItem(key) ?? 'null'); }
  catch { /* The editor remains usable without storage. */ }
  return {lineup:cleanLineup(saved?.lineup,ids),at:saved?.at,stock:cleanResources(saved?.stock,ids)};
}

export function writeDraft(draft:Draft) {
  const key=draftKey();
  volatile.set(key,structuredClone(draft));
  try {
    sessionStorage.setItem(key,JSON.stringify(draft));
    volatile.delete(key);
    return true;
  } catch { return false; }
}
