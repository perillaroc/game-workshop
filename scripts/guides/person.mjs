import { slug } from 'github-slugger';
import { brief, extractLinks } from './house-text.mjs';
import { labels, war } from './academy.mjs';
import { pageModel } from './pages.mjs';

export function personPages(book, actors, skills, dedue) {
  return actors.map(actor => {
    const { id, name, group, route, recruit, paid } = actor;
    const [head, ...sections] = book.pages[route].sections;
    const [train, stats] = head.tables;
    const mode = ['edelgard','constance'].includes(id) ? 'paths'
      : ['bernadetta','dorothea'].includes(id) ? 'pair' : 'normal';
    if (train.header.length !== (mode === 'normal' ? 2 : 3) || stats.rows.length !== 2 ||
      stats.header.length !== 10 || !stats.rows[1].cells[0].includes('%')) book.fail(head.line, '训练或成长表结构异常 ' + id);
    const profile = head.lines.filter(l => !l.raw.startsWith('|'));
    const personal = profile.find(l => l.raw.startsWith('**个人特技'));
    if (!personal) book.fail(head.line, '个人特技缺失 ' + name);
    const lessons = sections.map(s => ({ line: s.line, title:s.title, href:'#' + slug(s.title) }));
    const states = Object.entries(war).map(([route, label], i) => ({ route, label, value:recruit.cells[i + 1] }));
    const school = Object.entries(labels).find(([, label]) => group.startsWith(label))?.[0];
    const refs = profile.map(l => extractLinks(book, l.raw));
    const links = [...new Map(refs.flatMap(p => p.links).map(l => [l.url,l])).values()];
    const data = {
      id, name, group, paid, mode, school, builds:book.builds?.[id], states, lessons, guide:book.site.guide, direction:actor.direction,
      status:refs[0].text, exception:brief(recruit.cells[5]), trait:refs[profile.indexOf(personal)].text, links,
      notes:refs.filter((p,i) => i && p.text && profile[i] !== personal).map(p => p.text),
      train:{ line:train.line, header:train.header, rows:train.rows.map(r => r.cells.map(brief)) },
      stats:stats.header.slice(1).map((label, i) => ({
        label, initial:stats.rows[0].cells[i + 1], growth:stats.rows[1].cells[i + 1] + '%',
      })),
      learned:skills.people.find(p => p.id === id), dedue:id === 'dedue' ? dedue : null,
    };
    return pageModel(book, id, 'Person', group, data);
  });
}
