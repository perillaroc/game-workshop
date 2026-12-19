import assert from 'node:assert/strict';
import { currentProfile, emptyBook, format, journalKey, parseBook, writeBook } from '../src/lib/houses-journal.mjs';
import { exportBook, prepareImport, readBackup, unknownReferences, withoutProfiles } from '../src/lib/houses-backup.mjs';
import { sampleBook, known, now } from './houses-journal-fixtures.mjs';

const book=sampleBook();
const read=text=>readBackup(text,known,['lorenz']);
const all=exportBook(book,'all',now);
const one=read(exportBook(book,'one',now));
assert.equal(one.profiles.length,1);
assert.deepEqual(one.profiles[0],currentProfile(book));
assert.equal(one.format,format);
assert.equal(one.version,2);
assert.equal(one.exportedAt,now);
const full=read('\uFEFF'+all);
const restore=prepareImport(emptyBook(),full,false).next;
assert.deepEqual(restore,book);
const remaining=withoutProfiles(restore,false);
assert.deepEqual(remaining.profiles,[book.profiles[0]]);
assert.equal(remaining.active,'blue');
assert.deepEqual(prepareImport(remaining,one,false).next,{...book,active:'blue'});
const duplicate=prepareImport(book,one,false,()=>'second');
assert.equal(duplicate.changes[0].result.name,'金鹿 · 弓队（副本 1）');
assert.equal(duplicate.next.profiles[2].id,'second');
assert.deepEqual(duplicate.next.profiles.slice(0,2),book.profiles);
const alternate=structuredClone(one);
alternate.profiles[0].id=alternate.active='third';
assert.equal(prepareImport(duplicate.next,alternate,true).next.profiles[3].name,'金鹿 · 弓队（副本 2）');
const sameName=structuredClone(full);
sameName.profiles[0].name=sameName.profiles[1].name;
assert.deepEqual(prepareImport(emptyBook(),sameName,false).next.profiles,sameName.profiles);
const replacement=structuredClone(one);
replacement.profiles[0].name='另一名称';
assert.deepEqual(prepareImport(book,replacement,true).replaced,['gold']);
assert.deepEqual(prepareImport(book,replacement,true).next.profiles,[book.profiles[0],replacement.profiles[0]]);
assert.throws(()=>prepareImport(book,one,false,()=>'blue'));
assert.throws(()=>exportBook(emptyBook(),'all',now));
for (const text of ['{','null',JSON.stringify(book),JSON.stringify({...full,version:99}),
  JSON.stringify({...full,exportedAt:'yesterday'}),all.replace('cyril','unknown'),
  all.replace('"lorenz": {','"unknown": {'),all.replace('"hilda"','"retired"'),
  all.replace('"count": 3','"count": -1'),all.replace('"complete": true','"complete": 1')]) {
  assert.throws(()=>read(text),text.slice(0,100));
}
assert.deepEqual(unknownReferences(book,known,[]),['金鹿 · 弓队 · 未识别事项 lorenz']);
assert.equal(unknownReferences(book,[],['lorenz']).length,3);
const store={value:all,getItem(){return this.value;},setItem(){throw Error('被拒绝');},
  removeItem(key){assert.equal(key,journalKey);this.value=null;}};
assert.throws(()=>writeBook(store,null,duplicate.next),/其他页面/);
assert.throws(()=>writeBook(store,all,duplicate.next),/被拒绝/);
assert.deepEqual(parseBook(store.value),full);
assert.equal(writeBook(store,all,withoutProfiles(book,true)),null);
assert.equal(store.value,null);
console.log('单周目与全量恢复、同名和编号冲突、未知标识、格式校验、写入失败及清空保护通过');
