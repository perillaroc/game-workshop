import { defineConfig } from 'astro/config';

export default defineConfig({
  outDir: './.workshop-demo/fli-preview/dist/',
  server: { host: '127.0.0.1', port: 4371 },
  trailingSlash: 'always',
});
