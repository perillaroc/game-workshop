// Workers Builds supplies a branch name but no canonical origin.
// Keep local builds and preview branches independent of the production site.
export function siteUrl(env = process.env) {
  const production = env.WORKERS_CI === '1' && env.WORKERS_CI_BRANCH === 'main';
  return env.SITE_URL || env.URL || (production ? 'https://game-workshop.perillaroc.workers.dev' : undefined);
}
