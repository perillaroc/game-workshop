import {
  el,
  btn,
  block,
  p,
  select,
  options,
  strong,
  tables,
  grid,
  field,
  facts,
  chapterLink,
  tableLink,
  link,
} from './ui.mjs';
import { isSpoiler } from './shared.mjs';

export async function buddies(params) {
  const db = await tables(0, 19, 20, 23, 24, 25, 26, 27, 319, 320);
  const cast = db[319],
    jobs = db[0];
  const find = (id) => cast.find((row) => row[0] === id);
  return (root) => {
    const start = find(params.get('id'));
    const initial = params.has('job') ? jobs[params.get('job')]?.[1] : null;
    const job = select('buddy-job', [['', '全职业'], ...jobs.map((r) => r[1])], start ? '' : initial);
    const name = select('buddy-name', []);
    const star = select(
      'buddy-star',
      [1, 2, 3, 4, 5].map((n) => [n, n + ' 星']),
      5
    );
    const portrait = el('section', { id: 'member', 'aria-label': '人物资料' });
    const heading = el('h2', { tabindex: -1, id: 'profiles' }, '伙伴名册');
    const scene = select('team-scene', ['主线', '首领', '采集', '制作'], '主线');
    const target = select('team-target', []);
    const squad = block('team-result');
    root.replaceChildren(
      block('folio-line', heading, link('#teams', '直接查看配队 ↓')),
      block('folio-tools', field('职业', job), field('伙伴', name), field('岛屿发展水平', star)),
      portrait,
      el('h2', { id: 'teams' }, '同行安排'),
      p('只计已正式恢复或加入的伙伴。岛上的清障人数与出发时的同行人数分开计算。'),
      block('folio-tools', field('场合', scene), field('节点或对象', target)),
      squad,
      block(
        'folio-actions',
        chapterLink('05.01', '阅读同行篇'),
        chapterLink('06.07', '迁入与轮住'),
        link('#profiles', '返回名册 ↑')
      )
    );
    let reveal = false;
    function show() {
      const id = name.value,
        m = find(id);
      if (!m) return;
      if (isSpoiler(m) && !reveal) {
        const show = btn('展开片尾伙伴', () => {
          reveal = true;
          showProfile();
          portrait.querySelector('h3').focus();
        });
        portrait.replaceChildren(block('folio-panel', p('B50 的身份与入队事件涉及片尾。'), show));
        return;
      }
      showProfile();
    }
    function showProfile() {
      const id = name.value,
        m = find(id);
      const member = (n) => db[n].find((row) => row[0] === id);
      const r = member(19),
        extra = member(320),
        boost = member(23);
      const limit = +star.value;
      const chain = db[20].filter((row) => row[0] === id);
      const earliest = /^\d+$/.test(m[8]) ? '第 ' + m[8] + ' 章起' : m[8];
      const needs = +boost[10]
        ? boost[10] + ' 件 ' + boost[11] + '，' + limit + ' 星合计 ' + boost[11 + limit] + ' 女神草。'
        : '加入即已强化完毕。';
      const links = block(
        'folio-actions',
        chapterLink(id, '阅读人物条目'),
        tableLink('C19', '取得资料', id, 0),
        tableLink('F20', '交往与配方', id, 0),
        tableLink('C23', '各星用草', id, 0),
        tableLink('C20', '信赖记录', id, 0)
      );
      portrait.replaceChildren(
        block(
          'folio-panel',
          el('h3', { tabindex: -1 }, m[0] + '　' + m[1] + ' · ' + m[2]),
          p(strong(earliest), '　', m[7], '　', m[11]),
          facts([
            ['入手', m[9] === '无' ? m[13] : [strong(m[9]), '　', m[13]]],
            ['正式加入', m[14]],
            ['同行', r[12] + '。' + m[26]],
            ['工具与装备', [r[13], el('br'), r[14]]],
            ['强化', [strong(needs), boost[3] + ' ' + boost[9] + '。' + boost[18]]],
            ['轮住', extra[4] + '。' + extra[15]],
            ['喜爱', extra[7]],
            ['纪念物', m[20] + ' · ' + m[21]],
          ])
        ),
        grid(
          m[1] + '的信赖成长',
          ['信赖度', '参考点', '类型', '效果', '触发'],
          chain.map((t) => t.slice(3, 8))
        ),
        p('只靠赠礼的满信赖参考　', m[16], '，或 ', m[17], '。'),
        el(
          'details',
          {},
          el('summary', {}, '查看多语姓名与工作台资格'),
          facts([
            ['姓名', m.slice(27, 32).join(' ／ ')],
            ['工作台', extra[13]],
            ['配方候选', extra[14]],
            ['门牌示例', extra[6]],
          ])
        ),
        links
      );
    }
    function candidates(id) {
      const group = cast.filter((m) => !job.value || job.value === m[2]);
      name.replaceChildren(
        ...options(
          group.map((m) => [m[0], m[0] + '　' + (isSpoiler(m) ? '片尾伙伴' : m[1] + ' · ' + m[2])]),
          id
        )
      );
      show();
    }
    function jump(row) {
      job.value = '';
      candidates(row[0]);
      heading.focus();
      heading.scrollIntoView({ block: 'start' });
    }
    function members(names) {
      if (!names || names === '—' || names === '无') return '独行或暂无新增成员';
      return block(
        'folio-actions',
        names.split(/[、／]/).map((n) => {
          const m = cast.find((x) => x[1] === n);
          return m ? btn(n, () => jump(m)) : n;
        })
      );
    }
    function draw() {
      const val = target.value;
      const rows = db[24],
        overview = scene.value;
      if (overview === '主线') {
        const r = rows.find((r) => r[2] === val);
        const output = () => {
          const alternates = cast.filter(
            (m) =>
              /^\d+$/.test(m[8]) &&
              +m[8] <= '一二三四五六七'.indexOf(r[1]) + 1 &&
              !r[7].split('、').includes(m[1]) &&
              m[7] !== '随机'
          );
          squad.replaceChildren(
            facts([
              ['清障要求', r[4] === '—' ? '本节点无人数门槛' : r[4] + ' 人，独行仍需先满足清障人数'],
              ['本段新增', r[5] === '—' ? '无需新增' : members(r[5])],
              ['路线累计', r[6] + ' 人'],
              ['路线名单', r[7] === '—' ? '尚未安排' : members(r[7])],
              ['行动', r[8]],
            ]),
            p('路上可以独行。清障前可换用已正式入队的伙伴，先核对地点、挑战和恢复条件。'),
            alternates.length
              ? el(
                  'details',
                  {},
                  el('summary', {}, '按最早章节初筛的替补人选'),
                  p('章节只表示最早开放时间。点选姓名核对各自条件。'),
                  members(alternates.map((m) => m[1]).join('、'))
                )
              : '',
            block('folio-actions', chapterLink(r[2], r[2] + ' 主线原节'), tableLink('C24', '剧情与清障'))
          );
        };
        if (isSpoiler(r)) squad.replaceChildren(btn('展开后期安排', output));
        else output();
      } else if (overview === '首领') {
        squad.replaceChildren(
          ...db[25]
            .filter((r) => r[0] === val)
            .map((r) =>
              block(
                'folio-panel',
                el('h3', {}, r[1]),
                members(r[3]),
                r[4] !== '—' ? p('来源　' + r[4]) : null,
                p(r[5]),
                p(r[6])
              )
            )
        );
      } else if (overview === '采集') {
        const set = db[26].filter((r) => r[2] === val);
        squad.replaceChildren(
          p(strong(set[0][5]), '　', set[0][6]),
          p(set[0][10]),
          facts(set.map((r) => [r[7], [r[8] === '—' ? null : members(r[8]), r[9]]]))
        );
      } else {
        const r = db[27].find((row) => row[1] === val);
        squad.replaceChildren(
          p(strong(r[2]), '　参考制作力 ' + r[3] + '　' + r[4]),
          facts([
            ['主选', [members(r[6]), r[7] + ' · 满信赖 ' + r[8]]],
            ['另选一人', [members(r[9]), r[10]]],
            ['独自制作', '按配方自备材料，先看没有助手加成时的制作力与品质预览。'],
            ['委托', r[11]],
          ]),
          block(
            'folio-actions',
            tableLink('C50', '查看配方 ' + r[1], r[1], 0),
            tableLink('C27', '制作助手与试单', r[1], 1)
          )
        );
      }
    }
    function choose() {
      const scenes = {
        主线: db[24].map((r) => [r[2], r[2] + '　' + (isSpoiler(r) ? '后期节点' : r[3])]),
        首领: db[25].map((r) => [r[0], r[0]]),
        采集: db[26].map((r) => [r[2], r[1] + ' · ' + r[3]]),
        制作: db[27].map((r) => [r[1], r[0] + ' · ' + r[2]]),
      };
      target.replaceChildren(...options([...new Map(scenes[scene.value])]));
      draw();
    }
    job.onchange = () => candidates();
    name.onchange = star.onchange = show;
    scene.onchange = choose;
    target.onchange = draw;
    candidates(start?.[0]);
    choose();
    if (location.hash === '#teams') document.getElementById('teams').scrollIntoView();
  };
}
