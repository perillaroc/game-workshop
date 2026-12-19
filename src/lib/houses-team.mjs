import { deployment } from './houses-enlist.mjs';
import { validChapter } from './houses.mjs';
import { roles } from './houses-roles.mjs';
import sample from '../data/houses-battles/gd-01-sources.json' with {type:'json'};

export function missions(panels) {
  const profiles = panels.recruitment.profiles;
  const idOf = name => {
    const id = name==='主角' ? 'byleth' : profiles.find(p=>p.name===name)?.id;
    if (!id) throw Error('无法确认必上或固定到场成员 '+name);
    return id;
  };
  const result = {};
  for (const route of panels.routes.routes) {
    const required = route.deployment.required.split('、').map(idOf);
    for (const {chapter,limit} of route.rows.flatMap(r=>r.limits)) {
      if (!Number.isInteger(limit) || limit<required.length) throw Error('部署上限无效');
      result[route.id+chapter] = {required,limit,waves:[]};
    }
    if (route.fixed.length) {
      const waves = route.fixed.map(({trigger,text,members})=>({trigger,text,ids:members.map(idOf)}));
      result[route.id+'13'] = {required:[],limit:0,waves};
    }
  }
  result[sample.house+sample.n]={limit:sample.limit,required:sample.required,waves:[]};
  return result;
}

export function cleanLineup(plan,known) {
  const unique = list=>[...new Set(Array.isArray(list)?list:[])].filter(id=>known.includes(id));
  const order = unique(plan?.order);
  return { order, reserve:unique(plan?.reserve).filter(id=>!order.includes(id)) };
}

// Over-limit picks remain in order, so returning to a larger map restores
// the previous starters. Explicit reserves stay benched until recalled.
export function editLineup(plan,id,action) {
  const order = plan.order.filter(s=>s!==id);
  const reserve = plan.reserve.filter(s=>s!==id);
  switch (action) {
    case 'add':
      if (plan.order.includes(id) || plan.reserve.includes(id)) return plan;
      order.push(id);
      break;
    case 'promote': order.unshift(id); break;
    case 'bench': reserve.push(id); break;
    case 'remove': break;
    default: return plan;
  }
  return {order,reserve};
}

export function arrange(people,book,state,plan) {
  const mission = validChapter(state) ? book[(state.n>12 ? state.route : state.house)+state.n] : null;
  const required = mission?.required ?? [];
  const waves = mission?.waves ?? [];
  const fixed = waves.flatMap(w=>w.ids);
  const limit = mission?.limit ?? null;
  const fields = Object.fromEntries(people.map(p=>[p.id,deployment(p,state)]));
  const joining = people.filter(p=>fields[p.id].code==='reinforcement').map(p=>p.id);
  const starters = [], overflow = [], unavailable = [], reserve = [];
  for (const id of [...plan.order,...plan.reserve]) {
    if (!fields[id] || required.includes(id) || fixed.includes(id) || joining.includes(id)) continue;
    if (fields[id].code==='out' || waves.length) unavailable.push(id);
    else if (plan.reserve.includes(id)) reserve.push(id);
    else if (limit!==null && required.length+starters.length>=limit) overflow.push(id);
    else starters.push(id);
  }
  const active = [...required,...starters,...fixed];
  const gaps = Object.keys(roles).filter(role=>!people.some(p=>active.includes(p.id) &&
    p.entries.some(e=>e.role===role && e.facet!=='转职补位')));
  return { required, waves, fixed, limit, fields, joining, starters, overflow, unavailable, reserve, active, gaps,
    free:limit===null ? null : limit-required.length-starters.length };
}
