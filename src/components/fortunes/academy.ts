import { blocked, examFacts, subjects, verifyUse } from '../../lib/fortunes/planning.mjs';

type Person = { id:string; name:string; access:string; sex:string|null; base:Record<string,string>; job:string; level:number|null };
type Job = { name:string; type:string; use:string[]; female:boolean; stage:string; level:number|null; renown:number|null; all:string[][]; any:string[][]; ticket:string|null; note:string|null };
type Data = { people:Person[]; jobs:Job[]; terms:Record<string,string>; training:Record<string,string[][]> };
function configure(form:HTMLFormElement) {
  const data:Data = JSON.parse(form.querySelector('script')!.textContent!);
  const exam = form.dataset.academy === 'exam';
  const field = (key:string) => form.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement;
  const val = (key:string) => field(key).value;
  const yes = (key:string) => (field(key) as HTMLInputElement).checked;
  const num = (key:string) => (field(key) as HTMLInputElement).valueAsNumber;
  const person = () => data.people.find(p => p.id === val('unit'))!;
  const job = () => data.jobs.find(j => j.name === val('job'))!;
  const opts = new URLSearchParams(location.search);
  function report(lead:string,...rest:string[]) {
    const out = form.querySelector('output')!;
    out.replaceChildren(...[lead,...rest].filter(Boolean).map((s,i) => {
      const el = document.createElement(i?'span':'strong');
      el.textContent = s; return el;
    }));
  }
  const describe = (need:string[][],sep:string) => need.map(([k,r]) => data.terms[k]+' '+r).join(sep);
  const line = () => data.training[val('unit')].find(([n]) => n === val('move'))!;
  function update() {
    const who = person(), target = job();
    if (exam) {
      const levels = Object.fromEntries(subjects.map(s => [s,val(s)]));
      const t = examFacts(who,target,{levels,level:num('level'),renown:num('renown'),rate:num('rate'),open:yes('open'),hasTicket:yes('hasTicket')});
      const { all,any } = t.requirements;
      const visible = target.all.concat(target.any).map(([s]) => s);
      for (const el of form.querySelectorAll<HTMLElement>('[data-require]')) el.hidden = !visible.includes(el.dataset.require!);
      form.querySelector('[data-need]')!.textContent = [target.ticket,target.renown && '名声 '+target.renown,target.level && '推荐 Lv. '+target.level].filter(Boolean).join(' · ');
      if (t.stop) { report(t.stop, '请另选人物或兵种。'); return; }
      const reasons = [all.length ? '待补 '+describe(all,'、'):'',any.length ? '任选 '+describe(any,' 或 '):'',
        !t.levelOK?'推荐等级 '+target.level:''].filter(Boolean).join(' · ');
      const gates = [!t.sexKnown && '女性限定，当前身份待核',!t.renownOK && '名声未确认或不足',!yes('open') && '开放条件',!yes('hasTicket') && target.ticket,
        !(num('rate') > 0 && num('rate') <= 100 && Number.isInteger(num('rate'))) && '有效及格率'].filter(Boolean);
      const label = t.canTry?'可按考官提示尝试，尚未通过':num('rate') === 0?'当前及格率为零':'尚未确认可报考';
      report(label,t.recommended ? '等级与技能达到推荐标准。' : reasons+'。未达到推荐线时，继续核对及格率。',
        gates.length?'另查 '+gates.join('、')+'。':!t.canTry?'专用资格先查等级、技能与 100% 及格率。':'',
        target.note || '最终以考官和剩余票证为准。');
    } else {
      const [name,skill,rank] = line();
      form.querySelector('[data-subject]')!.textContent = '当前'+data.terms[skill]+'等级';
      const t = verifyUse(who,target,skill,rank,{rank:val('rank'),learned:yes('learned'),equipped:yes('equipped'),deployed:yes('deployed')});
      const cause = target.name !== who.job ? blocked(who,target) : '';
      const result = [t.learned?'本人已确认学会':'本人习得待确认', t.equipped?'配置已确认':'装备与次数待确认',t.deployed?'已确认出击':'出击待确认'].join(' · ');
      report(t.available?'按本次勾选，本场可以使用':'仍需核对使用条件',
        name+' · '+data.terms[skill]+' '+rank+' · '+(t.reached?'已达学习等级':'尚未达学习等级，继承后以实际列表为准'),
        !t.permission ? cause || target.name+'未确认支持该科目或人物身份。' : '兵种科目许可通过，特技仍看其触发条件。',result);
    }
  }
  function clear() {
    for (const box of form.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')) box.checked = false;
    if (exam) field('rate').value = '';
  }
  function selectIf(key:string, choice?:string|null) {
    const select = field(key) as HTMLSelectElement;
    if (choice && Array.from(select.options).some(o => o.value === choice)) select.value = choice;
  }
  function load(initial=false) {
    const who=person();
    clear();
    if (exam) {
      field('level').value = String(who.level ?? '');
      field('renown').value = '';
      for (const s of subjects) field(s).value = who.base[s] ?? 'E';
      if (initial) selectIf('job',opts.get('job'));
    } else {
      const control = field('move') as HTMLSelectElement;
      control.replaceChildren(...data.training[who.id].map(([n,k,r]) => new Option(n+' · '+data.terms[k]+' '+r,n)));
      selectIf('move', initial && opts.has('move') ? opts.get('move') : '远程圣疗');
      field('rank').value = who.base[line()[1]];
      selectIf('job',who.job);
      if (initial) selectIf('job',opts.get('job'));
    }
    update();
  }
  form.addEventListener('submit',e => e.preventDefault());
  form.addEventListener('input',e => {
    const key = (e.target as HTMLInputElement).name;
    if (key === 'unit') { load(); return; }
    if (key === 'move') { clear(); field('rank').value = person().base[line()[1]]; }
    if (key === 'job') clear();
    if (exam && ['level','renown',...subjects].includes(key)) field('rate').value = '';
    update();
  });
  form.addEventListener('reset',e => { e.preventDefault(); load(); });
  selectIf('unit',opts.get('unit'));
  load(true);
  form.hidden = false;
}
document.querySelectorAll<HTMLFormElement>('[data-academy]').forEach(configure);
