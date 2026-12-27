import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import catalog from '../../../../data/fli/tables.json';
import { asTsv } from '../../../../lib/fli/shared.mjs';

export function getStaticPaths() {
  return catalog.tables.map(({code}) => ({params:{table:code + '.tsv'}, props:{code}}));
}

export const GET: APIRoute = ({props}) => {
  const data = JSON.parse(readFileSync('public/guides/fli/data/' + props.code + '.json','utf8'));
  return new Response(asTsv([data.hd, ...data.rows]), {headers:{'Content-Type':'text/tab-separated-values;charset=utf-8'}});
};
