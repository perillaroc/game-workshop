import { sectionId } from './octopath-source.mjs';

const components = '../../../../../../components/octopath/';

function frontmatter(title, subtitle, description, section, number, order, { label, hideToc } = {}) {
  return [
    '---', '# 本文由攻略原稿生成。编辑方式见仓库 README。', 'title: ' + JSON.stringify(number + '　' + title),
    'description: ' + JSON.stringify(description), 'gameId: octopath-traveler-0', 'handbook:',
    '  title: ' + JSON.stringify(subtitle), '  section: ' + section, '  anchor: ' + sectionId(number),
    'draft: false', ...(hideToc ? ['tableOfContents: false'] : []), 'sidebar:', '  order: ' + order, ...(label ? ['  label: ' + JSON.stringify(label)] : []), '---',
  ].join('\n');
}

// Retain existing bookmarks when a chapter is reimported, independently of heading text.
const legacy = {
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

function fold(label, content) {
  return content ? '<details class="stage-fold">\n<summary>' + label + '</summary>\n\n' + content + '\n\n</details>' : '';
}

function stagePage(data, stage, order, byHref) {
  const intro = data.sections[stage.number];
  const parts = Object.values(data.sections).filter(part => part.stage === stage.number);
  const local = text => text.replaceAll('](' + stage.href + '#', '](#');
  function references(part, type, hrefs) {
    const children = parts.filter(s => s.parent === part.number && s.type === type);
    const related = hrefs.filter(href => !children.some(s => s.href === href)).map(href => {
      const target = byHref.get(href);
      return '- [' + target.number + '　' + target.title + '](' + href + ')';
    });
    return [related.join('\n'), ...children.map(child => rendered(child, localText(child, stage.href)))].filter(Boolean).join('\n\n');
  }
  const panels = parts.filter(p => p.parent === stage.number).map(part => {
    const content = [heading(part)];
    if (part.type === 'note') {
      content.push(fold('展开剧情说明（含剧透）', localText(part, stage.href)));
    } else {
      const f = data.formations.find(f => f.number === part.number);
      // The first source block can include recruitment advice in addition to the condition and board.
      const preparation = part.markdown.split(/^\*\*（2）技能、装备与精粹\*\*/m)[0]
        .replace(/^\*\*（1）适用情况与开战站位\*\*[^\n]*/m, '')
        .replace(/^\|\s*开战站位\s*\|[^\n]*(?:\n\|[^\n]*){3}/m, '').trim();
      content.push('<div class="stage-condition">\n<strong>适用情况</strong>\n\n' + local(f.condition) + '\n\n</div>',
        '<Formation id="' + f.id + '" />',
        '<div class="stage-tactics">\n<strong>回合安排与破防</strong>\n\n' + local(f.inBattle) + '\n\n</div>',
        fold('招募与开战准备', local(preparation)), fold('技能、装备与精粹', local(f.equipment)),
        fold('替补与拆列', local(f.adjustments)),
        fold('搭档详解', references(part, 'pair-guide', f.details)),
        fold('逐人配装', references(part, 'loadout', f.loadouts)));
    }
    return '<section data-stage-panel="' + part.number + '">\n\n' + content.filter(Boolean).join('\n\n') + '\n\n</section>';
  });
  const contextLabel = stage.name.includes('剧透') ? '本阶段进度说明（含剧透）' : '本阶段进度与招募条件';
  return [frontmatter(stage.title, stage.name, stage.title, '按进度配队', stage.number, order, { hideToc: true }),
    "import Formation from '" + components + "Formation.astro';",
    "import FormationNavigation from '" + components + "FormationNavigation.astro';",
    ...bookmarks(intro.aliases ?? []), '<FormationNavigation stage="' + stage.number + '">',
    fold(contextLabel, localText(intro, stage.href)), ...panels, '</FormationNavigation>'].join('\n\n').replace(/ {2,}\n/g, '<br />\n') + '\n';
}

export function handbookPages(data) {
  const stia = data.companions.find(c => c.number === '5.1');
  const pages = new Map();
  const byHref = new Map(Object.values(data.sections).map(part => [part.href, part]));
  data.stages.forEach((stage, i) => pages.set(stage.href, stagePage(data, stage, (i + 2) * 10, byHref)));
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
    pages.set(page, [frontmatter(stia.name, stia.name, '序章后加入家乡队伍。前排负责急救与 BP 补给，学会「黄金绿叶」后可在后排保护同列队友。', '同伴培养手册', stia.number, 20, { label: stia.name }),
      "import CharacterParties from '" + components + "CharacterParties.astro';",
      ...bookmarks(['chapter_C02', ...(data.sections[stia.number].aliases ?? [])]), ...body].join('\n\n') + '\n');
  }
  return pages;
}
