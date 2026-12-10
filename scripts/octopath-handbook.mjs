import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const guide = '/games/octopath-traveler-0/guide/';
const team = 'teams/six-to-eight/';
const character = 'characters/c02/';
const components = '../../../../../../components/octopath/';
const wiki = /\[\[#([^\]|\n]+?)(?:\\?\|([^\]\n]+))?\]\]/g;
const sectionId = number => 'section-' + number.replaceAll('.', '-');
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

function required(value, context) {
  if (value === undefined || value === null || value === '') throw new Error('歧路旅人0 原稿缺少' + context);
  return value;
}

function chapter(source, number) {
  const start = source.search(new RegExp('^### ' + number.replaceAll('.', '\\.') + '\\s', 'm'));
  if (start < 0) throw new Error('找不到章节 ' + number);
  return source.slice(start).split(/\n(?=#{1,3} )/, 1)[0].trimEnd();
}

function sections(text) {
  return text.split(/\n(?=#{4,5} )/).map(block => {
    const [line, ...body] = block.split('\n');
    const [, level, number, title] = required(line.match(/^(#{3,5}) (\d+(?:\.\d+)+)\s+(.+)$/), '带编号的标题 ' + line);
    return { level: level.length, number, title, body: body.join('\n').trim() };
  });
}

// Stable links also cover published chapters outside the pilot, including named equipment and skill entries.
function linkIndex(directory, pilot) {
  const routes = new Map();
  for (const entry of readdirSync(directory, { recursive: true })) {
    const file = entry.replaceAll('\\', '/');
    if (!/\.mdx?$/.test(file)) continue;
    const route = file.replace(/(?:\/index)?\.mdx?$/, '/');
    if (route === team || route === character) continue;
    for (const [, id] of read(path.join(directory, file)).matchAll(/<a id="([^"]+)"><\/a>/g)) routes.set(id, route);
  }
  for (const [route, parts] of pilot) {
    for (const part of parts) routes.set(sectionId(part.number), route);
  }
  return target => {
    const number = /^(\d+(?:\.\d+)+)(?=\s|$)/.exec(target)?.[1];
    const id = target.startsWith('^') ? target.slice(1)
      : number ? sectionId(number) : 'section-' + target.trim().toLowerCase().replace(/\s+/g, '-');
    return { id, path: guide + required(routes.get(id), '站内目标「' + target + '」') };
  };
}

function links(text, resolve) {
  return Array.from(text.matchAll(wiki), ([, target, alias]) => ({
    ...resolve(target), label: alias ?? target, target,
  }));
}

function toMarkdown(text, route, resolve) {
  return text.replace(wiki, (_, target, alias) => {
    const link = resolve(target);
    const href = (link.path === guide + route ? '' : link.path) + '#' + encodeURIComponent(link.id);
    return '[' + (alias ?? target) + '](' + href + ')';
  });
}

function frontmatter(title, subtitle, description, section, number, order, label) {
  return [
    '---', '# 本文由攻略原稿生成。编辑方式见仓库 README。', 'title: ' + JSON.stringify(number + '　' + title),
    'description: ' + JSON.stringify(description), 'gameId: octopath-traveler-0', 'handbook:',
    '  title: ' + JSON.stringify(subtitle), '  section: ' + section, '  anchor: ' + sectionId(number),
    'draft: false', 'sidebar:', '  order: ' + order, ...(label ? ['  label: ' + JSON.stringify(label)] : []), '---',
  ].join('\n');
}

// Retain existing bookmarks when a chapter is reimported, independently of heading text.
const legacy = {
  '1.2.2.1': ['chapter_P08'], '1.2.3': ['chapter_T_E_A'],
  '1.2.3.1': ['chapter_P01'], '1.2.3.2': ['chapter_P02'], '1.2.3.3': ['chapter_P03'], '1.2.3.4': ['chapter_P04'],
  '5.1.1': ['section_C02_01', 'section_C02_02', 'section_C02_05', 'section_C02_11'],
  '5.1.2': ['section_C02_07', 'section_C02_08'], '5.1.3': ['section_C02_03'],
  '5.1.4': ['section_C02_04'], '5.1.5': ['section_C02_06'], '5.1.6': ['section_C02_09', 'section_C02_10'],
};
function heading({ level, number, title }) {
  const ids = [sectionId(number), ...(legacy[number] ?? [])];
  return ids.map(id => '<a id="' + id + '"></a>').join('\n') + '\n\n' + '#'.repeat(level - 2) + ' ' + number + '　' + title;
}

function formation(table, number, resolve) {
  const cells = row => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim());
  const [header, border, front, back] = table.split('\n').map(cells);
  if (header.join('/') !== '开战站位/第一列/第二列/第三列/第四列' || border?.length !== 5 ||
      front?.length !== 5 || front[0] !== '前排' || back?.length !== 5 || back[0] !== '后排') {
    throw new Error(number + ' 的开战站位需要前后两排、四列搭档');
  }
  const occupants = new Set();
  function member(cell) {
    if (cell === '空' || cell === '空位') return null;
    const [match] = cell.matchAll(wiki);
    if (match?.[0] !== cell) throw new Error(number + ' 的站位需要一个职业或同伴链接：' + cell);
    const [, target, label] = match;
    const link = resolve(target);
    if (!/^section-(4|5)-\d+$/.test(link.id) || occupants.has(link.id)) {
      throw new Error(number + ' 的站位需要唯一的职业或同伴链接：' + cell);
    }
    occupants.add(link.id);
    return { name: label ?? target, href: link.path + '#' + link.id };
  }
  return front.slice(1).map((cell, i) => [member(cell), member(back[i + 1])]);
}

function teamPage(parts, resolve) {
  const [intro, ...rest] = parts;
  const choose = required(intro.body.split('\n').find(line => line.startsWith('- **本节选队**')), '本节选队');
  const choices = links(choose, resolve);
  const formations = [];
  const body = rest.map(part => {
    let text = part.body;
    if (part.level === 4) {
      const id = sectionId(part.number);
      const choice = required(choices.find(item => item.id === id), part.number + ' 选队入口');
      const table = required(text.match(/^\| *开战站位 *\|[^\n]*\n(?:\|[^\n]*\n){2}\|[^\n]*/m), part.number + ' 开战站位表')[0];
      const columns = formation(table, part.number, resolve);
      const details = rest.filter(child => child.number.startsWith(part.number + '.') && child.title.startsWith('搭档详解'));
      const pairGuides = columns.map(([front, back]) => {
        if (!front || !back) return null;
        const detail = details.find(child => {
          const names = child.title.match(/^搭档详解\s+(.+?)／(.+?)[：:]/)?.slice(1);
          return names?.includes(front.name) && names.includes(back.name);
        });
        return detail ? sectionId(detail.number) : null;
      });
      formations.push({ id, label: choice.label.replace(/^\d+(?:\.\d+)+\s*/, ''), columns, pairGuides });
      const condition = required(text.match(/^\*\*（1）适用情况与开战站位\*\*\s*([^\n]+)/m), part.number + ' 开战条件');
      const board = '<Formation id="' + id + '" />';
      const recruitment = part === rest[0] ? '\n\n<details class="manual-fold">\n<summary>招募条件与开局职业</summary>\n\n' +
        intro.body.replace(choose, '').trim() + '\n\n</details>' : '';
      text = text.replace(condition[0], '').replace(table, board + '\n\n**适用情况**　' + condition[1] + recruitment).trim();
    }
    return heading(part) + '\n\n' + toMarkdown(text, team, resolve);
  });
  if (formations.length !== choices.length) throw new Error('选队入口与开战站位表不对应');
  return {
    formations,
    mdx: [frontmatter(intro.title, '六到八人配队', '初始三城跑完后，按已招募的同伴选阵容。先排四列站位，再决定谁负责治疗、谁传 BP。', '按进度配队', intro.number, 30),
      "import Formation from '" + components + "Formation.astro';",
      "import FormationNavigation from '" + components + "FormationNavigation.astro';",
      '<FormationNavigation />', ...body].join('\n\n') + '\n',
  };
}

function characterPage(parts, resolve) {
  const [intro, ...rest] = parts;
  const body = rest.map(part => {
    let text = toMarkdown(part.body, character, resolve);
    if (part.number === '5.1.1') {
      const lines = text.split('\n');
      function decision(label) {
        const prefix = '- **' + label + '**';
        const line = required(lines.find(item => item.startsWith(prefix)), label);
        lines.splice(lines.indexOf(line), 1);
        return line.slice(prefix.length).trim();
      }
      const when = decision('上场时机');
      const first = decision('第一笔 JP');
      const available = part.body.split('\n').find(line => line.startsWith('**可用队伍**'));
      const early = available && links(available, resolve)[0];
      const earlyLink = early ? '<a href="' + early.path + '#' + early.id + '">' + early.label + '</a>' : '';
      text = [
        '<dl class="manual-decisions not-content">',
        '<div><dt>上场时机</dt><dd><p>' + when + '</p>' + earlyLink + '</dd></div>',
        '<div><dt>第一笔 JP</dt><dd><p>' + first + '</p><a href="#section-5-1-3">查看战斗技能</a></dd></div>',
        '</dl>', '', '<CharacterParties memberId="' + sectionId(intro.number) + '" />', '', lines.join('\n').trim(),
      ].join('\n');
    }
    if (part.number === '5.1.3') {
      const blocks = text.split(/\n(?=- \*\*)/);
      const introText = blocks.shift().trim();
      const skills = blocks.map(block => {
        const [, name, cost, description] = required(block.trim().match(/^- \*\*(.+?)(?:[：:]([^*]+))?\*\*[。.]?\s*([\s\S]+)$/), '战技条目');
        const open = description.includes('核心优先项') ? ' open' : '';
        return '<details' + open + '>\n<summary>' + name + (cost ? '<span>' + cost.trim() + '</span>' : '') +
          '</summary>\n\n' + description + '\n\n</details>';
      });
      text = [introText, '<div class="manual-skills">', ...skills, '</div>'].join('\n\n');
    }
    return heading(part) + '\n\n' + text;
  });
  return [frontmatter(intro.title, intro.title, '序章后加入家乡队伍。前排负责急救与 BP 补给，学会「黄金绿叶」后可在后排保护同列队友。', '同伴培养手册', intro.number, 20, intro.title),
    "import CharacterParties from '" + components + "CharacterParties.astro';", '<a id="chapter_C02"></a>', ...body].join('\n\n') + '\n';
}

export function syncOctopathHandbook() {
  const directory = path.join(root, 'src/content/docs', guide.slice(1));
  if (!existsSync(directory)) return; // The fixture catalog has its own games.
  const sourceFile = process.env.OCTOPATH_GUIDE_SOURCE ?? path.resolve(root, '../../games/Octopath Traveler 0/歧路旅人0 角色培养与队伍攻略.md');
  if (!process.env.OCTOPATH_GUIDE_SOURCE && !existsSync(sourceFile)) return; // Standalone checkout uses the versioned import.
  const source = read(sourceFile);
  const teams = sections(chapter(source, '1.2'));
  const stia = sections(chapter(source, '5.1'));
  const resolve = linkIndex(directory, [[team, teams], [character, stia]]);
  const progress = required(source.match(/\^party-progress[ \t]*\n\s*(\|[^\n]*(?:\n\|[^\n]*)*)/), '存档进度表')[1];
  const stages = links(progress, resolve).map(({ target, label, path }) => {
    const [, number, name] = required(label.match(/^(\d+\.\d+)\s+(.+)/), '进度名称 ' + label);
    return { number, name, title: target.slice(number.length).trim(), href: path };
  });
  if (!stages.length || new Set(stages.map(s => s.href)).size !== stages.length) throw new Error('存档进度表为空或有重复入口');
  const edition = required(source.match(/^(.+?版)\s*·/m), '版本')[1];
  const { formations, mdx } = teamPage(teams, resolve);
  const files = [
    [path.join(directory, 'teams/six-to-eight.mdx'), mdx],
    [path.join(directory, 'characters/c02.mdx'), characterPage(stia, resolve)],
    [path.join(root, 'src/data/octopath-handbook.json'), JSON.stringify({ edition, stages, formations }, null, 2) + '\n'],
  ];
  for (const [file, content] of files) {
    if (existsSync(file) && read(file) === content) continue;
    mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.' + randomUUID() + '.tmp';
    writeFileSync(tmp, content);
    renameSync(tmp, file);
  }
  return path.resolve(sourceFile);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) syncOctopathHandbook();
