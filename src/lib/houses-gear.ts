export type Use = 'recommended' | 'training' | 'mention';
export interface Gear {
  id:string; name:string; url:string; effect:string; obtain:string; priority:string; alternative:string; line:number;
  sources:{label:string;href:string}[];
  periods:{first:number;last:number;hint:string;line:number}[];
  uses:{owner:string;name:string;build:string;title:string;url:string;paid:boolean;usage:Use}[];
}

export const uses:Record<Use,string> = {
  recommended:'出击推荐', training:'训练时换用', mention:'仅见于说明或出处',
};
export const range = (first:number,last:number) => first===last ? '第 '+first+' 章' :
  first ? '第 '+first+'～'+last+' 章' : '序章至第 '+last+' 章';

export function routeGear(items:Gear[], path:string) {
  return items.flatMap(g=>{
    const row=g.uses.find(u=>u.url===path);
    if (!row || row.usage==='mention') return [];
    return [{ name:g.name, usage:row.usage, href:g.url+'?owner='+row.owner+'&build='+row.build }];
  }).sort((a,b)=>a.usage.localeCompare(b.usage));
}
