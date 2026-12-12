import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { importSky, importHouses } from '../scripts/guides/source.mjs';
import { read } from '../scripts/guides/files.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'guide-import-'));
try {
  for (const load of [importSky, importHouses]) {
    const book = load();
    const source = read(book.site.source);
    const { totals } = JSON.parse(read(path.join(book.site.archive, 'content-inventory.json')));
    const parts = Object.values(book.pages).flatMap(p => p.sections);
    assert.equal(Object.keys(book.index).length, totals.anchors);
    for (const key of ['tables', 'links', 'sources']) {
      const records = parts.flatMap(p => p[key]);
      assert.equal(records.length, totals[key]);
      assert(records.every(r => r.url.startsWith(book.site.guide) && r.line > 0));
    }
    const file = path.join(dir, book.site.key + '.md');
    function rejects(pattern, replacement, reason, offset = 0) {
      const line = source.slice(0, source.search(pattern)).split('\n').length + offset;
      writeFileSync(file, source.replace(pattern, replacement));
      assert.throws(() => load(file), e => e.message.includes(file + ':' + line + ' ' + reason));
    }
    rejects(/^\|/m, '|错', '空表或未识别的表头');
    rejects(/\]\(#[^)]+\)/, '](#missing)', '无效引用');
    rejects(/^<a id="[^"]+"><\/a>/m, '$&\n$&', '锚点重复', 1);
    console.log(book.site.id, totals.anchors, 'anchors, provenance and failure locations OK');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
