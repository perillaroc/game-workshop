import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { parse, stringify } from 'yaml';
import { validate } from './validate.mjs';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const original = path.resolve(process.env.FORTUNES_GUIDE_SOURCE || path.join(root, '../../games/Fire Emblem Fortunes Weave'));
export const gameId = 'fire-emblem-fortunes-weave';
const base = '/games/' + gameId + '/';
const guide = 'src/content/docs' + base + 'guide';
const dataPath = 'src/data/fortunes';
const snapshot = dataPath + '/library.json';
const read = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
function files(dir, suffix) {
  return existsSync(dir) ? readdirSync(dir, { recursive: true }).filter(p => p.endsWith(suffix))
    .map(p => p.split(path.sep).join('/')).sort() : [];
}
export function loadManuscript(source = original) {
  const facts = Object.fromEntries(files(path.join(source, 'data'), '.json').map(name =>
    [name.slice(0, -5), JSON.parse(read(path.join(source, 'data', name)))]));
  const pages = files(path.join(source, 'articles'), '.md').map(file => {
    const raw = read(path.join(source, 'articles', file));
    const front = raw.match(/^---\n([\s\S]+?)\n---\n/);
    if (!front) throw new Error(file + ' 缺少原稿信息');
    return { ...parse(front[1]), file, body: raw.slice(front[0].length).trim() };
  });
  return { facts, pages };
}
export function compile(model) {
  const { pages, facts } = validate(model);
  const groups = Object.entries(facts.vocabulary.groupLabels).map(([id, label], i) => ({ id, label, order: 10 * (i + 1) }));
  const pageMap = new Map(pages.map(p => [p.id, base + 'guide/' + p.group + '/' + p.id + '/']));
  const outputs = new Map();
  const game = {
    title: '火焰纹章 万紫千红',
    summary: '沿四条主角路线安排行动，查阅含扩充票的角色培养、试作品强化、神祇招募与合流准备。',
    published: true, order: 21, cover: '/images/' + gameId + '.svg',
    guideEntry: pageMap.get('prologue-1'), guideGroups: groups,
  };
  outputs.set('src/content/games/' + gameId + '.yaml', stringify(game));
  const catalog = pages.map(({ body, file, ...p }) => {
    const names = facts.people.find(x => (p.person ?? p.id) === x.id || p.stage && x.id === p.id.split('-')[0]);
    const extra = names ? [names.name, names.jp, names.en] : [];
    const training = p.group === 'people' ? facts.training.find(record => record.id === (p.person ?? p.id)) : null;
    const profile = p.group === 'people' && facts.profiles.find(record => record.id === (p.person ?? p.id));
    const learn = training?.lines.flatMap(line => line.learned.map(([, skill]) => skill)) || [];
    const milestones = training?.lines.flatMap(line => line.learned.map(([rank, name]) => ({
      name, level: facts.vocabulary.terms[line.skill] + ' ' + rank,
    }))) ?? [];
    const keywords = [...new Set([...p.keywords, ...extra, ...learn, ...(profile ? [profile.ability,profile.job,...profile.equip,...profile.seal,...profile.auto,...profile.blaze] : []), ...(training?.secret.map(([,value]) => value) ?? []), ...p.terms.map(t => facts.vocabulary.terms[t])])];
    const stage = facts.progress.find(row => row.id === p.stage);
    const label = stage && ['序幕',facts.vocabulary.routes[stage.route],'战争 · '+ facts.vocabulary.routes[stage.route], '救世'][stage.part];
    const navLabel = stage ? label + ' ' + stage.no + ' · ' + (stage.part >= 2 ? p.title.split('　').at(-1) : stage.title) : p.title;
    const entry = {
      title: p.title, description: p.summary, gameId, gameVersion: 'Ver. 1.2.0 · 扩充票第 1、2 弹',
      draft: false, sidebar: { order: p.order, label: navLabel }, handbook: {
        title: p.title, section: facts.vocabulary.groupLabels[p.group], anchor: 'fw-' + p.id, descriptionInBody: true,
      },
    };
    const shared = '../../../../../../components/fortunes/';
    const intro = 'import Reader from "' + shared + 'Reader.astro";\nimport Notes from "' + shared + 'Notes.astro";';
    const converted = body.replace(/\]\(@([a-z0-9-]+)\)/g, (_, id) => '](' + pageMap.get(id) + ')');
    const mdx = '---\n' + stringify(entry) + '---\n\n' + intro +
      '\n\n<Reader id="' + p.id + '" />\n\n' + converted + '\n\n<Notes id="' + p.id + '" />\n';
    outputs.set(guide + '/' + p.group + '/' + p.id + '.mdx', mdx);
    const { id, order, title, summary, stage: stageKey, person, group, weapon } = p;
    return { id, order, title, summary, group, stage: stageKey, person, weapon, keywords, milestones, url: pageMap.get(p.id) };
  });
  // The reader only ships interactive controls. Full reference data stays server-side.
  outputs.set(dataPath + '/catalog.json', JSON.stringify(catalog) + '\n');
  const lookup = [
    ...facts.places.map(x=>['atlas',x.name,[x.type,x.region].join(' ')]),
    ...facts.rebuild.map(r=>['rebuild',facts.places.find(z=>z.id===r.town).name,[r.type,r.alias,...r.cost.flat()].join(' ')]),
    ...facts.army.map(a=>['battalions',a.name,a.rank+' '+a.action]),
    ...facts.graces.map(g=>['graces',g.name,g.effects.join(' ')]),
    ...facts.boons.map(b=>['boons',b.name,b.kind]),
    ...facts.classes.map(c => ['classes',c.name,[c.alias,c.en,c.master,...c.benefit].join(' ')]),
    ...facts.armory.map(c => ['armory',c.name,[c.alias,...c.shops.map(([place]) => place)].join(' ')]),
    ...facts.mounts.map(c => ['mounts',c.name,[c.kind,c.food,c.place].join(' ')]),
    ...facts.materials.map(c => ['materials',c.name,c.spots.map(s => s.name).join(' ')]),
    ...facts.profiles.filter(p => p.presents.length || p.other.length).map(p => ['supports',facts.people.find(a => a.id === p.id).name,[...p.presents,...p.other].join(' ')]),
    ...facts.quests.flatMap(q => q.periods.map(t => ['quests', q.name,
      [t.stage.startsWith('p3') ? '救世' : facts.vocabulary.routes[t.stage.slice(3,-3)], q.kind, q.giver, t.place || q.place,
        t.target, q.objective, ...q.rewards].join(' '), t.stage.slice(1,-3)])),
    ...facts.dungeons.map(d => ['dungeons', d.name, Object.values(d.chests).flat().join(' ')]),
    ...facts.paralogues.map(e => ['paralogues', e.name, [facts.people.find(p => p.id === e.person).name,e.place,e.prize,...e.contacts.map(k=>facts.people.find(p=>p.id===k).name)].join(' ')]),
  ];
  outputs.set(dataPath + '/lookup.json', JSON.stringify(lookup) + '\n');
  outputs.set(snapshot, JSON.stringify({ facts, pages }, null, 2) + '\n');
  return outputs;
}

export function synchronize(model, dest = root, check = true) {
  const outputs = compile(model);
  const current = files(path.join(dest, guide), '.mdx').map(file => guide + '/' + file);
  const obsolete = current.filter(p => !outputs.has(p));
  if (obsolete.length) throw new Error('已发布路径缺少迁移说明 ' + obsolete.join(', '));
  const changed = [...outputs].filter(([rel, data]) => !existsSync(path.join(dest, rel)) || read(path.join(dest, rel)) !== data);
  if (check && changed.length) throw new Error('万紫千红快照未同步，请运行 pnpm fortunes:import\n' + changed.map(([p]) => p).join('\n'));
  // Finish validation before touching the last good snapshot. Restore preceding writes on I/O failure.
  const journal = [];
  try {
    for (const [rel, data] of changed) {
      const target = path.join(dest, rel);
      const temp = target + '.fw-tmp-' + process.pid;
      const previous = existsSync(target) ? readFileSync(target) : undefined;
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(temp, data, { flag: 'wx' });
      try {
        renameSync(temp, target);
        journal.push({ target, previous });
      } finally {
        rmSync(temp, { force: true });
      }
    }
  } catch (e) {
    for (const { target, previous } of journal.reverse()) {
      if (previous) writeFileSync(target, previous);
      else rmSync(target, { force: true });
    }
    throw e;
  }
  return changed.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const check = process.argv.includes('--check');
  const local = existsSync(original) && !process.argv.includes('--standalone');
  if (!local && (!check || process.env.FORTUNES_GUIDE_SOURCE && !process.argv.includes('--standalone'))) {
    throw new Error('原稿目录不存在 ' + original);
  }
  const model = local ? loadManuscript() : JSON.parse(read(path.join(root, snapshot)));
  const changed = synchronize(model, root, check);
  if (check && !isDeepStrictEqual(model, JSON.parse(read(path.join(root, snapshot))))) throw new Error('快照内容不一致');
  console.log('万紫千红 · ' + (local ? '本地原稿' : '独立快照') + ' · ' +
    model.pages.length + ' 篇 · ' + model.facts.people.length + ' 人 · ' + model.facts.progress.length +
    ' 个进度位置 · ' + changed + ' 项变化');
}
