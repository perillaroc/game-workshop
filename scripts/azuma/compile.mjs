import assert from 'node:assert/strict';
import { stringify } from 'yaml';
import { searchFiles, splitSearch } from './search.mjs';
import { digest } from '../guides/files.mjs';
import { config, docFile, edition, game, id, pages, routes, sections, v2 } from './catalog.mjs';

export const snapshot = 'src/data/azuma/manifest.json';
export const registration = 'src/content/games/' + id + '.yaml';
const assets = 'public/guides/azuma/';
const bundles = ['names', 'map', 'party', 'food', 'village', 'skills', 'checks', 'bookmarks', 'targets'];
const dataFile = name => assets + 'data/' + name + '.json';
const figures = Object.entries(v2.chapters).flatMap(([key, p]) =>
  p.figures.map(name => (key === 'C1' ? 'choices/' : 'figures/') + name + '.svg'));
export const managed = new Set([snapshot, registration, ...searchFiles, 'src/data/azuma/chapters.json', 'src/data/azuma/choices.json',
  ...pages.map(docFile), ...bundles.map(dataFile), ...[...figures, 'cover.svg'].map(f => assets + f)]);

const encode = obj => JSON.stringify(obj) + '\n';
const seal = obj => ({ ...obj, integrity: digest(JSON.stringify(obj)) });
export function verify(manifest, updating = false) {
  assert(manifest?.schema === edition.schema && manifest?.gameId === id, '不支持的龙之天地快照版本');
  const { integrity, ...content } = manifest;
  assert.equal(seal(content).integrity, integrity, '龙之天地快照摘要错误');
  const names = Object.keys(manifest.files);
  const registered = new Set(names);
  // Append-only additions can be populated during an explicit source import.
  // Removed or unregistered files require a deliberate migration.
  assert(!registered.has(snapshot) && names.every(x => managed.has(x)) &&
    [...managed].every(x => x === snapshot || registered.has(x) || (updating && searchFiles.includes(x))),
    '受管清单变化，请核对新旧地址及快照');
  return manifest;
}

function frontmatter(r, p, section) {
  const data = {
    title: r.title, description: p.summary, gameId: id, draft: false,
    gameVersion: edition.version, verifiedAt: edition.verifiedAt,
    sidebar: { order: r.order, label: r.title },
    handbook: { section, title: r.title, anchor: p.code, descriptionInBody: true },
  };
  return '---\n# 由原稿生成，编辑方法见 docs/guides.md。\n' + stringify(data, { lineWidth: 0 }) + '---\n\n';
}

function sumCounts(chapters) {
  const totals = {};
  for (const p of chapters) for (const [key, count] of Object.entries(p.counts)) {
    totals[key] = (totals[key] ?? 0) + count;
  }
  return totals;
}

function targetsFor(chapters) {
  const owners = new Map(), lookup = Object.create(null);
  for (const [i, p] of chapters.entries()) {
    const r = routes[i];
    assert(r && p.key === r.key && p.code === v2.chapters[p.key].anchors[0], '导出顺序或章首变化 ' + p.key);
    const tags = [p.code, ...Array.from(p.html.matchAll(/\bid="([^"]+)"/g), m => m[1])];
    for (const tag of tags) {
      assert(!owners.has(tag), '重复目标 ' + tag);
      owners.set(tag, r.href);
      if (!r.spoiler && !/^(line-|sec-|fig-)/.test(tag)) lookup[tag] = i;
    }
    for (const tag of v2.chapters[p.key].anchors) assert.equal(owners.get(tag), r.href, '旧锚点缺失 ' + tag);
  }
  for (const [i, p] of chapters.entries()) {
    let count = 0;
    for (const [, href, tag] of p.html.matchAll(/<a href="((?:\/games\/[^"#]+)?)#([^"]+)"/g)) {
      assert.equal(owners.get(tag), href || routes[i].href, p.key + ' 缺目标 ' + tag);
      count++;
    }
    assert.equal(count, p.counts.links ?? 0, p.key + ' 链接数变化');
  }
  return lookup;
}

// The atlas often names a reward as plain text. Add a reverse link only for
// unambiguous recipe/building names, preserving the book's own links and counts.
function pointLinks(bundles, lookup, keyByTag) {
  const candidates = new Map();
  for (const list of [bundles.food.menu, bundles.food.potion, bundles.village.build]) {
    for (const [name, { a }] of Object.entries(list)) {
      if (a in lookup) candidates.set(name, candidates.has(name) ? null : pages[lookup[a]].href + '#' + a);
    }
  }
  const edits = new Map();
  for (const [, tag, , , , , , reward] of bundles.map.points) {
    const key = keyByTag(tag);
    if (!key || !reward || /[<>&]/.test(reward)) continue;
    const content = reward.split('、').map(name => {
      const href = candidates.get(name);
      return href ? `<a data-az-cross href="${href}">${name}</a>` : name;
    }).join('、');
    if (content === reward) continue;
    if (!edits.has(key)) edits.set(key, new Map());
    edits.get(key).set(tag, { reward, content });
  }
  return (p) => {
    const items = edits.get(p.key);
    if (!items) return p.html;
    return p.html.replace(/<tr\b[^>]*>[\s\S]*?<\/tr>/g, tr => {
      const tag = /<a id="(pt-[^"]+)"><\/a>/.exec(tr)?.[1];
      const edit = items.get(tag);
      return edit ? tr.replace('<td>' + edit.reward + '</td>', '<td>' + edit.content + '</td>') : tr;
    });
  };
}

// Derive map filters from the manuscript's own revisit tables. Matching words
// in the description would also include many incidental mentions of a tool.
function toolRoutes(data, lookup) {
  const { map, food, village, skills }=data.bundles;
  const key = tag => {
    const page = pages[lookup[tag]];
    assert(page, '工具数据缺少正文位置 ' + tag);
    return page.key;
  };
  const byTag = new Set(map.points.map(row=>row[1]));
  const revisit = data.chapters.find(p=>p.key==='附录G.4').html;
  const abilities = {};
  for (const html of revisit.split('<h2 ').slice(1)) {
    const name = />(鼓|剑|扇|伞|鬼面|锡杖) · /.exec(html.split('</h2>')[0])?.[1];
    if (!name) continue;
    const tags = [...new Set(Array.from(html.matchAll(/#g-(pt-[^"]+)"/g), m=>m[1]))];
    for(const id of tags) assert(byTag.has(id), name+' 的回访目标已变动 '+id);
    abilities[name]=tags;
  }
  assert.equal(Object.keys(abilities).length,6);
  const book = new Map([...Object.entries(food.menu),...Object.entries(food.potion),...Object.entries(village.build)]);
  const rewards = {};
  for (const row of map.points) for (const name of row[7].split('、')) {
    const a = book.get(name)?.a;
    if (a) rewards[name] = [key(a),a];
  }
  const pagesFor = keys => Object.fromEntries([...new Set(keys)].map(k => [k, pages.find(p=>p.key===k).file+'/']));
  const areas = map.points.map(row => key(row[1]));
  const links = tags => {
    const owners=Object.fromEntries(tags.map(t=>[t,key(t)]));
    return { owners, paths:pagesFor(Object.values(owners)) };
  };
  const bill = (bundle, items) => ({ ...bundle, ...links([...items.map(r=>r.a),...Object.values(bundle.mats),...Object.values(bundle.cost).map(r=>r[1])]) });
  const figures = {};
  for (const p of data.chapters.slice(0,-1)) for (const fig of v2.chapters[p.key].figures) {
    if (village.plans.some(r=>r.fig===fig)) figures[fig] = pages.find(r=>r.key===p.key).file+'/#fig-'+fig;
  }
  return { ...data.bundles,
    map:{ ...map, areas, abilities, rewards, paths:pagesFor([...areas,...Object.values(rewards).map(r=>r[0])]) },
    food:bill(food,[...Object.values(food.menu),...Object.values(food.potion)]),
    village:{ ...bill(village,Object.values(village.build)),figures },
    skills: { ...skills, ...links(skills.sp.map(r=>r[0])) },
  };
}

// A middle dot can occupy only half the width of a CJK ideograph. Preserve
// the manuscript text while assigning one equal cell to each plot position.
function winterGrid(html) {
  let rows=0;
  const result=html.replace(/^(?:[宅药摊·]{12})$/gm, line=>{
    rows++;
    const cells=Array.from(line,c=>`<span data-lot="${c}">${c}</span>`).join('');
    return '<span class="az-lot-row">'+cells+'</span>';
  });
  assert.equal(rows,8,'请核对冬村小地块的 12 × 8 布局');
  return result;
}

export function compile(data) {
  assert(data.schema === edition.schema && data.chapters.length === routes.length, '导出清单版本或数量不符');
  const out = new Map();
  const save = (file, text) => {
    assert(managed.has(file) && !out.has(file), '未知或重复输出 ' + file);
    assert(!/(?:file:\/\/|[A-Za-z]:[\\/]+(?:Users|project)|工作资料[\\/]|攻略源文档[\\/])/.test(text), '本机路径泄露 ' + file);
    out.set(file, text.replace(/\r\n/g, '\n').trimEnd() + '\n');
  };
  const lookup = targetsFor(data.chapters);
  const main = data.chapters.slice(0, -1);
  const enrich = pointLinks(data.bundles, lookup, tag => pages[lookup[tag]]?.key);
  const entries = [];
  const sources = {};
  for (const [i, p] of data.chapters.entries()) {
    const r = routes[i];
    sources[p.key] = p.source;
    if (r.spoiler) {
      save('src/data/azuma/choices.json', encode({ code: p.code, html: p.html, bookmarks: data.choicesBookmarks }));
      continue;
    }
    const part = sections.findIndex(s => r.file.startsWith(s.id + '/'));
    const section = game.guideGroups.find(s => s.id === r.file.slice(0, r.file.lastIndexOf('/')))?.label;
    assert(part >= 0 && section, '目录未配置 ' + r.file);
    entries.push({ key: r.key, code: p.code, part, title: r.title, href: r.href, level: r.level, toc: p.toc });
    const body=r.key==='2.9'?winterGrid(enrich(p)):enrich(p);
    save(docFile(r), frontmatter(r, p, section) +
      `<div class="az-article" data-az-chapter="${r.key}">\n${body.replace(/data-check="(goal-[^"]+)"/g, 'id="$1" data-check="$1"')}\n</div>`);
  }
  save(registration, '# 由原稿生成，分组见 scripts/azuma/game.yaml。\n' + config('game.yaml'));
  save('src/data/azuma/chapters.json', '[\n' + entries.map(e => JSON.stringify(e)).join(',\n') + '\n]');
  for (const [file, text] of Object.entries(data.assets)) save(assets + file, text);
  for (const [key, content] of Object.entries(toolRoutes(data, lookup))) save(dataFile(key), encode(content));
  save(dataFile('targets'), encode({ items: entries.map(e => [e.key, e.href, e.title, e.code]), lookup }));
  for (const [tag, alias] of data.bundles.names.names) {
    assert(tag in lookup && alias in lookup, '异名索引缺少目标 ' + tag);
  }
  for (const [name, tag] of data.bundles.names.direct) assert(tag in lookup, '直达记录无目标 ' + name);
  splitSearch(data.bundles, lookup).forEach((shard, i) => save(searchFiles[i], encode(shard)));
  const manifest = seal({
    schema: edition.schema, gameId: id, edition, main: sumCounts(main), choices: data.chapters.at(-1).counts,
    sources, files: Object.fromEntries([...out].map(([file, text]) => [file, digest(text)])),
  });
  save(snapshot, JSON.stringify(verify(manifest), null, 2));
  return out;
}
