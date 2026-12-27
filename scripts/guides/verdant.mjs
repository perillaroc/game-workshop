import { sourceLinks } from './house-text.mjs';
import { deployment } from '../../src/lib/houses-enlist.mjs';
import { calendarStatus } from '../../src/lib/houses.mjs';

// Keep the eight regulars, the mission limits and the deployment rules in
// their existing tables. Only the extra seats vary in these examples.
export function attachVerdant(book, route, { profiles, calendar }) {
  const section=book.index.vw;
  const required=route.deployment.required.split('、');
  if (required.join('、')!=='主角、库罗德' || required.some(n=>!route.core.includes(n))) {
    book.fail(route.deployment.line,'翠风两位必上成员须包含在八人核心内');
  }
  const names=new Map(profiles.map(p=>[p.id==='byleth'?'主角':p.name,p]));
  function table(header, multiple=false) {
    const rows=section.tables.find(t=>t.header[0]===header)?.rows;
    if (!rows || (!multiple && rows.length!==4)) book.fail(section.line,header+'需覆盖第 19～22 章');
    for (const {line,cells} of rows) {
      if (!/^(19|2[012])$/.test(cells[0]) || !cells.every(Boolean)) book.fail(line,header+'的章数或内容不完整');
    }
    return rows;
  }
  const plans=table('翠风章节'), subs=table('翠风缺员章节',true), equipment=table('翠风装备章节');
  for (const [i,limit] of [11,11,12,12].entries()) {
    const n=i+19;
    const chapter=r=>r.cells[0]===String(n);
    const row=route.rows.find(r=>r.limits.length===1 && r.limits[0].chapter===n);
    if (row?.limits[0].limit!==limit || !chapter(plans[i]) || !chapter(equipment[i])) {
      book.fail(plans[i].line,'请逐章核对翠风第 '+n+' 章的部署上限、首发和装备');
    }
    const state={ n,route:'vw',house:'',paid:false };
    function check(name,line) {
      const person=names.get(name);
      if (!person || !route.links.some(p=>p.id===person.id) || !['ready','check'].includes(deployment(person,state).code)) {
        book.fail(line,'翠风第 '+n+' 章无扩展票示例不能部署 '+name);
      }
    }
    const {cells:[,others,before,action,raw],line}=plans[i];
    const extra=others.split('、');
    const team=[...route.core,...extra];
    if (team.length!==limit || new Set(team).size!==limit) book.fail(line,'首发不足、超员或重名');
    team.forEach(name=>check(name,line));
    const due=calendar.filter(e=>e.kind==='外传' && calendarStatus(e,state)?.status==='deadline');
    const mentioned=[...before.matchAll(/「([^」]+)」/g)].map(m=>m[1]);
    if (mentioned.length!==due.length || due.some(e=>!mentioned.includes(e.title))) book.fail(line,'外传截止提示与本章日历不符');
    const swaps=subs.filter(chapter).map(({line,cells:[,gap,out,into,note]})=>{
      if (!team.includes(out) || required.includes(out) || team.includes(into)) book.fail(line,'替换缺席者或候补人选错误');
      check(into,line);
      return {gap,out,into,note,line};
    });
    if (swaps.length<2 || new Set(swaps.map(s=>s.gap)).size!==swaps.length) book.fail(line,'缺员情形不足或重复');
    const {cells:[,ring,gem,note]}=equipment[i];
    if (!team.includes(ring) || ring===gem || !(gem==='收起' || team.includes(gem))) {
      book.fail(equipment[i].line,'配件必须分给不同的在场成员');
    }
    row.plan={line,extra,before,action,swaps,gear:{ring,gem,note,line:equipment[i].line},sources:sourceLinks(book,line,raw)};
  }
}
