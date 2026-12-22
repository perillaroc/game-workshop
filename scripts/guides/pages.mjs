import { stringify } from 'yaml';
import { digest } from './files.mjs';

export function pageModel(book, entry, component, group, data) {
  const route = book.index[entry].url.split('#')[0].slice(book.site.guide.length);
  const page = book.pages[route];
  if (!page?.managed || page.entry !== entry) book.fail(page?.line ?? 1, '页面未登记 ' + entry);
  const { meta, line } = page;
  const src = '../'.repeat(4 + route.split('/').length - 1);
  const header = { ...meta, handbook: { title: meta.title, section: group, anchor: entry, descriptionInBody: true } };
  if (component === 'Person' && book.site.key === 'houses') {
    header.title = header.handbook.title = data.name + ' · 培养路线';
    header.description = data.builds.intro;
  }
  const shared = component === 'Orders' ? ' calendar={book.panels.recruitment.calendar}' : '';
  const text = [
    '---', '# 由原稿生成，编辑方法见 README。', stringify(header).trimEnd(), '---', '',
    `import Reader from '${src}components/guides/Reader.astro';`,
    `import Panel from '${src}components/guides/${component}.astro';`,
    `import book from '${src}data/${book.site.key}-guide.json';`, '',
    `<Reader game="${book.site.key}" line={${line}} version={book.version}>`,
    `  <Panel data={book.panels['${entry}']}${shared} />`, '</Reader>', '',
    '<details class="guide-original">', '<summary>完整原文、数据表与出处</summary>', '',
    // GFM treats an unseparated source paragraph as a new table row.
    page.body.replace(/^(\|[^\n]*\|)\n(?=[^\n|])/gm, '$1\n\n'), '', '</details>', '',
  ].join('\n');
  return { entry, from: page.from, to: page.to, route, text, sha256LF: digest(text), data };
}

export function snapshot(book, models) {
  const managedPages = models.map(({ data, ...p }) => p);
  const panels = Object.fromEntries(models.map(m => [m.entry, m.data]));
  return { id: book.site.id, version: book.site.key === 'sky' ? '第 10 版' : '完整版',
    sha256LF: book.sha256LF, managedPages, panels };
}
