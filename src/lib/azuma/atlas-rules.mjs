const types={'箱':'宝箱','蛙':'青蛙石','祠':'祠堂','像':'龙神像','传':'传送菜单','藏':'地藏','饭':'饭团','靶':'射靶组','甜':'甜点翁','鉴':'蘑菇图鉴','鱼':'鱼类图鉴'};
const fold=x=>x.normalize('NFKC').toLowerCase().trim();
export const pointTypes=Object.entries(types);
export function atlasEntries(data) {
  return data.points.map(([code,id,type,area,place,where,action,gifts,fig,xy],i)=>{
    const abilities=Object.keys(data.abilities).filter(k=>data.abilities[k].includes(id));
    const search=fold([code,id,type,types[type],area,place,where,action,gifts,...abilities].join(' '));
    return {code,id,type,area,place,where,action,gifts,fig,xy,abilities,search,chapter:data.areas[i]};
  });
}
export function matchPoints(rows, {area='',type='',ability='',status='',word=''}={}, marked, chapter) {
  const terms=fold(word||'').split(/\s+/);
  return rows.filter(p=>(area==='.' ? p.chapter===chapter : !area || area===p.area) &&
    (!type || type===p.type) &&
    (!ability || (ability==='+' ? p.abilities.length>1 : p.abilities.includes(ability))) &&
    (!status || (status==='checked' ? marked(p.id) : status==='missing' ? !marked(p.id)
      : status==='drawn' ? p.fig : !p.fig)) &&
    terms.every(t=>p.search.includes(t)));
}
