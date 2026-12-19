import type { Progress } from './houses-reader';
import { cleanLineup } from './houses-team.mjs';

export interface Lineup {order:string[]; reserve:string[]}
export type Draft = { lineup:Lineup; at?:Progress };
const key = 'houses.lineup.v1';
let volatile:Draft | undefined;

export function readDraft(ids:string[]):Draft {
  if (volatile) return volatile;
  let saved;
  try { saved=JSON.parse(sessionStorage.getItem(key) ?? 'null'); }
  catch { /* The editor remains usable without storage. */ }
  return {lineup:cleanLineup(saved?.lineup,ids),at:saved?.at};
}

export function writeDraft(draft:Draft) {
  volatile = draft;
  try {
    sessionStorage.setItem(key,JSON.stringify(draft));
    volatile = undefined;
    return true;
  } catch { return false; }
}
