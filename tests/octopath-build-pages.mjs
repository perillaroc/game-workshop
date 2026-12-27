import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { load } from 'cheerio';
import data from '../src/data/octopath-handbook.json' with { type: 'json' };
import { buildBook, masteryName } from '../src/lib/octopath-builds.ts';

const book = buildBook(data);
const root = 'https://workshop.invalid';
const pages = new Map();
const url = (href, base = '/') => new URL(href, root + base);
function page(href) {
  const { pathname } = url(href);
  if (!pages.has(pathname)) pages.set(pathname, load(readFileSync('dist' + pathname + 'index.html', 'utf8')));
  return pages.get(pathname);
}

let links = 0;
function checkLink(href, base) {
  assert.ok(href, base + ' 缺少地址');
  const target = url(href, base);
  if (target.origin !== root) return;
  const $ = page(target.pathname);
  if (target.hash) {
    const id = decodeURIComponent(target.hash.slice(1));
    assert.equal($('[id="' + id + '"]').length, 1, base + ' → ' + href);
  }
  links++;
}
function checkLinks($, selector, base) {
  for (const node of $(selector).find('a').toArray()) checkLink($(node).attr('href'), base);
}

const names = JSON.parse(readFileSync('dist/games/octopath-traveler-0/find.json', 'utf8'));
assert.equal(names.length, 35 + 8 + 36 + 76 + 90);
assert.equal(new Set(names.map(([term]) => term)).size, names.length);
for (const [, href] of names) checkLink(href);
const actors = [...data.jobs, ...data.companions];
let seats = 0, windows = 0, references = 0;
for (const actor of actors) {
  const id = actor.identity;
  const $ = page(actor.href);
  const route = book.profiles.get(id);
  const section = $('#route-' + id);
  assert.equal(section.length, 1, id);
  assert.deepEqual(section.find('.learn-steps li a').map((i, e) => $(e).text()).get(),
    route.learn.map(step => step.name), id);
  assert.deepEqual(section.find('.jp-total').map((i, e) => $(e).text()).get(),
    route.storySkills ? [] : ['30', '130', '430', '1,230', '2,730'].map(x => '累计 ' + x + ' JP'), id);
  assert.equal($('.party-index li[data-formation]').length, actor.openingPositions.length, id);
  assert.equal($('training-navigation template[data-from]').length, actor.openingPositions.length, id);
  assert.equal($('#windows-' + id + ' dt').length, route.windows.length, id);
  assert.equal($('#mastery-' + id + ' dt').length, route.active.length + route.passive.length + route.give.length, id);
  assert.equal($('#gear-' + id + ' dt').length, route.equipment.length, id);
  assert.equal(section.find('.route-sections a').length, route.transfer ? 5 : 4);
  if (route.transfer) assert.equal($('#transfer-' + id + ' nav a').length, 7);
  windows += route.windows.length;
  checkLinks($, '.training-route, .party-index', actor.href);
}

for (const stage of data.stages) checkLinks(page(stage.href), '.team-build', stage.href);
for (const { formation: f, members, plan } of book.teams.values()) {
  const $ = page(f.href);
  const panel = $('[data-stage-panel="' + f.number + '"]');
  const action = panel.find('#action-' + f.id);
  assert.equal(action.length, 1);
  assert.equal(action.find('dt').length, plan.action.length);
  for (const step of plan.action) assert.ok(action.text().includes(step.text), f.number);
  assert.equal(panel.find('.kit-list tbody tr').length, members.length);
  const ref = action.find('a[href^="#sources-"]');
  if (plan.record) {
    assert.match(action.prev().text(), /参考玩家记录/);
    assert.ok(action.text().includes(plan.record));
    assert.ok(panel.find(ref.attr('href')).next('p').find('a[href^="http"]').length, f.number);
  } else {
    assert.equal(ref.length, 0);
    assert.match(action.prev().text(), /按技能推演/);
  }
  if (f.stage === '1.8') {
    assert.equal(action.parent().attr('open'), undefined);
    assert.match(action.prev().text(), /通关后/);
  }

  for (const m of members) {
    const body = panel.find('#' + m.id);
    const row = panel.find('.kit-list tbody th a[href="#' + m.id + '"]').closest('tr');
    assert.equal(body.length, 1);
    assert.equal(row.length, 1, m.id);
    assert.equal(panel.find('.formation [data-member="' + m.identity + '"]').attr('href'), '#' + m.id);
    for (const value of [m.skills, m.support, m.gear, ...m.active, ...m.passive]) {
      assert.ok(row.text().includes(value), m.id + ' 清单 ' + value);
      assert.ok(body.text().includes(value), m.id + ' 详情 ' + value);
    }
    for (const value of [m.swap, m.slots, m.jp, m.change]) assert.ok(body.text().includes(value), m.id + value);
    const training = url(body.find('.full-training').attr('href'));
    assert.equal(training.searchParams.get('formation'), f.id, m.id);
    const profile = page(training.pathname);
    const back = profile('.party-index li[data-formation="' + f.id + '"] .party-kit[href="' + m.href + '"]');
    assert.equal(back.length, 1, '配置往返 ' + m.id);
    for (const slot of [...m.active, ...m.passive]) {
      const name = masteryName(slot);
      const href = data.sections[name].href;
      assert.equal(body.find('a[href="' + href + '"]').length, 1);
      assert.ok(page(href)('.build-uses[data-item="' + name + '"] a[href="' + m.href + '"]').length, m.id + name);
    }
    seats++;
  }
}

for (const key of ['6.1', '6.2']) {
  const base = data.sections[key].href;
  const $ = page(base);
  checkLinks($, '.build-uses', base);
  for (const el of $('.build-uses').toArray()) {
    const item = $(el).attr('data-item');
    const links = $(el).find('a');
    assert.ok(links.length);
    for (const node of links.toArray()) {
      const target = url($(node).attr('href'));
      assert.ok(page(target.pathname)(target.hash).text().includes(item), item + ' ' + target.hash);
      references++;
    }
  }
}
assert.equal(seats, 276);
assert.ok(windows >= 129);
const hub = '/games/octopath-traveler-0/';
for (const file of readdirSync('dist' + hub, { recursive: true })) {
  if (!file.endsWith('index.html')) continue;
  const href = hub + file.replaceAll('\\', '/').slice(0, -'index.html'.length);
  const $ = page(href);
  $('h1,h2,h3,h4,summary,th,dt,nav a,main a,option,.build-title strong,p > strong:first-child').each((i, el) => {
    assert.doesNotMatch($(el).text(), /怎么|怎样|什么|[？?]|如何|哪|谁|几[套次个人列项]|是否|还是|能否/, href);
  });
}
console.log('静态页面已核对 ' + names.length + ' 个搜索直达项、' + seats + ' 处配装往返、' + windows +
  ' 个出场或调整说明、' + references + ' 条附录反查、' + links + ' 个链接。');
