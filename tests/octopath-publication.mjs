import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load } from 'cheerio';
import { inspectPublished } from '../scripts/octopath-published-urls.mjs';
import { readOctopathData } from '../scripts/guides/files.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const inventory = readOctopathData('content-inventory.json');
const baseline = readOctopathData('url-baseline.json');
const legacy = readOctopathData('anchors.json');
const addresses = new Map(inventory.sections.map(s => [s.id, s.href]));
const columns = ['第一列', '第二列', '第三列', '第四列'];
const ranks = ['前排', '后排'];
const compact = text => text.replace(/\s+/g, '');

// The archive supplies public addresses. The expected seats, partners and skills come from the manuscript.
function sectionsOf(source) {
  const sections = [];
  for (const block of source.replace(/\r\n/g, '\n').split(/^(?=#{2,6}[ \t])/m)) {
    const [heading, ...lines] = block.split('\n');
    const match = /^#{2,6}[ \t]+(\d+(?:\.\d+)+)\s+(.+)$/.exec(heading);
    if (match) sections.push({ number: match[1], title: match[2].trim()
      .replace('入队先做什么', '入队起步与上场条件').replace('临时剑手离队时换谁', '临时剑手离队后的接替人选'), lines });
  }
  return sections;
}

function cells(line) {
  assert.match(line.trim(), /^\|.*\|$/, line);
  return line.trim().slice(1, -1).split(/(?<!\\)\|/).map(cell => cell.trim());
}

function plain(markdown) {
  return markdown.replace(/\[\[#([^\]]+)\]\]/g, (_, target) => target.replaceAll('\\|', '|').split('|').at(-1))
    .replace(/\[([^\]]+)\]\([^\s)]+\)/g, '$1').replaceAll('**', '').replace(/^[-*]\s+/, '').trim();
}

function containsText(rendered, markdown, section) {
  const expected = compact(plain(markdown)).replace('同列怎样轮换', '同列轮换');
  assert.ok(rendered.includes(expected), section + ' 缺少原稿内容「' + markdown + '」');
}

function pageAt(dist, route) {
  return load(readFileSync(path.join(dist, route.split('#')[0], 'index.html'), 'utf8'));
}

function seatFromCell(cell, section) {
  if (cell === '空' || cell === '空位') return null;
  const match = /^\[\[#([45]\.\d+)\s+([^\]|]+?)(?:\\\|([^\]]+))?\]\]$/.exec(cell);
  assert.ok(match && addresses.has(match[1]), section + ' 无法定位站位 ' + cell);
  const href = addresses.get(match[1]);
  const url = new URL(href, 'https://guide.invalid');
  if (match[1].startsWith('5.')) url.searchParams.set('formation', section.split('#')[1]);
  return { number: match[1], name: match[3] ?? match[2], href: url.pathname + url.search + url.hash };
}

function verifyBoard($, panel, part, tableAt, reverse) {
  const address = addresses.get(part.number);
  const id = address.split('#')[1];
  const board = panel.find('.formation');
  assert.equal(board.length, 1, part.number);
  assert.equal(board.attr('data-formation'), id, part.number);
  assert.deepEqual(cells(part.lines[tableAt]), ['开战站位', ...columns], part.number);
  const pairs = board.find('ol > li');
  assert.deepEqual(pairs.find('.pair-heading').map((_, el) => $(el).text()).get(), columns, part.number);
  const rows = ranks.map((rank, i) => {
    const [label, ...slots] = cells(part.lines[tableAt + 2 + i]);
    assert.equal(label, rank, part.number);
    assert.equal(slots.length, columns.length, part.number + ' ' + rank);
    return slots.map(cell => seatFromCell(cell, address));
  });
  for (const [column, label] of columns.entries()) {
    const pair = pairs.eq(column);
    assert.deepEqual(pair.find('dt').map((_, el) => $(el).text()).get(), ranks, address);
    assert.equal(pair.find('dd').length, 2, address);
    for (const [row, rank] of ranks.entries()) {
      const member = rows[row][column];
      const partner = rows[1 - row][column];
      const slot = pair.find('dd').eq(row);
      const location = part.number + ' ' + label + rank;
      assert.equal(slot.text().trim(), member?.name ?? '空位', location);
      assert.equal(slot.find('a').length, member ? 1 : 0, location);
      const link = slot.find('a');
      assert.equal(link.attr('data-profile'), member?.href, location);
      if (member && panel.find('.team-build').length) {
        const target = '#kit-' + part.number.replaceAll('.', '-') + '-' + link.attr('data-member');
        assert.equal(link.attr('href'), target, location);
        const profile = panel.find(target + ' .full-training');
        const url = new URL(member.href, 'https://guide.invalid');
        url.searchParams.set('formation', id);
        assert.equal(profile.attr('href'), url.pathname + url.search + url.hash, location);
      } else assert.equal(link.attr('href'), member?.href, location);
      if (member && reverse.has(member.number)) reverse.get(member.number).push({
        id, stage: part.number.split('.').slice(0, 2).join('.'), href: address, position: label + ' · ' + rank,
        partner: '同列' + (partner?.name ?? '空位'), partnerHref: partner?.href,
      });
    }
  }
  return rows.map(row => row.map(member => member?.name ?? null));
}

function verifyStagePages(dist, sections, reverse) {
  const boards = new Map();
  const notes = [], details = [], loadouts = [];
  const stages = sections.filter(s => /^1\.[1-9]\d*$/.test(s.number));
  assert.deepEqual(stages.map(s => s.number), inventory.coverage.map(s => s.section));
  for (const stage of stages) {
    const $ = pageAt(dist, addresses.get(stage.number));
    const parts = sections.filter(s => s.number.slice(0, s.number.lastIndexOf('.')) === stage.number);
    assert.deepEqual($('[data-stage-panel]').map((_, e) => $(e).attr('data-stage-panel')).get(), parts.map(s => s.number));
    for (const part of parts) {
      const panel = $('[data-stage-panel="' + part.number + '"]');
      assert.equal(compact(panel.find('h2').text()), compact(part.number + part.title));
      const tables = part.lines.flatMap((line, i) => /^\|\s*开战站位\s*\|/.test(line) ? [i] : []);
      assert.equal(panel.find('.formation').length, tables.length, part.number);
      if (tables.length) {
        assert.equal(tables.length, 1, part.number);
        boards.set(part.number, verifyBoard($, panel, part, tables[0], reverse));
      } else {
        notes.push(part.number);
        const body = panel.find('details');
        assert.match(body.find('summary').text(), /剧透/, part.number);
        for (const line of part.lines.filter(Boolean)) containsText(compact(body.text()), line, part.number);
      }
      const children = sections.filter(s => s.number.slice(0, s.number.lastIndexOf('.')) === part.number);
      assert.deepEqual(panel.find('h3').map((_, e) => compact($(e).text())).get(), children.map(s => compact(s.number + s.title)));
      for (const child of children) {
        const anchor = addresses.get(child.number).split('#')[1];
        const wrapper = panel.find('[id="' + anchor + '"]').nextAll('.sl-heading-wrapper').first();
        const label = child.title.split(/\s+/)[0];
        assert.equal(wrapper.closest('details').children('summary').text(), label, child.number);
        assert.equal(compact(wrapper.find('h3').text()), compact(child.number + child.title));
        const body = compact(wrapper.nextUntil('.sl-heading-wrapper').text());
        for (const line of child.lines.filter(line => line.trim() && !/^\|\s*:?-{3}/.test(line))) {
          for (const item of line.startsWith('|') ? cells(line) : [line]) containsText(body, item, child.number);
        }
        if (label === '搭档详解') details.push(child.number);
        else { assert.equal(label, '逐人配装'); loadouts.push(child.number); }
      }
    }
  }
  const expectedIds = type => inventory.sections.filter(s => s.type === type).map(s => s.id);
  assert.deepEqual([...boards.keys()], inventory.coverage.flatMap(s => s.formations));
  assert.deepEqual(notes, expectedIds('note'));
  assert.deepEqual(details, expectedIds('pair-guide'));
  assert.deepEqual(loadouts, expectedIds('loadout'));
  return { boards, details: details.length, loadouts: loadouts.length, notes: notes.length, stages: stages.length };
}

function verifySkills($, part) {
  const table = part.lines.filter(line => line.startsWith('|'));
  const bullets = part.lines.filter(line => /^-\s+\*\*/.test(line));
  assert.notEqual(Boolean(table.length), Boolean(bullets.length), part.number + ' 战技格式');
  const rows = table.length ? table.slice(2) : bullets;
  const cards = $('.training-skill');
  assert.equal(cards.length, rows.length, part.number);
  for (const [i, raw] of rows.entries()) {
    const card = cards.eq(i);
    let name, sp, text;
    if (table.length) {
      const [label, cost, advice, mastery] = cells(raw);
      name = plain(label);
      sp = cost.match(/^(\d+)(?:\s*SP|$)/i)?.[1];
      text = [cost.replace(/^\d+(?:\s*SP|$)[\s，。；、：:]*/i, ''), advice];
      if (mastery) assert.equal(card.find('.skill-mastery').text(), ['是', '可'].includes(mastery) ? '可从本人制作精粹' : '本人不可制作精粹', name);
    } else {
      const match = /^-\s+\*\*(.+?)\*\*[。.]?\s*(.+)$/.exec(raw);
      assert.ok(match, raw);
      const label = plain(match[1]);
      name = label.replace(/[，：:]\s*\d+\s*SP$/i, '');
      sp = label.match(/[，：:]\s*(\d+)\s*SP$/i)?.[1];
      text = [match[2]];
    }
    assert.equal(card.find('.skill-name').text(), name, part.number);
    const cost = card.find('.skill-cost').text();
    if (sp !== undefined) assert.equal(compact(cost), sp + 'SP', name);
    else {
      assert.match(cost, /(?:当前|剩余)\s*SP/, name);
      containsText(compact(plain(raw)), cost, name);
    }
    for (const fragment of text) containsText(compact(card.text()), fragment, part.number + ' ' + name);
    const hrefs = card.find('a').map((_, el) => $(el).attr('href')).get();
    for (const [, href] of raw.matchAll(/\]\((https?:\/\/[^\s)]+)\)/g)) assert.ok(hrefs.includes(href), name + ' ' + href);
  }
  return { format: table.length ? 'table' : 'list', count: rows.length };
}

export function verifyManuscript(dist, source) {
  const sections = sectionsOf(source);
  const actors = sections.filter(s => /^5\.[1-9]\d*$/.test(s.number));
  assert.deepEqual(actors.map(a => a.number), inventory.sections.filter(s => s.type === 'companion').map(s => s.id));
  const reverse = new Map(actors.map(a => [a.number, []]));
  const { boards, stages, notes, details, loadouts } = verifyStagePages(dist, sections, reverse);
  const formats = { table: 0, list: 0 };
  let skills = 0;
  for (const actor of actors) {
    const $ = pageAt(dist, addresses.get(actor.number));
    assert.equal($('main h1').text(), actor.title, actor.number);
    const parts = sections.filter(s => s.number.slice(0, s.number.lastIndexOf('.')) === actor.number);
    assert.equal(parts.length, 6, actor.number);
    assert.deepEqual($('.sl-markdown-content h2').map((_, e) => compact($(e).text())).get(), parts.map(s => compact(s.number + s.title)));
    const entries = $('.party-index li[data-formation]').toArray().map(el => {
      const row = $(el);
      return { id: row.attr('data-formation'), stage: row.closest('[data-stage]').attr('data-stage'), href: row.find('.party-name').attr('href'),
        position: row.find('.position').text(), partner: row.find('.partner').text(), partnerHref: row.find('.partner a').attr('href') };
    });
    assert.deepEqual(entries, reverse.get(actor.number), actor.number + ' ' + actor.title + ' 参战反查');
    assert.equal($('.party-empty').length, entries.length ? 0 : 1, actor.number);
    const { format, count } = verifySkills($, parts.find(s => s.number === actor.number + '.3'));
    formats[format]++;
    skills += count;
  }
  assert.deepEqual(formats, { table: inventory.counts.skillTables, list: inventory.counts.skillLists });
  const seats = [...boards.values()].flat(2);
  console.log(stages + ' 阶段、' + boards.size + ' 阵容，' + seats.length + ' 个位置（' + seats.filter(s => !s).length + ' 空位），' +
    [...reverse.values()].flat().length + ' 条同伴反查；' + actors.length + ' 份培养页、' + formats.list + ' 列表/' + formats.table + ' 表格共 ' + skills +
    ' 项战技，' + details + ' 搭档详解、' + loadouts + ' 逐人配装、' + notes + ' 剧情说明均与原稿一致。');
  return boards;
}

export function verifyUrlBaseline(dist) {
  const differences = { missing: [], duplicate: [], added: [], changed: [] };
  const live = inspectPublished(dist, legacy, differences);
  assert.deepEqual(differences, { missing: [], duplicate: [], added: [], changed: [] });
  const original = { headingAnchors: 0, contentAnchors: 0 };
  const added = { headingAnchors: 0, contentAnchors: 0 };
  let renamed = 0;
  for (const [route, old] of Object.entries(baseline.pages)) {
    const page = live.baseline.pages[route];
    assert.ok(page, '缺少旧页面 ' + route);
    const previous = new Set([...old.headingAnchors, ...old.contentAnchors]);
    const current = new Set([...page.headingAnchors, ...page.contentAnchors]);
    for (const id of previous) assert.ok(current.has(id), '缺少旧书签 ' + route + '#' + id);
    for (const kind of Object.keys(original)) {
      original[kind] += old[kind].length;
      added[kind] += page[kind].filter(id => !previous.has(id)).length;
    }
    if (page.title !== old.title) renamed++;
  }
  for (const [from, to] of Object.entries(baseline.redirects)) assert.equal(live.baseline.redirects[from], to, from);
  for (const [kind, targets] of Object.entries(inventory.referenceLinks)) {
    for (const href of targets) assert.ok(live.referenceLinks[kind].includes(href), kind + ' 引用 ' + href);
  }
  console.log(Object.keys(baseline.pages).length + ' 个旧页面、' + original.headingAnchors + ' 个标题及 ' + original.contentAnchors +
    ' 个正文书签、' + Object.keys(legacy).length + ' 个旧版映射、' + Object.keys(baseline.redirects).length + ' 个旧跳转均可定位。' +
    '原有页面新增 ' + added.headingAnchors + ' 个标题及 ' + added.contentAnchors + ' 个正文书签，' + renamed + ' 个页面的显示标题已更新。');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const source = process.env.OCTOPATH_GUIDE_SOURCE ?? path.resolve(root, '../../games/Octopath Traveler 0/歧路旅人0 角色培养与队伍攻略.md');
  const dist = path.join(root, 'dist');
  verifyManuscript(dist, readFileSync(source, 'utf8'));
  verifyUrlBaseline(dist);
}
