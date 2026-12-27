import { sectionId } from './octopath-source.mjs';
import { slug } from 'github-slugger';

const components = '../../../../../../components/octopath/';

// Keep manuscript section numbers and bookmarks stable when shortening an online label.
const labels = new Map([
  ['序章后只有两三人，第四列先让谁上场', '序章后补齐四列的入队顺序'],
  ['初始三城跑完，先补整排治疗还是 BP', '初始三城后的整排治疗与 BP 补给'],
  ['临时剑手离队时换谁', '临时剑手离队后的接替人选'],
  ['授予一切之人第 1～4 章，谁加入就换哪一列', '授予一切之人第 1～4 章的入队与换列'],
  ['通关后怎样补另一结局，怎样打祖龙', '通关后的另一结局与祖龙打法'],
  ['入队先做什么', '入队起步与上场条件'],
  ['同列怎样轮换', '同列轮换'],
  ['已招到谁', '已招募成员'],
  ['哪一列行动', '行动列'],
  ['如何安排', '行动安排'],
  ['一把强弓给谁', '首把强弓的分配'],
  ['第三列随剧情换谁', '第三列的剧情换人'],
  ['追击什么时候生效', '追击生效条件'],
  ['祖龙选哪队', '祖龙队伍选择'],
  ['首破怎么赶上', '首次破防的准备'],
  ['唯一装备怎么分', '唯一装备分配'],
  ['第一份给谁', '首份精粹去向'],
  ['本场给谁', '本场分配'],
  ['后步箭怎样把前排交还给他', '后步箭与前排交接'],
  ['利夏尔与雷梅怎样轮换', '利夏尔与雷梅的轮换'],
  ['剑由谁接', '强剑交接'],
  ['同期怎么选', '同期人选'],
  ['两人怎样分列', '两人分列示例'],
]);
function readerLabels(text) {
  return text.split('\n').map(line => {
    if (line.startsWith('<a id=')) return line;
    for (const [from, to] of labels) line = line.replaceAll(from, to);
    return line;
  }).join('\n');
}

function frontmatter(title, subtitle, description, section, number, order, { label, hideToc, descriptionInBody } = {}) {
  return [
    '---', '# 本文由攻略原稿生成。编辑方式见仓库 README。', 'title: ' + JSON.stringify(number + '　' + title),
    'description: ' + JSON.stringify(description), 'gameId: octopath-traveler-0', 'handbook:',
    '  title: ' + JSON.stringify(subtitle), '  section: ' + section, '  anchor: ' + sectionId(number),
    ...(descriptionInBody ? ['  descriptionInBody: true'] : []),
    'draft: false', ...(hideToc ? ['tableOfContents: false'] : []), 'sidebar:', '  order: ' + order, ...(label ? ['  label: ' + JSON.stringify(label)] : []), '---',
  ].join('\n');
}

// The eleven headings of an earlier character guide map to six current training sections.
const legacyTraining = {
  joining: ['01', '02', '05', '11'], equipmentPartners: ['07', '08'], battleSkills: ['03'],
  supportUltimate: ['04'], loadout: ['06'], practice: ['09', '10'],
};
function heading({ level, number, title, aliases = [] }, older = []) {
  const ids = [sectionId(number), ...older, ...aliases];
  if (readerLabels(title) !== title) ids.push(slug(number + '　' + title));
  return bookmarks(ids).join('\n') + '\n\n' + '#'.repeat(level - 2) + ' ' + number + '　' + title;
}

const localText = (part, page) => part.markdown.replaceAll('](' + page + '#', '](#');
const rendered = (part, text, older) => heading(part, older) + '\n\n' + text;
const bookmarks = ids => [...new Set(ids)].map(id => '<a id="' + id + '"></a>');

function fold(number, label, content, displayLabel = label) {
  const id = sectionId(number) + '-' + slug(label);
  return content ? '<details class="stage-fold">\n<summary id="' + id + '" data-pagefind-title="' + number + '　' + displayLabel + '">' + displayLabel + '</summary>\n\n' + content + '\n\n</details>' : '';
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
      content.push(fold(part.number, '展开剧情说明（含剧透）', localText(part, stage.href)));
    } else {
      const f = data.formations.find(f => f.number === part.number);
      // The first source block can include recruitment advice in addition to the condition and board.
      const preparation = part.markdown.split(/^\*\*（2）技能、装备与精粹\*\*/m)[0]
        .replace(/^\*\*（1）适用情况与开战站位\*\*[^\n]*/m, '')
        .replace(/^\|\s*开战站位\s*\|[^\n]*(?:\n\|[^\n]*){3}/m, '').trim();
      // Keep the combat table visible without revealing the ending below it.
      const tactics = local(f.inBattle).replace(/^\*\*(收尾提示（剧情剧透）)\*\*\s*(.+)$/m,
        (_, title, text) => fold(part.number, title, text));
      const adjustments = local(f.adjustments).replace(/^\*\*资料与实战\*\*/m,
        '<a id="sources-' + f.id + '"></a>\n\n$&');
      content.push('<div class="stage-condition">\n<strong>适用情况</strong>\n\n' + local(f.condition) + '\n\n</div>',
        '<Formation id="' + f.id + '" />',
        '<div class="stage-tactics">\n<strong>回合安排与破防</strong>\n\n' + tactics + '\n\n</div>',
        fold(part.number, '招募与开战准备', local(preparation)), fold(part.number, '技能、装备与精粹', local(f.equipment)),
        fold(part.number, '替补与拆列', adjustments, part.number === '1.8.1' ? '替补与拆列（含试炼后剧情）' : undefined),
        fold(part.number, '搭档详解', references(part, 'pair-guide', f.details)),
        fold(part.number, '逐人配装', references(part, 'loadout', f.loadouts)));
    }
    return '<section data-stage-panel="' + part.number + '">\n\n' + content.filter(Boolean).join('\n\n') + '\n\n</section>';
  });
  const contextLabel = stage.name.includes('剧透') ? '本阶段进度说明（含剧透）' : '本阶段进度与招募条件';
  return [frontmatter(stage.title, stage.name, stage.title, '按进度配队', stage.number, order, { hideToc: true }),
    "import Formation from '" + components + "Formation.astro';",
    "import FormationNavigation from '" + components + "FormationNavigation.astro';",
    ...bookmarks(intro.aliases ?? []), '<FormationNavigation stage="' + stage.number + '">',
    fold(stage.number, contextLabel, localText(intro, stage.href)), ...panels, '</FormationNavigation>'].join('\n\n').replace(/ {2,}\n/g, '<br />\n') + '\n';
}

function skillCard(skill, raw, format, open) {
  const paragraphs = [skill.effect];
  // List entries already contain their learning advice in the original prose.
  if (format === 'table' && skill.advice !== skill.effect) paragraphs.push('**学习与使用**　' + skill.advice);
  const body = paragraphs.join('\n\n');
  const links = new Map(skill.sources.map(source => [source.href, source.label]));
  // A skill name itself can link to a mastery entry or to its source.
  for (const [, label, href] of raw.matchAll(/\[([^\]\n]+)\]\(([^\s)]+)\)/g)) links.set(href, label);
  const extra = [...links].filter(([href]) => !body.includes('](' + href + ')')).map(([href, label]) => '[' + label + '](' + href + ')');
  const cost = skill.cost.split('，')[0];
  const summary = '<summary id="skill-' + slug(skill.name) + '" data-pagefind-title={' + JSON.stringify(skill.name) + '}><strong class="skill-name" data-pagefind-weight="6">' + skill.name + '</strong><span class="skill-cost">' + cost + '</span></summary>';
  const mastery = skill.mastery.canCreate ? '可从本人制作精粹' : '本人不可制作精粹';
  return ['<details class="training-skill"' + (open ? ' open' : '') + '>', summary,
    body, '<span class="skill-mastery">' + mastery + '</span>',
    extra.length && '**资料**　' + extra.join(' · '), '</details>'].filter(Boolean).join('\n\n');
}

function skillSection(actor, markdown) {
  const lines = markdown.split('\n');
  const table = actor.format === 'table';
  const firstRow = table ? lines.findIndex(line => line.startsWith('|')) : -1;
  const recommended = actor.firstJP.match(/(?:先学|先补|第一笔学)(?:习)?「([^」]+)」/)?.[1];
  let index = 0;
  const content = lines.map((line, i) => {
    if (!(table ? line.startsWith('|') : line.startsWith('- **'))) return line;
    if (table && i < firstRow + 2) return '';
    const skill = actor.skills[index++];
    return '\n' + skillCard(skill, line, actor.format, skill.name === recommended) + '\n';
  });
  return '<div class="manual-skills">\n\n' + content.join('\n').trim() + '\n\n</div>';
}

function partyIndex(data, actor) {
  const content = [actor.available];
  for (const i of actor.prebattleVariants) {
    const variant = data.variants[i];
    const links = variant.targets.map(target => '[' + target.label + '](' + target.href + ')');
    content.push('**战前变阵**　' + variant.condition + ' ' + [...links, '[变阵原表](' + variant.href + ')'].join(' · '));
  }
  return '<CharacterParties memberId="' + actor.identity + '">\n\n' + content.join('\n\n') + '\n\n</CharacterParties>';
}

function companionPage(data, actor, order) {
  const page = actor.href.split('#')[0];
  const oldId = actor.identity.toUpperCase();
  const root = data.sections[actor.number];
  const shortcuts = '<TrainingNavigation memberId="' + actor.identity + '" skills="#' + sectionId(actor.training.battleSkills) + '" />';
  const decision = (label, value) => ['<div>', '<dt>' + label + '</dt>', '<dd>', value, '</dd>', '</div>'].join('\n\n');
  const summary = ['<dl class="manual-decisions not-content">', decision('上场时机', actor.when), decision('第一笔 JP', actor.firstJP), '</dl>'].join('\n\n');
  const body = Object.entries(actor.training).map(([key, number]) => {
    const part = data.sections[number];
    let text = localText(part, page);
    if (key === 'joining') {
      text = text.split('\n').filter(line => !/^(?:- \*\*(?:上场时机|第一笔 JP)|\*\*可用队伍)\*\*/.test(line)).join('\n').trim();
      text += '\n\n' + partyIndex(data, actor);
    }
    if (key === 'battleSkills') text = skillSection(actor, text);
    if (key === 'supportUltimate' && actor.supportConditions.length) {
      const examples = actor.supportConditions.map(item => item.text + ' [开战站位](' + item.href + ')');
      text += '\n\n' + fold(number, '阵容中的支援用法', examples.join('\n\n'));
    }
    return rendered(part, text, legacyTraining[key].map(suffix => 'section_' + oldId + '_' + suffix));
  });
  const description = actor.when.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  return [frontmatter(actor.name, actor.name, description, '同伴培养手册', actor.number, order, { label: actor.name, descriptionInBody: true }),
    "import CharacterParties from '" + components + "CharacterParties.astro';",
    "import TrainingRoute from '" + components + "TrainingRoute.astro';",
    "import TrainingNavigation from '" + components + "TrainingNavigation.astro';", ...bookmarks(['chapter_' + oldId, ...(root.aliases ?? [])]),
    shortcuts, summary, '<TrainingRoute memberId="' + actor.identity + '" />', localText(root, page), ...body].filter(Boolean).join('\n\n').replace(/ {2,}\n/g, '<br />\n') + '\n';
}

export function handbookPages(data) {
  const pages = new Map();
  const byHref = new Map(Object.values(data.sections).map(part => [part.href, part]));
  data.stages.forEach((stage, i) => pages.set(stage.href, readerLabels(stagePage(data, stage, (i + 2) * 10, byHref))));
  data.companions.forEach((actor, i) => pages.set(actor.href.split('#')[0], readerLabels(companionPage(data, actor, (i + 2) * 10))));
  return pages;
}
