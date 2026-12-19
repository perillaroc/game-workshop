import { brief } from './house-text.mjs';
import { pageModel } from './pages.mjs';
import { finalChapters, schools, wars as war } from '../../src/lib/houses.mjs';

// Names identify the event independently of row order. Windows and reward
// conditions live in the manuscript, never in the two rendering components.
const battles = {
  弱者之战: ['dedue', '优先', '杜笃'],
  不被眷顾的人们: ['sylvain', '装备', '希尔凡'],
  金鹿的守护之地: ['lorenz', '装备', '洛廉兹'],
  王国贵族结婚余闻: ['ingrid', '搭档', '英谷莉特、多洛缇雅'],
  赛罗司的剑与盾: ['shamir', '搭档', '萨米亚、阿罗伊斯'],
  赤红谷冒险故事: ['canyon', '装备', '主角'],
  真正的骑士道: ['felix', '装备', '菲力克斯'],
  令人不安的死之连锁: ['raphael', '搭档', '拉斐尔、伊古纳兹'],
  水火不容: ['manuela', '搭档', '汉尼曼、玛努艾拉'],
  不共戴天: ['ashe', '搭档', '亚修、卡多莉奴'],
  看到海的地方: ['flayn', '装备', '芙莲'],
  分隔世界的墙壁: ['hilda', '跨期', '希尔妲、锥里尔'],
  芙朵拉的墙头草们: ['annette', '搭档', '雅妮特、吉尔伯特'],
  藏起来的真面目: ['caspar', '搭档', '梅尔赛德司、卡斯帕尔'],
  湖水的传说: ['leonie', '搭档', '雷欧妮、林哈尔特'],
  和异境的天与地: ['petra', '搭档', '佩托拉、贝尔娜提塔'],
  被抹杀的英雄: ['marianne', '装备', '玛莉安奴'],
  不朽之守护者: ['rhea', '装备', '蕾雅'],
  因果报应: ['ferdinand', '搭档', '菲尔迪南特、莉丝缇亚'],
  仍未跨越天山: ['edelgard', '装备', '艾黛尔贾特'],
  于地底扩散的黑暗: ['hubert', '装备', '修伯特'],
  白银的少女: ['dimitri', '装备', '帝弥托利'],
  沉睡于沙砾的神话: ['claude', '装备', '库罗德'],
  不可原谅的行为: ['hapi', '搭档', '哈琵、巴鲁塔札尔'],
  被诅咒的遗产: ['yuri', '搭档', '尤里斯、康丝坦洁'],
  秘密商人: ['anna', '装备', '安娜'],
};
const tasks = {
  破裂之枪: ['lance', '课题', 'sylvain'],
  '蕾雅 C 支援': ['rhea-c', '前置', 'rhea'],
  '玛莉安奴 C 支援': ['marianne-c', '前置', 'marianne'],
  白鹭杯: ['cup', '散步'],
  分线准备: ['edelgard-c', '建议', 'visit'],
  邀请阿罗伊斯: ['alois', '邀请', 'shamir'],
  同行前: ['visit', '散步'],
  邀请希尔妲: ['invite-hilda', '邀请', 'hilda'],
};
const routes = Object.entries({ ...war, ...schools });

function dates(book, line, date) {
  const ranges = {}, verify = {};
  const fail = () => book.fail(line, '未识别或重复的日历窗口 ' + date);
  function add(key, start, end = start, uncertain) {
    if (!key || ranges[key] || !+start || +start > +end || +end > (finalChapters[key] ?? 12)) fail();
    ranges[key] = [+start, +end];
    if (uncertain) {
      if (+uncertain !== +end + 1 || +uncertain > finalChapters[key]) fail();
      verify[key] = +uncertain;
    }
  }
  const common = date.match(/^第 (\d+)(?:～(\d+))? 章$/);
  const shared = date.match(/^(\d+) 起，截止(.+)$/);
  if (common) add('all', common[1], common[2]);
  else if (shared) {
    for (const piece of shared[2].split('／')) {
      const [, short, last] = piece.match(/^([红银苍翠]) (\d+)$/) ?? [];
      add(Object.keys(war).find(k => war[k][0] === short), shared[1], last);
    }
  } else {
    for (const piece of date.split('／')) {
      const [, name, first, last, uncertain] = piece.match(/^(\S+) (\d+)(?:～(\d+))?(?:（(\d+) 待核）)?$/) ?? [];
      add(routes.find(([, label]) => name === label)?.[0], first, last, uncertain);
    }
  }
  return { ranges, verify };
}

function entry(book, row, category) {
  const [period, action, result] = row.cells.map(brief);
  const [time, task] = period.split(' · ');
  const title = task || (period + action).match(/「([^」]+)」/)?.[1];
  const record = task ? tasks[title] : battles[title];
  if (!record || !result || !action) book.fail(row.line, '未登记的日历事项 ' + period);
  const [id, label, detail] = record;
  const date = time.replace(/^「[^」]+」，/, '');
  const event = {
    id, title, category, paid:category === '扩展票', kind:task ? label : '外传',
    group:task ? '行动' : label, actors:task ? '' : detail, related:task ? detail ?? '' : '',
    line:row.line, period, action, result, ...dates(book, row.line, date),
  };
  if (id === 'lorenz') {
    if (!action.includes('招洛廉兹') || !action.includes('莉丝缇亚无需在场')) book.fail(row.line, '请核对魔杖获得条件');
    event.roles = '必要成员 · 洛廉兹　/　可受益但无需在场 · 莉丝缇亚';
  }
  if (id === 'dedue') {
    event.roles = '开图条件有分歧。归队条件与兵团奖励分别判定。';
    const at = result.indexOf('杜笃存活且通关');
    if (at < 0) book.fail(row.line, '请单列杜笃归队剧情');
    event.story = result.slice(at);
    event.result = result.slice(0, at);
  }
  if (id === 'hilda') {
    const at = result.indexOf('银雪建议');
    if (at < 0 || !event.verify.ss) book.fail(row.line, '请复核银雪跨期外传的争议日期');
    event.silver = result.slice(at).split('红花')[0];
    event.result = result.slice(0, at);
  }
  return event;
}

export function calendarFor(book) {
  const parts = book.pages['reference/recruitment/'].sections;
  const calendar = [['11.3.1','学院'],['11.3.3','战争'],['11.3.4','扩展票']].flatMap(([id, category]) => {
    const table = parts.find(s => s.title.startsWith(id))?.tables[0];
    if (!table) book.fail(book.index.events.line, '缺少日历 ' + id);
    return table.rows.map(row => entry(book, row, category));
  });
  const seen = new Set();
  for (const e of calendar) {
    if (seen.has(e.id)) book.fail(e.line, '重复的日历事项 ' + e.title);
    seen.add(e.id);
  }
  for (const [name, [id]] of Object.entries({ ...battles, ...tasks })) {
    if (!seen.has(id)) book.fail(book.index.events.line, '缺少日历事项 ' + name);
  }
  return calendar;
}

export function recruitmentPage(book, actors) {
  const section = book.pages['reference/recruitment/'].sections.find(s => s.title.startsWith('11.3.2'));
  const extra = section.lines.map(l => ({ line:l.line, text:brief(l.raw) }));
  if (extra.filter(x => /^\d\. /.test(x.text)).length !== 3) book.fail(section.line, '分线补充事项变化');
  const rows = actors.map(({ id, name, url, recruit }) => ({
    id, name, url, line: recruit.line, exception:brief(recruit.cells[5]),
    states: Object.entries(war).map(([route, label], i) => ({ route, label, value: recruit.cells[i + 1] })),
  }));
  return pageModel(book, 'recruitment', 'Recruitment', '查表与实战', { rows, calendar:calendarFor(book), extra,
    support:book.index.support.tables[0], rule:brief(book.index.events.lines[0].raw), war, guide:book.site.guide });
}
