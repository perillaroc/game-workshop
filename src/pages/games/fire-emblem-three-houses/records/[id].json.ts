import type { APIRoute } from 'astro';
import { school } from '../../../../lib/field-guides';
import { dossier } from '../../../../lib/houses-compare.mjs';

export function getStaticPaths() {
  if (!school) return [];
  return school.recruitment.profiles.map(p => ({
    params:{ id:p.id }, props:{ record:dossier(school,p) },
  }));
}

export const GET: APIRoute = ({ props }) => Response.json(props.record);
