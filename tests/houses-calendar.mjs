import assert from 'node:assert/strict';
import { importHouses } from '../scripts/guides/source.mjs';
import { housesSnapshot } from '../scripts/guides/houses.mjs';
import { calendarFor } from '../scripts/guides/calendar.mjs';
import { calendarStatus, chapterBack, chapterQuery, progress, validChapter } from '../src/lib/houses.mjs';

const book = importHouses();
const { rows, calendar, extra, support } = housesSnapshot(book).panels.recruitment;
assert.equal(rows.flatMap(p => p.states).length, 160);
assert.equal(support.rows.length, 6);
assert.equal(extra.length, 5);
assert.equal(rows.find(p => p.id === 'hilda').states[1].value, '仅 12 章挖');
const battles = calendar.filter(e => e.kind === '外传');
assert.deepEqual(['学院','战争','扩展票'].map(c => battles.filter(e => e.category === c).length), [12,11,3]);
assert.equal(new Set(calendar.map(e => e.line)).size, 34);
assert(calendar.every(e => e.result && e.action && (!e.related || calendar.some(t => t.id === e.related))));

const event = id => calendar.find(e => e.id === id);
const state = (q, hash = '') => progress(new URLSearchParams(q), hash);
const check = (id, q, all) => calendarStatus(event(id), state(q), all)?.status;
const lot = (first, last) => ({ all:[first,last] });
const late = { cf:[15,17], ss:[15,21], am:[15,21], vw:[15,22] };
const dates = {
  弱者之战:{am:[6,11]}, 不被眷顾的人们:lot(7,11), 金鹿的守护之地:lot(7,11), 王国贵族结婚余闻:lot(7,11),
  赛罗司的剑与盾:lot(7,11), 赤红谷冒险故事:lot(8,10), 真正的骑士道:lot(8,11), 令人不安的死之连锁:lot(8,11),
  水火不容:lot(8,11), 不共戴天:lot(9,11), 看到海的地方:lot(9,11), 分隔世界的墙壁:{am:[10,18],vw:[10,18],ss:[12,17]},
  不可原谅的行为:lot(7,11), 被诅咒的遗产:lot(8,11), 秘密商人:{am:[9,11],vw:[9,11],cf:[13,17]},
  芙朵拉的墙头草们:{am:[14,18]}, 藏起来的真面目:{ss:[15,16],am:[15,19],vw:[15,17]}, 湖水的传说:late,
  和异境的天与地:{cf:[15,17],ss:[15,17],am:[15,18],vw:[15,18]}, 被抹杀的英雄:late,
  仍未跨越天山:{cf:[15,17]}, 于地底扩散的黑暗:{cf:[15,17]}, 白银的少女:{am:[19,21]}, 沉睡于沙砾的神话:{vw:[17,21]},
  不朽之守护者:{ss:[16,18],am:[16,21],vw:[16,19]}, 因果报应:{ss:[17,20],am:[17,21],vw:[17,21]},
};
assert.deepEqual(Object.fromEntries(battles.map(e => [e.title,e.ranges])), dates);
for (const e of battles) {
  for (const route of ['cf','ss','am','vw']) {
    for (let n = 0; n <= 22; n++) {
      const range = dates[e.title].all ?? dates[e.title][route];
      const status = check(e.id, { chapter:n, route, dlc:1 });
      const inRange = Boolean(range && range[0] <= n && n <= range[1] && (n !== 13 || route === 'cf') &&
        !(n===20 && route==='vw'));
      assert.equal(['active','starting','deadline','recommended'].includes(status), inRange, [e.title,route,n,status].join(' '));
      if (e.paid) assert(!check(e.id, { chapter:n, route }));
    }
  }
}
assert.match(event('lorenz').action, /招洛廉兹.+莉丝缇亚无需在场/);
assert.match(event('sylvain').result, /戈迪耶骑士团.+补拿/);
assert.match(event('cup').action, /第二周结束前/);
assert.match(event('alois').action, /15/);
assert.match(event('dedue').action, /C 支援/);
assert.match(event('dedue').story, /归队/);
assert.match(event('hilda').silver, /第 17 章.+第 18 章/);
assert.deepEqual([4,5,9,10].map(chapter => check('rhea-c', {chapter})), ['upcoming','prepare','deadline','expired']);
assert.equal(check('marianne-c', 'house=gd&chapter=12'), 'deadline');
assert.equal(check('visit', 'house=be&chapter=11'), 'deadline');
assert.equal(check('dedue', 'house=be&chapter=11'), undefined);
assert.equal(check('dedue', 'house=bl&chapter=11'), 'deadline');
assert.equal(check('hilda', 'house=gd&chapter=10'), 'starting');
assert.equal(check('invite-hilda', 'house=be&chapter=12'), undefined);
assert.equal(check('invite-hilda', 'house=be&route=ss&chapter=12'), 'deadline');
assert.equal(check('hilda', 'route=ss&chapter=13'), 'blocked');
assert.equal(check('claude', 'route=vw&chapter=20'), 'blocked');
assert.equal(check('claude', 'route=vw&chapter=21'), 'deadline');
assert.equal(check('leonie', 'route=vw&chapter=20'), 'blocked');
assert.equal(check('leonie', 'route=am&chapter=20'), 'active');
assert.equal(check('hilda', 'route=ss&chapter=18'), 'check');
assert.equal(check('hilda', 'route=cf&chapter=12'), undefined);
assert.equal(check('anna', 'house=be&chapter=11&dlc=1'), undefined);
assert.equal(check('anna', 'house=be&chapter=11&dlc=1', true), 'deadline');
assert.equal(check('anna', 'route=cf&chapter=13&dlc=1'), 'starting');
assert.equal(state('house=be&route=ss&chapter=10').route,'');
assert.equal(state('route=am&chapter=13', '#case-ss').route,'ss');
assert.equal(state('house=bl&chapter=3', '#black-eagles').house,'be');
assert.equal(chapterBack('/', state('house=be&chapter=11')).href,'/?house=be&chapter=11#academy');
assert.equal(chapterQuery(state('route=ss&chapter=12&dlc=1'), true).toString(),'from=academy&house=be&route=ss&chapter=12&dlc=1');
assert(!validChapter(state('chapter=22&route=cf')));
assert(!validChapter(state('chapter=11&chapter=10&house=be')));

// Reject a missing or malformed row even if the table length did not change.
const table = book.pages['reference/recruitment/'].sections.find(s => s.title.startsWith('11.3.1')).tables[0];
const row = table.rows.find(r => r.cells[1].includes('不被眷顾的人们'));
row.cells[0] = '第 11～7 章';
assert.throws(() => calendarFor(book), /日历窗口/);
row.cells[0] = '第 7～11 章';
row.cells[1] = '「金鹿的守护之地」招洛廉兹，莉丝缇亚无需在场。';
assert.throws(() => calendarFor(book), /重复的日历事项/);
console.log('160 条招募状态、26 场外传四线逐章检查、8 项行动、来源歧义与回程地址通过');
