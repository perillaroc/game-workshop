import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import { siteUrl } from './scripts/site-url.mjs';
import { guideRedirects } from './scripts/guide-redirects.mjs';
import { syncOctopathHandbook } from './scripts/octopath-handbook.mjs';
import { syncGuide } from './scripts/guides/sync.mjs';
import { syncSentinels } from './scripts/guides/sentinels.mjs';

export default defineConfig({
  site: siteUrl(),
  output: 'static',
  cacheDir: './.astro/cache',
  vite: { cacheDir: './.astro/vite' },
  trailingSlash: 'always',
  prerenderConflictBehavior: 'error',
  redirects: guideRedirects(),
  integrations: [
    sitemap({ filter: url => !new URL(url).pathname.startsWith('/games/rune-factory-guardians-of-azuma/spoilers/') }),
    {
      name: 'handbook-sources',
      hooks: {
        'astro:config:setup': ({ addWatchFile, command }) => {
          if (command === 'preview') return;
          const source = syncOctopathHandbook();
          if (source) addWatchFile(source);
          const sentinels = syncSentinels();
          if (sentinels) addWatchFile(sentinels);
          for (const key of ['sky', 'houses']) {
            const manuscript = syncGuide(key);
            if (manuscript) addWatchFile(manuscript);
          }
        },
      },
    },
    starlight({
      title: 'Perillaroc 游戏工坊',
      locales: { root: { label: '简体中文', lang: 'zh-CN' } },
      disable404Route: true,
      routeMiddleware: './src/routeData.ts',
      components: {
        ThemeProvider: './src/components/ThemeProvider.astro',
        ThemeSelect: './src/components/ThemeToggle.astro',
        Search: './src/components/starlight/Search.astro',
        PageTitle: './src/components/starlight/PageTitle.astro',
        Pagination: './src/components/starlight/Pagination.astro',
      },
      customCss: ['./src/styles/reading.css'],
      favicon: '/favicon.svg',
    }),
  ],
});
