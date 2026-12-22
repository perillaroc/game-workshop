import assert from 'node:assert/strict';

import { readFileSync } from 'node:fs';
import path from 'node:path';

// Keep every migrated URL and bookmark in the frozen baseline. The new
// walkthrough exists only when the Three Houses edition is installed.
export function checkPageSet(site,actual,baseline,active) {
  const expected=Object.keys(baseline);
  if (active && site.key==='houses') {
    const rows=JSON.parse(readFileSync(path.resolve(site.dist,'../../../src/data/houses-guide.json'))).panels.characters.rows;
    for (const row of rows) for (const route of row.builds ?? []) {
      expected.push(route.url);
      assert.equal(actual[route.url]?.title,row.name+' · '+route.title);
      for (const key of ['quick','train','skills','arts','kit','example','reference'])
        assert(actual[route.url].content.includes(route.id+'-'+key),route.url);
    }
    const address=site.hub+'battles/gd-01/';
    expected.push(address);
    assert.match(actual[address]?.title,/鹫与狮子与鹿之争/);
    for (const section of ['map','prepare','opening','grove','reinforcements','finish','collect','after','sources']) {
      assert(actual[address].content.includes(section),address+'#'+section);
    }
  }
  assert.deepEqual(Object.keys(actual).sort(),expected.sort());
}
