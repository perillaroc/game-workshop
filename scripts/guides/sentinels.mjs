import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { stringify } from 'yaml';
import { areas, archives, cast, guide, sentinelId as id } from '../../src/lib/sentinels.mjs';
import { withWriter } from '../handbook-writer.mjs';
import { digest, read, root } from './files.mjs';
import { transaction } from './sync.mjs';

const manuscript = '13 Sentinels Aegis Rim/十三机兵防卫圈 低剧透通关与收集攻略.md';
const chapters = [];
function chapter(start, route, title, description, order, label = title) {
  chapters.push({ start, route, title, description, order, label });
}

chapter('home', 'introduction', '低剧透通关与收集攻略', '按当前进度查提示、教学战和第一次自由选择。', 10, '序章教学与速查');
chapter('itinerary', 'itinerary', '推荐游玩顺序', '从七场教学到最终区域，按最近打完的波次继续。', 5);
chapter('people', 'remembrance/index', '追忆篇 · 人物与进度', '查个人进度、全体进度和各人物分支。', 0, '人物目录与进度');
cast.forEach(({ key, name }, i) => chapter('story-' + key, 'remembrance/' + key, name + ' · 追忆',
  name + '的解锁条件与分支提示。卡住时再展开对应场景的操作。', i + 1, name));
chapter('battle', 'destruction/index', '崩坏篇 · 出击与评价', '查看关卡开放条件，区分过关、额外任务与 S 评价。', 0, '开放条件与评价');
for (const area of areas) chapter('area-' + area, 'destruction/area-' + area, '第 ' + area + ' 区域',
  '逐波核对胜利条件、任务阵容、S 评价和两份秘密文件。', area);
chapter('final', 'destruction/finale', '最终区域与通关后挑战', '最后一战的分工和第 4 区域的轮换。', 4);
chapter('pilots', 'pilots/index', '机兵与队伍', '按战况决定芯片用途、出击顺序与替补。', 0, '芯片投入与轮换');
for (const n of [1, 2, 3, 4]) {
  const team = cast.filter(p => p.generation === n).sort((a, b) => a.number - b.number);
  chapter('pilot-' + team[0].key, 'pilots/generation-' + n, '第 ' + n + ' 代机兵',
    team.map(p => p.name).join('、') + '的起步配置、追加兵装与替补。', n);
}
chapter('collect', 'analysis/index', '探明篇 · 文件与点数', '还差几份文件才能继续，以及怎样取得开启点数。', 0, '文件数量锁与点数');
for (const [kind, info] of Object.entries(archives)) chapter(kind + '-index', 'analysis/' + info.page, info.title,
  '按编号反查' + info.title + '的来源，点开关联人物或波次查看操作。', info.min + 1);
chapter('checklist', 'completion', '完成度、版本与奖杯', '通关前后核对进度、PS4 奖杯和资料出处。', 60);

function check(ok, issue) {
  if (!ok) throw new Error('十三机兵防卫圈：' + issue);
}

const destinations = chapters.map(c => c.route + '.mdx');
const url = c => guide + c.route.replace(/\/index$/, '') + '/';

export function compileSentinels(source) {
  // Resolve every anchor before emitting the first chapter, including forward references.
  const markers = [...source.matchAll(/^<a id="([\w-]+)"><\/a>\n\n/gm)];
  check(markers[0]?.[1] === 'home' && markers[0].index === 0, '缺少首页');
  const anchors = new Map();
  const starts = new Map(chapters.map(c => [c.start, c]));
  const sections = new Map();
  let current;
  for (const [i, marker] of markers.entries()) {
    const key = marker[1];
    check(!anchors.has(key), '重复锚点 ' + key);
    // The standalone book leads with the full route. Resume the original introduction
    // afterwards so the existing #home and #start bookmarks keep their URLs.
    if (key === 'quick-reference') {
      check(current?.start === 'itinerary', '速查目录应紧接推荐游玩顺序');
      current = starts.get('home');
    } else if (starts.has(key)) {
      current = starts.get(key);
      check(current === chapters[sections.size], '章节缺失或顺序变化 ' + key);
      sections.set(current, []);
    }
    const text = source.slice(marker.index + marker[0].length, markers[i + 1]?.index).trim();
    check(text, '空段落 ' + key);
    sections.get(current).push({ key, text });
    anchors.set(key, current);
  }
  check(sections.size === chapters.length, '缺少章节');
  check(anchors.get('start')?.start === 'home', '序章必须保留在速查页');
  check(anchors.get('order-start')?.start === 'itinerary' && anchors.get('order-3-8')?.start === 'itinerary', '推荐游玩顺序缺少起点或终点');
  check(markers.filter(m => m[1].startsWith('rem-')).length === 98, '人物分支数量异常');
  for (const { key, name, number, generation } of cast) {
    const page = anchors.get('pilot-' + key);
    check(page?.route === 'pilots/generation-' + generation &&
      sections.get(page).some(s => s.key === 'pilot-' + key && s.text.startsWith('### ' + name + ' · ' + number + ' 号')),
    '驾驶员与机号不符 ' + name);
  }
  for (const a of areas) for (let i = 1; i <= 10; i++) {
    const key = 'wave-' + a + '-' + String(i).padStart(2, '0');
    check(anchors.get(key)?.start === 'area-' + a, '缺少关卡 ' + key);
  }
  for (const [kind, { min, max }] of Object.entries(archives)) for (let i = min; i <= max; i++) {
    const key = kind + '-' + String(i).padStart(3, '0');
    check(anchors.get(key)?.start === kind + '-index', '缺少条目 ' + key);
  }

  const pages = chapters.map(c => {
    const generation = c.route.startsWith('pilots/generation-');
    const archive = Object.keys(archives).find(kind => c.start === kind + '-index');
    const header = {
      title: c.title, description: c.description, gameId: id, draft: false,
      sidebar: { label: c.label, order: c.order },
      handbook: {
        title: c.title, section: { remembrance: '追忆篇', destruction: '崩坏篇', pilots: '机兵与队伍', analysis: '探明篇' }[c.route.split('/')[0]] || '攻略目录',
        anchor: generation ? path.posix.basename(c.route) : c.start, descriptionInBody: ['home', 'itinerary'].includes(c.start),
      },
    };
    const body = sections.get(c).map(({ key, text }) => {
      const content = text.replace(/\]\(#([^)]+)\)/g, (_, target) => {
        const dest = anchors.get(target);
        check(dest, key + ' 的链接没有目标 ' + target);
        return '](' + (dest === c ? '' : url(dest)) + '#' + target + ')';
      });
      if (/^(file|event)-\d{3}$/.test(key)) {
        const [line, ...after] = content.split('\n');
        return '<div class="sentinel-record" id="' + key + '">\n\n' + line + '\n\n</div>\n' + after.join('\n');
      }
      // The handbook header owns the page anchor. Generation pages retain the first pilot's heading.
      if (key === c.start && !generation) return content.replace(/^#{1,4} [^\n]+\n+/, '');
      return '<a id="' + key + '"></a>\n\n' + content.replace(/^#{2,4} /, '## ');
    });
    if (archive) body.unshift("import Lookup from '../../../../../../components/sentinels/Lookup.astro';\n\n<Lookup initial=\"" + archive + '" />');
    const text = ['---', '# 由原稿生成，编辑方法见 docs/guides.md。', stringify(header).trimEnd(), '---', '', body.join('\n\n').trim(), ''].join('\n');
    return { file: c.route + '.mdx', text, sha256LF: digest(text) };
  });
  const data = { id, sha256LF: digest(source), pages };
  return { ...data, integrity: digest(JSON.stringify(data)) };
}

function validate({ integrity, ...data }, useSource) {
  // Only accept the earlier 29-page snapshot while importing the new chapter.
  const expected = useSource && data.pages?.length === destinations.length - 1
    ? destinations.filter(file => file !== 'itinerary.mdx') : destinations;
  check(data.id === id && data.pages?.length === expected.length && digest(JSON.stringify(data)) === integrity, '快照不完整');
  data.pages.forEach((p, i) => check(p.file === expected[i] && p.sha256LF === digest(p.text), '快照章节无效 ' + p.file));
}

export function syncSentinels({ base = root, env = process.env } = {}) {
  if (!existsSync(path.join(base, 'src/content/games', id + '.yaml'))) return;
  const dir = path.join(base, 'src/content/docs', guide);
  const snapshot = path.join(base, 'src/data/sentinels-guide.json');
  const override = env.SENTINELS_GUIDE_SOURCE;
  const file = override === undefined ? path.resolve(base, '../../games', manuscript) : path.resolve(override);
  const useSource = env.SENTINELS_GUIDE_MODE !== 'snapshot' && (override !== undefined || existsSync(file));
  const allowed = new Set([snapshot, ...destinations.map(name => path.join(dir, name))]);
  const site = { key: 'sentinels' };
  withWriter(snapshot, () => {
    transaction(base, site, null, allowed);
    const previous = existsSync(snapshot) ? JSON.parse(read(snapshot)) : undefined;
    if (previous) validate(previous, useSource);
    if (useSource) check(existsSync(file) && override !== '', '原稿不存在 ' + file);
    const data = useSource ? compileSentinels(read(file)) : previous;
    check(data, '缺少本地原稿及仓库快照');
    const changes = new Map();
    const previousHashes = new Map(previous?.pages.map(p => [p.file, p.sha256LF]));
    for (const p of data.pages) {
      const target = path.join(dir, p.file);
      if (existsSync(target)) check(previousHashes.get(p.file) === digest(read(target)), '生成页被手改 ' + p.file);
      mkdirSync(path.dirname(target), { recursive: true });
      changes.set(target, p.text);
    }
    if (useSource) changes.set(snapshot, JSON.stringify(data, null, 2) + '\n');
    transaction(base, site, changes, allowed);
  });
  return useSource ? file : undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(syncSentinels() ?? '仓库快照', chapters.length, '篇');
}
