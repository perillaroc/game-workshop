import lookup from '../../data/fortunes/lookup.json';
import catalog from '../../data/fortunes/catalog.json';
import { home, isTitle, normalize, title } from './paths';

export type QueryItem = { title: string; summary: string; url: string; id: string };
export function query(term: string): QueryItem[] {
  const trimmed = term.trim().slice(0, 100).normalize('NFKC').replace(/(\d)\s+(?=[号號])/g, '$1');
  if (isTitle(trimmed)) return [{ id: 'home', title, summary: '含扩充票 · 四线行动、人物培养与招募条件', url: home }];
  const tokens = trimmed.split(/\s+/u).filter(t => !isTitle(t)).map(normalize).filter(Boolean);
  if (!tokens.length) return [];
  const exact = tokens.join('');
  const ranked = catalog.flatMap(page => {
    const label = normalize(page.title);
    const words = page.keywords.map(normalize);
    const searchable = [label, ...words];
    if (!tokens.every(token => searchable.some(text => {
      // Numeric suffixes must match the whole weapon number.
      if (/^\d+号/.test(token)) return text.split(/(?<!\d)(?=\d)/).some(part => part.startsWith(token));
      return text.includes(token);
    }))) return [];
    const pts = tokens.map(token => (words.includes(token) ? 5 : 0) + (label.includes(token) ? 4 : 0)
      + (label.startsWith(token) ? 2 : 0)).reduce((a, b) => a + b, 0);
    const match = page.milestones.filter(m => tokens.includes(normalize(m.name)));
    const summary = match.length ? match.map(m => m.level + ' 习得' + m.name).join('，') + '。' + page.summary : page.summary;
    const row = page.group === 'reference' && lookup.find(([kind, name]) =>
      kind === page.id && tokens.join('') === normalize(name));
    const url = row ? page.url + '?find=' + encodeURIComponent(row[1]) + '#records' : page.url;
    return [{ score: pts + Number(page.group === 'people') * 2 + match.length * 3, page: { ...page, summary, url } }];
  });
  const direct = lookup.find(([kind,name])=>['classes','armory','mounts','dungeons','materials','quests','paralogues','battalions','graces','boons'].includes(kind) && normalize(name)===exact);
  const place = lookup.find(([k,n]) => k==='atlas' && normalize(n)===exact);
  if (!direct && place && !ranked.some(x=>x.page.group==='people')) {
    const atlas = find('atlas');
    return [{id:'atlas',title:place[1]+' · 地点与委托',summary:place[2],url:atlas.url+'?find='+encodeURIComponent(place[1])+'#records'}, ...ranked.filter(x=>x.page.id!=='atlas').map(x=>x.page)];
  }
  if (direct && !/试作品/.test(exact)) {
    const [kind,name]=direct, target = find(kind);
    const rest = ranked.filter(r=>r.page.id!==kind).sort((a,b)=>b.score-a.score || a.page.order-b.page.order);
    return [{id:kind, title:/[?？]|哪里|何处|怎么|如何|是否|哪位/.test(name)?target.title:name+' · '+target.title, summary:target.summary,
      url:target.url+'?find='+encodeURIComponent(name)+'#records'}, ...rest.map(x => x.page)];
  }
  if (!ranked.length) {
    const unique = new Map<string, QueryItem>();
    for (const [kind, name, other, scope] of lookup) {
      const target = catalog.find(p => p.id === kind);
      if (!target || unique.has(name) || !tokens.every(t => normalize(name + ' ' + other).includes(t))) continue;
      unique.set(name, {
        title: /[?？]|哪里|何处|怎么|如何|是否|哪位/.test(name) ? target.title : name + ' · ' + target.title,
        summary: kind === 'roster' ? other + ' · 查阅本线与他线加入记录' : target.summary,
        url: target.url + '?find=' + encodeURIComponent(name) + (scope && tokens.some(t=>/^(凯伊|迪托利希|赛奥朵拉|蕾达|救世)篇?$/.test(t)) ? '&line=' + scope : '') + '#records', id: target.id,
      });
    }
    return [...unique.values()];
  }
  return ranked.sort((a, b) => b.score - a.score || a.page.order - b.page.order).map(x => x.page);
}

const learnable = new Set(catalog.flatMap(p => p.milestones.map(m => normalize(m.name))));
export function isBuildQuery(term: string) {
  const words = term.trim().split(/\s+/u).map(normalize);
  return /^(试作品)?\d+号/.test(normalize(term)) || words.length > 1 && words.some(word => learnable.has(word) || word === '枪骑');
}

export const pages = catalog;
export const find = (id: string) => {
  const page = catalog.find(p => p.id === id);
  if (!page) throw new Error('攻略未登记 ' + id);
  return page;
};
export const link = (id: string) => find(id).url;
