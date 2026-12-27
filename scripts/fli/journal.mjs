import assert from 'node:assert/strict';
import { assets } from './catalog.mjs';
import { isSpoiler } from '../../src/lib/fli/shared.mjs';

// Only these ledgers belong to this edition. Expanding the generated tree
// requires reviewing both the offline tag migration and our writer allowlist.
const keys =
  'save chron routes sections inventory career first levels controls kits teams benefits souvenir sites houses debris openings fields plot tracks tracklog decor order meals money port zones gratitude areas duels extras gifts codes guides changes expedition ending offering aging fruit return research seals legend master island dream guest tasks dreame dreamg monument mission store dreamgoals standby proof display story trials board quests games stock resident skills team bond boost enemies gather rides district helpers challenges isle ground leaves temples chests stone towers markers drops recipes crafted outfit looks home treasures special'.split(
    ' '
  );
const file = (key) => 'public' + assets + 'data/journal/' + key + '.json';
export const journalFiles = [...keys, 'catalog', 'tags'].map(file);
export function exportJournals(db, ledgers, bySlug, result) {
  assert.deepEqual([...ledgers.keys()], keys);
  assert.equal(bySlug.size, 23089);
  const books = [];
  const tags = [];
  for (const [key, book] of ledgers) {
    const entries = book.items.map((item) => {
      const { i, j, tag, id, title, kind, refOnly } = item;
      tags.push(tag);
      const row = db[i].rows[j];
      const entry = { id, i, j, title, kind };
      if (refOnly) entry.refOnly = true;
      if (isSpoiler(row)) entry.hidden = true;
      if (i === 301) entry.category = row[4];
      return entry;
    });
    books.push({ key, title: book.title, count: entries.length });
    const data = '[\n' + entries.map((e) => JSON.stringify(e)).join(',\n') + '\n]\n';
    assert(!/工作资料\/|正文\/|file:\/\/|[a-zA-Z]:\\|\.html#s\d{4}/.test(data));
    result.set(file(key), data);
  }
  result.set(file('catalog'), JSON.stringify(books, null, 2) + '\n');
  result.set(file('tags'), JSON.stringify(tags) + '\n');
}
