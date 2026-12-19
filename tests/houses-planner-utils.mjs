import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fits } from './guide-browser.mjs';

export const views = [[375,812],[1440,900]];
export async function capture(page,label,selector) {
  await page.evaluate(()=>document.fonts.ready);
  await fits(page);
  const target = page.locator(selector);
  await target.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  const clipped = await target.evaluate(el=>Array.from(el.querySelectorAll('p,a,button,summary,h3,output,section,fieldset,select,details'))
    .filter(x=>x.clientHeight && x.clientWidth>5 && x.scrollWidth>x.clientWidth+3 && x.tagName!=='SELECT')
    .map(x=>[x.className,x.textContent.slice(0,25)]));
  assert.deepEqual(clipped,[],label);
  const dir = process.env.GUIDE_SCREENSHOTS;
  if (!dir) return;
  mkdirSync(dir,{ recursive:true });
  await page.screenshot({path:path.join(dir,label+'-'+page.viewportSize().width+'.png')});
}
