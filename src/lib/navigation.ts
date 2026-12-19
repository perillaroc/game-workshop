import type { CollectionEntry } from 'astro:content';
import { guideDirectory, isOverview } from '../../scripts/validate-content.mjs';
import { docUrl } from './content';

type Doc = CollectionEntry<'docs'>;
export type GuideNode =
  | { type: 'link'; label: string; href: string }
  | { type: 'group'; label: string; children: GuideNode[] };

type Item = { order: number; doc: Doc } | { order: number; group: string; label: string };
type Directory = { overview?: Doc; items: Item[] };

// A handbook section number does not identify a playable chapter.
export function guideLabel(id:string, text:string) {
  return id === 'fire-emblem-three-houses'
    ? text.replace(/^第 (\d+) 章[　 ]*/, '手册 §$1　') : text;
}

export function getGuideNavigation(game: CollectionEntry<'games'>, docs: Doc[]) {
  const directories = new Map<string, Directory>();
  const groups = new Map(game.data.guideGroups.map(group => [group.id, group]));
  function directory(id: string): Directory {
    const found = directories.get(id);
    if (found) return found;
    const current: Directory = { items: [] };
    directories.set(id, current);
    if (id) {
      const group = groups.get(id);
      if (!group) throw new Error(`${game.id}: 未配置攻略目录 ${id}`);
      const parent = id.split('/').slice(0, -1).join('/');
      directory(parent).items.push({ order: group.order, group: id, label: guideLabel(game.id, group.label) });
    }
    return current;
  }

  for (const doc of docs) {
    if (doc.data.gameId !== game.id || doc.data.draft) continue;
    const target = directory(guideDirectory(doc));
    if (isOverview(doc.filePath)) target.overview = doc;
    else target.items.push({ order: doc.data.sidebar.order!, doc });
  }

  const chapters: Doc[] = [];
  function link(doc: Doc): GuideNode {
    chapters.push(doc);
    return { type: 'link', label: guideLabel(game.id, doc.data.sidebar.label ?? doc.data.title), href: docUrl(doc.id) };
  }
  function children(dir: Directory): GuideNode[] {
    const nodes: GuideNode[] = dir.overview ? [link(dir.overview)] : [];
    for (const item of dir.items.sort((a, b) => a.order - b.order)) {
      if ('doc' in item) nodes.push(link(item.doc));
      else nodes.push({ type: 'group', label: item.label, children: children(directory(item.group)) });
    }
    return nodes;
  }

  const tree = children(directory(''));
  const startHref = game.data.guideEntry ?? (chapters[0] && docUrl(chapters[0].id));
  return { tree, chapters, startHref };
}
