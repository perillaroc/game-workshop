import { sectionId } from './octopath-source.mjs';

const components = '../../../../../../components/octopath/';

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
function heading({ level, number, title, aliases = [] }) {
  const ids = [sectionId(number), ...(legacy[number] ?? []), ...aliases];
  return bookmarks(ids).join('\n') + '\n\n' + '#'.repeat(level - 2) + ' ' + number + '　' + title;
}

const localText = (part, page) => part.markdown.replaceAll('](' + page + '#', '](#');
const rendered = (part, text) => heading(part) + '\n\n' + text;
const bookmarks = ids => [...new Set(ids)].map(id => '<a id="' + id + '"></a>');

export function samplePages(data) {
  const stage = data.stages.find(s => s.number === '1.2');
  const stia = data.companions.find(c => c.number === '5.1');
  const pages = new Map();
  if (stage) {
    const intro = data.sections[stage.number];
    const text = localText(intro, stage.href);
    const recruitment = text.split('\n').filter(line => !line.startsWith('- **本节选队**')).join('\n').trim();
    const parts = Object.values(data.sections).filter(s => s.stage === stage.number && s.number !== stage.number);
    const body = parts.map(part => {
      let text = localText(part, stage.href);
      if (part.type === 'formation') {
        const formation = data.formations.find(f => f.number === part.number);
        const fold = part === parts[0] ? '\n\n<details class="manual-fold">\n<summary>招募条件与开局职业</summary>\n\n' + recruitment + '\n\n</details>' : '';
        text = text.replace(/^\*\*（1）适用情况与开战站位\*\*[^\n]+/m, '')
          .replace(/^\|\s*开战站位\s*\|[^\n]*(?:\n\|[^\n]*){3}/m, '<Formation id="' + formation.id + '" />\n\n**适用情况**　' + formation.condition.replaceAll('](' + stage.href + '#', '](#') + fold).trim();
      }
      return rendered(part, text);
    });
    pages.set(stage.href, [frontmatter(stage.title, '六到八人配队', '初始三城跑完后，按已招募的同伴选阵容。先排四列站位，再决定谁负责治疗、谁传 BP。', '按进度配队', stage.number, 30),
      "import Formation from '" + components + "Formation.astro';", "import FormationNavigation from '" + components + "FormationNavigation.astro';",
      ...bookmarks(intro.aliases ?? []), '<FormationNavigation stage="' + stage.number + '" />', ...body].join('\n\n') + '\n');
  }
  if (stia) {
    const page = stia.href.split('#')[0];
    const body = Object.values(stia.training).map(number => {
      const part = data.sections[number];
      let text = localText(part, page);
      if (number === stia.training.joining) {
        const lines = text.split('\n').filter(l => !/^- \*\*(?:上场时机|第一笔 JP)\*\*/.test(l));
        const early = stia.available.match(/\[([^\]]+)\]\(([^)]+)\)/);
        const earlyLink = early ? '<a href="' + early[2] + '">' + early[1] + '</a>' : '';
        text = ['<dl class="manual-decisions not-content">',
          '<div><dt>上场时机</dt><dd><p>' + stia.when + '</p>' + earlyLink + '</dd></div>',
          '<div><dt>第一笔 JP</dt><dd><p>' + stia.firstJP + '</p><a href="#' + sectionId(stia.training.battleSkills) + '">查看战斗技能</a></dd></div>',
          '</dl>', '', '<CharacterParties memberId="' + stia.identity + '" />', '', lines.join('\n').trim()].join('\n');
      }
      if (number === stia.training.battleSkills && stia.format === 'list') {
        const cards = stia.skills.map(skill => '<details' + (skill.effect.includes('核心优先项') ? ' open' : '') +
          '>\n<summary>' + skill.name + (skill.sp === null ? '' : '<span>' + skill.cost + '</span>') +
          '</summary>\n\n' + skill.effect + '\n\n</details>');
        text = [stia.notes, '<div class="manual-skills">', ...cards, '</div>'].join('\n\n');
      }
      return rendered(part, text);
    });
    pages.set(page, [frontmatter(stia.name, stia.name, '序章后加入家乡队伍。前排负责急救与 BP 补给，学会「黄金绿叶」后可在后排保护同列队友。', '同伴培养手册', stia.number, 20, stia.name),
      "import CharacterParties from '" + components + "CharacterParties.astro';",
      ...bookmarks(['chapter_C02', ...(data.sections[stia.number].aliases ?? [])]), ...body].join('\n\n') + '\n');
  }
  return pages;
}
