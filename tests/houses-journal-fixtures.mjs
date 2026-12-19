import { emptyBook, readingPosition, updateProfile } from '../src/lib/houses-journal.mjs';
import { changeRecords, teamKey } from '../src/lib/houses-records.mjs';
import { cleanResources } from '../src/lib/houses-resources.mjs';

export const now='2026-12-01T12:34:00.000Z';
export const known=['cyril','lorenz','hilda'];
export function sampleBook() {
  const blue=updateProfile(emptyBook(),'create',{id:'blue',name:'青狮 · 练剑',at:readingPosition('house=bl&chapter=6'),now});
  const at=readingPosition('house=gd&chapter=7');
  const book=updateProfile(blue,'create',{id:'gold',name:'金鹿 · 弓队',at,now});
  return changeRecords(book,r=>{
    r.members.cyril='joined';
    r.events.lorenz={prepare:true,complete:true,reward:false};
    r.goals.cyril={category:'subject',text:'弓术升至 B',done:false};
    const stock=cleanResources({gem:{count:1,holders:['lorenz']},weeks:{'gd-7-1':{count:3,spend:{hilda:1}}}},known);
    r.teams[teamKey(at)]={at,lineup:{order:['lorenz'],reserve:['hilda']},stock};
  },now);
}
