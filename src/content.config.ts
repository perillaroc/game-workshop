import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

const text = z.string().trim().min(1);
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const relatedGames = z.array(id).min(1).refine(values => new Set(values).size === values.length, '关联游戏重复');
const externalUrl = z.url({ protocol: /^https?$/, error: '入口需要 HTTP(S) 地址' });
const localAsset = z.string().regex(/^\/(?!\/)[^?#\\]+$/, '请使用 public 目录下的站内资源路径');
const common = {
  title: text,
  summary: text,
  published: z.boolean().default(false),
};

export const collections = {
  games: defineCollection({
    loader: glob({ base: './src/content/games', pattern: '*.{yaml,yml}' }),
    schema: z.object({
      ...common,
      order: z.number().int().optional(),
      cover: localAsset.optional(),
      guideEntry: text.optional(),
      guideGroups: z.array(z.object({ id: text, label: text, order: z.number().int() })).default([]),
    }),
  }),
  docs: defineCollection({
    loader: docsLoader(),
    schema: docsSchema({
      extend: z.object({
        gameId: id,
        draft: z.boolean(),
        gameVersion: text.optional(),
        handbook: z.object({
          title: text,
          section: text,
          anchor: text,
          descriptionInBody: z.boolean().optional(),
        }).optional(),
        verifiedAt: z.union([z.iso.date(), z.date()]).pipe(z.coerce.date()).optional(),
      }),
    }),
  }),
  tools: defineCollection({
    loader: glob({ base: './src/content/tools', pattern: '*.md' }),
    schema: z.object({
      ...common,
      games: relatedGames,
      delivery: z.enum(['web', 'desktop', 'hybrid']),
      status: z.enum(['released', 'beta', 'development', 'archived']),
      links: z.object({
        open: externalUrl.optional(),
        releases: externalUrl.optional(),
        source: externalUrl.optional(),
        help: externalUrl.optional(),
      }).default({}),
      platforms: z.array(text).default([]),
      version: text.optional(),
      screenshots: z.array(z.object({ src: localAsset, alt: text })).default([]),
    }),
  }),
  links: defineCollection({
    loader: glob({ base: './src/content/links', pattern: '*.{yaml,yml}' }),
    schema: z.object({
      ...common,
      games: relatedGames,
      kind: z.enum(['guide', 'tool']),
      url: externalUrl,
      order: z.number().int().optional(),
    }),
  }),
};
