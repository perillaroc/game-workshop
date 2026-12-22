import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
import { root, locations } from '../scripts/guides/files.mjs';

export const sky = locations('sky'), houses = locations('houses');
export const sizes = [[360, 800], [768, 1024], [1440, 900]];
export async function browserTest(test, base = process.env.GUIDE_PROJECT || root) {
  const dist = path.resolve(base, 'dist');
  assert(existsSync(path.join(dist, 'index.html')), '请先构建正式站');
  const types = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm',
    json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
  const server = createServer((req, res) => {
    try {
      const uri = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = path.resolve(dist, '.' + uri + (uri.endsWith('/') ? 'index.html' : ''));
      if (!file.startsWith(dist + path.sep)) throw new Error();
      const body = readFileSync(file);
      res.setHeader('Content-Type', types[path.extname(file).slice(1)] ?? 'application/octet-stream');
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  // Some Windows hosts assign ephemeral ports below Chromium's restricted range.
  for (let attempt = 0; attempt < 32; attempt++) {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    if (server.address().port > 10080 || attempt === 31) break;
    await new Promise(resolve => server.close(resolve));
  }
  const baseURL = 'http://127.0.0.1:' + server.address().port;
  const errors = [];
  let browser;
  try {
    const executablePath = process.env.CHROMIUM_PATH;
    const channel = !executablePath && process.platform === 'win32' && !existsSync(chromium.executablePath()) ? 'msedge' : undefined;
    browser = await chromium.launch({ executablePath, channel });
    await test(async ([width, height] = sizes[2], options = {}) => {
      const page = await browser.newPage({ baseURL, viewport: { width, height }, hasTouch: width < 1000, ...options });
      page.setDefaultTimeout(6500);
      page.on('pageerror', e => errors.push(page.url() + ' ' + e.message));
      return page;
    });
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.close();
  }
}
export const activate = async locator => {
  const href = await locator.evaluate(el => el instanceof HTMLAnchorElement ? el.href : null);
  if (locator.page().viewportSize().width < 1000) await locator.tap();
  else { await locator.focus(); await locator.press('Enter'); }
  if (href) await locator.page().waitForURL(href);
  else await locator.page().waitForLoadState();
};
export const fits = async page => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url());
