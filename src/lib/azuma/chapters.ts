// Build-side only. Neither the full table of contents nor the choices are client imports.
import { readFileSync } from 'node:fs';

export interface AzumaChapter {
  key: string;
  code: string;
  part: number;
  title: string;
  href: string;
  level: string;
  toc: Array<[number, string, string]>;
}
let index: Map<string, AzumaChapter> | undefined;
export function findChapter(href: string) {
  if (import.meta.env.DEV || !index) {
    const rows: AzumaChapter[] = JSON.parse(readFileSync('src/data/azuma/chapters.json', 'utf8'));
    index = new Map(rows.map(row => [row.href, row]));
  }
  const chapter = index.get(href);
  if (!chapter) throw new Error('未登记的龙之天地章节 ' + href);
  return chapter;
}
