import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { docUrl, gameUrl, getCatalog } from './lib/content';
import { getGuideNavigation, guideLabel, type GuideNode } from './lib/navigation';
import handbook from './data/octopath-handbook.json';
import { formationsFor } from './lib/octopath-formation';
import { editionFor, shortcuts } from './lib/field-guides';
import { sentinelId } from './lib/sentinels.mjs';
import { azumaId, entry, resume } from './lib/azuma/paths';
import { findChapter } from './lib/azuma/chapters';
import { pages as fortunesPages, link as fortunesLink } from './lib/fortunes/catalog';
import { fliHub, fliId, fliPages } from './lib/fli';

export const onRequest = defineRouteMiddleware(async (context) => {
  const route = context.locals.starlightRoute;
  const gameId = route.entry.data.gameId;
  if (!gameId) return;
  const { games, docs } = await getCatalog();
  const game = games.find(entry => entry.id === gameId);
  const path = docUrl(route.entry.id);
  function link(label: string, href: string, attrs: Record<string, string> = {}) {
    return { type: 'link' as const, label, href, isCurrent: path === href, attrs, badge: undefined };
  }
  function sidebar(node: GuideNode): StarlightRouteData['sidebar'][number] {
    if (node.type === 'link') return link(node.label, node.href);
    return { type: 'group', label: node.label, collapsed: !!route.entry.data.handbook, badge: undefined, entries: node.children.map(sidebar) };
  }

  // In dev, drafts for unpublished games may be opened directly. Clear the global default navigation.
  const { tree, chapters } = game ? getGuideNavigation(game, docs) : { tree: [], chapters: [] };
  const index = chapters.findIndex(doc => doc.id === route.entry.id);
  function pageAt(offset: number) {
    const doc = index >= 0 && chapters[index + offset];
    return doc ? link(guideLabel(doc.data.gameId, doc.data.sidebar.label ?? doc.data.title), docUrl(doc.id)) : undefined;
  }

  const edition = editionFor(gameId);
  if (edition === 'houses') {
    for (const tag of route.head) {
      if (tag.tag === 'title' && tag.content) tag.content = guideLabel(gameId, tag.content);
    }
  }
  if (game && edition && route.entry.data.handbook) {
    const hub = gameUrl(gameId);
    route.sidebar = [
      link('返回' + game.data.title + '专区', hub),
      { type: 'group', label: edition === 'sky' ? '行程与整备' : '学院与战争篇', collapsed: false, badge: undefined,
        entries: shortcuts(edition, path).map(([label, target]) => link(label, hub + 'guide/' + target)) },
      link('完整攻略目录', hub + '#guide-index'), ...tree.map(sidebar),
    ];
  } else if (game && gameId === azumaId) {
    const current = findChapter(path);
    const section = tree[current.part];
    route.sidebar = [
      link('返回龙之天地专区', gameUrl(gameId)), link('一周目游玩顺序', gameUrl(gameId) + '#story-order'),
      link('第一天从这里开始', entry), link('按任务续读', resume),
      link('全部 11 篇目录', gameUrl(gameId) + '#guide-index'),
      ...(section?.type === 'group' ? [{ type: 'group' as const, label: section.label, collapsed: false, badge: undefined,
        entries: section.children.map(sidebar) }] : []),
    ];
    // The importer preserves the book's heading IDs inside raw HTML. Astro does
    // not infer a Markdown outline for those headings.
    const headings = current.toc.map(([depth, slug, text]) => ({ depth, slug, text }));
    route.headings = headings;
    route.toc = { minHeadingLevel: 2, maxHeadingLevel: 3, items: [
      { depth: 1, slug: '_top', text: '本节开头', children: [] },
      ...headings.map(h => ({ ...h, children: [] })),
    ] };
  } else if (game && gameId === fliId) {
    const chapter = fliPages.find(p => p.url === path);
    if (!chapter) throw new Error('未登记的全书章节 ' + path);
    route.sidebar = [
      link('返回幻想生活ｉ专区', fliHub),
      link('五卷全书目录', fliHub + '#guide-index'),
      link('沿旅程选读', fliHub + '#routes'),
      link('规划与查阅', fliHub + '#workshop'),
      link('旅程随身册', fliHub + 'journal/'),
      ...tree.map(sidebar),
    ];
    // The reader has already assigned stable IDs and removed closed-section
    // headings from the public outline during conversion.
    const headings = chapter.toc.map(([slug, text]) => ({ depth: 2, slug, text }));
    route.headings = headings;
    route.toc = headings.length ? { minHeadingLevel: 2, maxHeadingLevel: 3, items: [
      { depth: 1, slug: '_top', text: '本节开头', children: [] },
      ...headings.map(h => ({ ...h, children: [] })),
    ] } : undefined;
  } else if (game && gameId === 'fire-emblem-fortunes-weave') {
    const hub = gameUrl(gameId);
    const current = fortunesPages.find(p=>p.url===path);
    const local = fortunesPages.filter(p => current?.stage
      ? p.stage && p.stage.slice(0,-2)===current.stage.slice(0,-2)
      : current && (current.group==='people' || current.group==='builds')
        ? (p.id===current.id || (p.person ?? p.id)===(current.person ?? current.id))
        : p.group===current?.group).sort((a,b)=>a.order-b.order);
    route.sidebar = [
      link('返回万紫千红专区', hub),
      link('人物与练法快查', hub + '#quick'),
      link('四线日历与出击',fortunesLink('calendar')),
      link('名册与挖角条件',fortunesLink('roster')),
      link('同岗与练法对照',fortunesLink('compare')),
      link('习得反查',fortunesLink('learn')),
      link('武器分配与预算',fortunesLink('armory')),
      { type:'group', label:current?.stage?current.title.split('　')[0].replace(/第 \d+ (章|区分)$/,'').trim():'本组攻略', collapsed:false, badge:undefined,
        entries:local.map(p=>link(p.stage ?
          Number(p.stage.slice(-2))+' · '+p.title.split('　').at(-1) : p.title,p.url)) },
      link('完整目录',hub+'#guide-index'),
    ];
  } else if (game && gameId === sentinelId) {
    route.sidebar = [
      link('返回游戏专区', gameUrl(gameId)),
      link('人物、波次与编号', gameUrl(gameId) + '#lookup'),
      ...tree.map(sidebar),
    ];
  } else if (game && gameId === 'octopath-traveler-0' && route.entry.data.handbook) {
    const hub = gameUrl(gameId);
    const stage = handbook.stages.find(s => s.href === path);
    const actor = handbook.companions.find(c => c.href.split('#')[0] === path);
    const formations = stage ? handbook.formations.filter(f => f.stage === stage.number) : [];
    const members = new Map<string, { name: string; href: string; identity: string }>();
    for (const formation of formations) {
      for (const member of formation.columns.flat()) {
        if (member) members.set(member.identity, member);
      }
    }
    route.sidebar = [
      link('返回' + game.data.title + '专区', hub),
      ...(actor ? [link(actor.name + '培养', path)] : []),
      ...(stage ? [link(stage.name + '配队', stage.href),
        { type: 'group' as const, label: '本阶段阵容', collapsed: false, badge: undefined,
          entries: formations.map(f => link(f.label, f.href, { 'data-stage-formation': f.id })) },
        { type: 'group' as const, label: '本阶段队员', collapsed: true, badge: undefined,
          entries: [...members.values()].map(member => link(member.name, member.href, { 'data-stage-member': member.identity })) }] : []),
      ...(actor?.openingPositions.length ? [{ type: 'group' as const, label: '参战阵容', collapsed: true, badge: undefined,
        entries: formationsFor(actor.identity).map(f => link(f.label, f.href)) }] : []),
      link('其他存档进度', hub + '#party-stages'),
      link('装备与精粹', hub + '#equipment'),
      link('完整攻略目录', hub + '#guide-index'),
    ];
  } else {
    route.sidebar = game ? [link(`返回${game.data.title}专区`, gameUrl(gameId)), ...tree.map(sidebar)] : [];
  }
  route.hasSidebar = !!game;
  route.pagination = { prev: pageAt(-1), next: pageAt(1) };
  if (gameId === 'fire-emblem-fortunes-weave') {
    const current = fortunesPages.find(p=>p.url===path);
    if (current?.stage) {
      const list = fortunesPages.filter(p => p.stage?.slice(0,-2)===current.stage!.slice(0,-2)).sort((a,b)=>a.order-b.order);
      const pos = list.findIndex(p=>p.id===current.id);
      const chapter = (i:number) => list[i] ? link(list[i].title,list[i].url) : undefined;
      route.pagination = {prev:chapter(pos-1),next:chapter(pos+1)};
    }
  }
  route.head = [
    ...route.head,
    ...(!context.site && (route.entry.data.handbook || edition) ? [{ tag: 'link' as const, attrs: { rel: 'canonical', href: path } }] : []),
    { tag: 'meta', attrs: { 'data-pagefind-filter': 'game[content]', content: gameId } },
    { tag: 'meta', attrs: { 'data-pagefind-meta': 'kind[content]', content: 'guide' } },
  ];
});
