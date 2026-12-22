import type { APIRoute } from 'astro';
import { school } from '../../../../lib/field-guides';
import { dossier } from '../../../../lib/houses-compare.mjs';
import { roleRoster } from '../../../../lib/houses-roles.mjs';

export function getStaticPaths() {
  if (!school) return [];
  const records = school.recruitment.profiles.map(p => ({
    params:{ id:p.id }, props:{ record:dossier(school,p) },
  }));
  return [...records,{params:{id:'roster'},props:{record:roleRoster(school)}}];
}

export const GET: APIRoute = ({ props }) => Response.json(props.record);
