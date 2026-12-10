import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { docUrl, gameUrl, getCatalog } from './lib/content';
import { getGuideNavigation, type GuideNode } from './lib/navigation';
import handbook from './data/octopath-handbook.json';

export const onRequest = defineRouteMiddleware(async (context) => {
  const route = context.locals.starlightRoute;
  const gameId = route.entry.data.gameId;
  if (!gameId) return;
  const { games, docs } = await getCatalog();
  const game = games.find(entry => entry.id === gameId);
  const path = docUrl(route.entry.id);
  function link(label: string, href: string) {
    return { type: 'link' as const, label, href, isCurrent: path === href, attrs: {}, badge: undefined };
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
    return doc ? link(doc.data.sidebar.label ?? doc.data.title, docUrl(doc.id)) : undefined;
  }

  if (game && gameId === 'octopath-traveler-0' && route.entry.data.handbook) {
    const hub = gameUrl(gameId);
    const team = hub + 'guide/teams/six-to-eight/';
    const members = new Map<string, string>();
    for (const formation of handbook.formations) {
      for (const member of formation.columns.flat()) {
        if (member) members.set(member.href.split('#')[0], member.name);
      }
    }
    route.sidebar = [
      link('返回' + game.data.title + '专区', hub),
      link('六到八人配队', team),
      { type: 'group', label: '按人数选阵容', collapsed: false, badge: undefined,
        entries: handbook.formations.map(formation => link(formation.label, team + '#' + formation.id)) },
      { type: 'group', label: '本阶段队员', collapsed: path === team, badge: undefined,
        entries: [...members].map(([href, name]) => link(name, href)) },
      link('其他存档进度', hub + '#party-stages'),
      link('装备与精粹', hub + '#equipment'),
      link('完整攻略目录', hub + '#guide-index'),
    ];
  } else {
    route.sidebar = game ? [link(`返回${game.data.title}专区`, gameUrl(gameId)), ...tree.map(sidebar)] : [];
  }
  route.hasSidebar = !!game;
  route.pagination = { prev: pageAt(-1), next: pageAt(1) };
  route.head = [
    ...route.head,
    { tag: 'meta', attrs: { 'data-pagefind-filter': 'game[content]', content: gameId } },
    { tag: 'meta', attrs: { 'data-pagefind-meta': 'kind[content]', content: 'guide' } },
  ];
});
