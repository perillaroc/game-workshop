import type { APIRoute } from 'astro';
import { school } from '../../../../lib/field-guides';
import { dossier } from '../../../../lib/houses-compare.mjs';
import { roleRoster } from '../../../../lib/houses-roles.mjs';
import { missions } from '../../../../lib/houses-team.mjs';

export function getStaticPaths() {
  if (!school) return [];
  const records = school.recruitment.profiles.map(p => ({
    params:{ id:p.id }, props:{ record:dossier(school,p) },
  }));
  const calendar=school.recruitment.calendar.map(({id,title,kind,paid,ranges,verify,action})=>({id,title,kind,paid,ranges,verify,action}));
  return [...records,{params:{id:'roster'},props:{record:roleRoster(school)}},
    {params:{id:'events'},props:{record:{calendar,book:missions(school)}}}];
}

export const GET: APIRoute = ({ props }) => Response.json(props.record);
