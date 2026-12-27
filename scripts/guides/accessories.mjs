const items = new Map([['知识宝珠','knowledge-gem'],['命中戒指','accuracy-ring']]);

function classify(route, name) {
  // A bibliography entry alone is not a loadout, even if both items share a source.
  const kit = route.body.kit.find(r=>r.label==='配件')?.text ?? '';
  if (route.body.quick.find(r=>r.label==='出击装备')?.text.includes(name)) return 'recommended';
  if (kit.includes(name) && /补精通|训练|补职业精通/.test(kit)) return 'training';
  if (Object.values(route.body).flat().some(r=>[r.label,r.text].some(t=>t?.includes(name)))) return 'mention';
}

export function accessories(book, calendar) {
  const [catalog, dates] = book.index.routes.tables;
  const fail = book.fail;
  if (catalog?.rows.length!==items.size || dates?.rows.some(r=>!items.has(r.cells[0]))) {
    fail(book.index.routes.line,'配件或章节表不完整');
  }
  const canyon = calendar.find(e=>e.id==='canyon');
  return Array.from(items,([name,id])=>{
    const record = catalog.rows.find(r=>r.cells[0]===name);
    if (!record || !record.cells.every(Boolean)) fail(catalog.line,'缺少配件资料 '+name);
    const [,effect,obtain,priority,alternative,raw] = record.cells;
    const sources = [...raw.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)].map(([,label,href])=>({label,href}));
    if (sources.length<2 || sources.map(s=>'['+s.label+']('+s.href+')').join(' · ')!==raw) fail(record.line,'配件来源格式不完整');
    let start = 0;
    const periods = dates.rows.filter(r=>r.cells[0]===name).map(({line,cells})=>{
      const [,range,hint]=cells;
      const [first,last=first] = range.split('–').map(Number);
      if (!/^\d+(?:–\d+)?$/.test(range) || first!==start || last<first || !hint) fail(line,'配件日期有重叠或空缺 '+name);
      start=last+1;
      return {first,last,hint,line};
    });
    if (start!==23) fail(dates.line,'配件日期需覆盖序章至第 22 章 '+name);
    if (id==='knowledge-gem' && !periods.some(p=>p.first===canyon?.ranges.all[0] && p.last===canyon.ranges.all[1])) {
      fail(dates.line,'知识宝珠与赤红谷外传日期不一致');
    }
    return { id, name, url:book.site.guide+'equipment/'+id+'/', effect, obtain, priority, alternative,
      periods, sources, line:record.line };
  });
}

export function attachAccessories(book, rows, catalog) {
  for (const row of rows) {
    for (const route of book.builds[row.id].routes) {
      const quick = route.body.quick.find(r=>r.label==='出击装备');
      const matches=catalog.filter(item=>quick?.text.includes(item.name));
      if (matches.length!==1) book.fail(route.line,'出击时须明确推荐一件配件 '+row.name+' '+route.title);
      for (const item of catalog) {
        const usage=classify(route,item.name);
        if (!usage) continue;
        (item.uses ??= []).push({ owner:row.id, name:row.name, build:route.id, title:route.title, url:route.url,
          paid:route.condition.includes('扩展票'), usage });
      }
    }
  }
}
