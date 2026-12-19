import { chapterQuery } from './houses.mjs';
import sample from '../data/houses-battles/gd-01-sources.json';

export const gameId='fire-emblem-three-houses';
export const battlePath='/games/'+gameId+'/battles/'+sample.id+'/';
export function battleLink(paid=false,section='') {
  return battlePath+'?'+chapterQuery({...sample,paid})+(section?'#'+section:'');
}

// Only the published sample and a real section ID can be a destination.
// No URL or personal record is accepted from a guide link.
export function battleOrigin(query:URLSearchParams,labels:Record<string,string>) {
  const get=(key:string)=>query.getAll(key).length===1 ? query.get(key) : '';
  const step=get('step');
  if (!step || !Object.hasOwn(labels,step) || get('battle')!==sample.id ||
    get('chapter')!==String(sample.n) || get('house')!==sample.house || query.has('route')) return null;
  return {href:battleLink(get('dlc')==='1',step),label:labels[step],step,id:sample.id};
}
