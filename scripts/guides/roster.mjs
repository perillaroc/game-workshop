// Chapter 1 links identify a person. The position within a table is never an identity.
export function people(book) {
  const fail = book.fail;
  const groups = ['black-eagles', 'blue-lions', 'golden-deer', 'church', 'ashen-wolves'];
  const actors = {};
  const directory = book.index.characters.tables[0];
  for (const { line, cells: [label, list] } of directory.rows) {
    const [group, count] = label.split(' · ');
    const links = [...list.matchAll(/\[([\d.]+)　([^\]]+)\]\(#([^)]+)\)/g)];
    if (!links.length || links.length !== parseInt(count)) fail(line, '名册人数不符 ' + group);
    for (const [, number, name, id] of links) {
      const folder = groups[Number(number.split('.')[0]) - 4];
      const route = folder + '/' + id + '/';
      const p = book.pages[route];
      if (!p || p.entry !== id || p.meta.sidebar.label !== name ||
        !p.meta.title.startsWith(number + '　' + name) || actors[id]) fail(line, '重复或错链 ' + name + ' #' + id);
      const paid = group === '扩展票';
      if (folder === 'ashen-wolves' && (paid === (id === 'jeritza') || !paid && group !== '免费更新')) fail(line, '版本分组错误 ' + name);
      actors[id] = { id, name, number, group, folder, paid, line, route, url: book.anchors[id],
        direction: p.meta.title.split('｜').slice(1).join('｜').replace('剑圣', '刀剑将领（剑圣）') };
    }
  }
  const rows = Object.values(actors);
  for (const [i, folder] of groups.entries()) {
    if (rows.filter(r => r.folder === folder).length !== [8,8,8,10,6][i]) fail(directory.line, '目录缺人 ' + folder);
  }
  for (const [field, route] of [['recruit','reference/recruitment/'], ['learn','reference/learnsets/']]) {
    const tables = book.pages[route].sections.flatMap(s => s.tables).slice(0, groups.length);
    for (const [i, table] of tables.entries()) {
      for (const row of table.rows) {
        const [, name, id] = row.cells[0].match(/^\[([^\]]+)\]\(#([^)]+)\)$/) ?? [];
        const actor = actors[id];
        if (!actor || actor.folder !== groups[i] || actor.name !== name || actor[field]) fail(row.line, '人物表重复或错链 ' + row.cells[0]);
        actor[field] = row;
      }
      const missing = rows.find(r => r.folder === groups[i] && !r[field]);
      if (missing) fail(table.line, '人物表漏列 ' + missing.name);
    }
  }
  return rows;
}
