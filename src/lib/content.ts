import { getCollection } from 'astro:content';
import { validateRelations } from '../../scripts/validate-content.mjs';

export const gameUrl = (id: string) => `/games/${id}/`;
export const toolUrl = (id: string) => `/tools/${id}/`;
export const docUrl = (id: string) => `/${id}/`;

function byOrder(a: { id: string; data: { order?: number } }, b: typeof a) {
  const last = Number.MAX_SAFE_INTEGER;
  return (a.data.order ?? last) - (b.data.order ?? last) || a.id.localeCompare(b.id, 'en');
}

async function loadCatalog() {
  const [games, docs, tools, links] = await Promise.all([
    getCollection('games'), getCollection('docs'), getCollection('tools'), getCollection('links'),
  ]);
  validateRelations({ games, docs, tools, links });
  return {
    games: games.filter(game => game.data.published).sort(byOrder),
    docs: docs.filter(doc => !doc.data.draft),
    tools: tools.filter(tool => tool.data.published).sort((a, b) => a.id.localeCompare(b.id, 'en')),
    links: links.filter(link => link.data.published).sort(byOrder),
  };
}

let productionCatalog: ReturnType<typeof loadCatalog> | undefined;
export function getCatalog() {
  // Keep edits visible in dev and reuse the validated snapshot during a static build.
  if (import.meta.env.DEV) return loadCatalog();
  return productionCatalog ??= loadCatalog();
}
