export const brief = text => text.replace(/\[[^\]]*\]\(https?:\/\/[^)]+\)/g, '').replace(/[\s·]+$/, '')
  .replace(/\[([^\]]+)\]\(#[^)]+\)/g, '$1').replaceAll('**', '');
export const tablesFor = (book, route) => book.pages[route].sections.flatMap(s => s.tables);

/** @returns {{ trigger:string, members:string[], text:string, line:number }[]} */
