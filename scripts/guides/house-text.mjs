export const brief = text => text.replace(/\[[^\]]*\]\(https?:\/\/(?:[^()\s]|\([^()\s]*\))+\)/g, '')
  .replace(/\[([^\]]+)\]\(#[^)]+\)/g, '$1').replaceAll('**', '')
  .replace(/(?:\s*·\s*){2,}/g, ' · ').replace(/[\s·]+$/, '').replace(/([。！？])\s*·\s*/g, '$1');
export const tablesFor = (book, route) => book.pages[route].sections.flatMap(s => s.tables);

export function sourceLinks(book, line, raw) {
  const sources = [...raw.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)].map(([,label,href])=>({label,href}));
  if (sources.length<2 || sources.map(s=>'['+s.label+']('+s.href+')').join(' · ')!==raw) {
    book.fail(line,'请核对两项以上的资料来源');
  }
  return sources;
}

// Store handbook references as real links alongside the short reading text.
export function extractLinks(book, raw) {
  const links = [...raw.matchAll(/\[([^\]]+)\]\(#([^)]+)\)/g)].map(([, label, id]) => ({ label, url: book.anchors[id] }));
  return { text: brief(raw.replace(/\[[^\]]+\]\(#[^)]+\)/g, '')), links };
}
