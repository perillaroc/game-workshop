import assert from 'node:assert/strict';

// Keep every migrated URL and bookmark in the frozen baseline. The new
// walkthrough exists only when the Three Houses edition is installed.
export function checkPageSet(site,actual,baseline,active) {
  const expected=Object.keys(baseline);
  if (active && site.key==='houses') {
    const path=site.hub+'battles/gd-01/';
    expected.push(path);
    assert.match(actual[path]?.title,/鹫与狮子与鹿之争/);
    for (const section of ['map','prepare','opening','grove','reinforcements','finish','collect','after','sources']) {
      assert(actual[path].content.includes(section),path+'#'+section);
    }
  }
  assert.deepEqual(Object.keys(actual).sort(),expected.sort());
}
