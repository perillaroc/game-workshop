/** The calendars, chapter pickers and bookmarks all use game chapters. */
export const schools = { be:'黑鹫', bl:'青狮子', gd:'金鹿' };
export const wars = { cf:'红花', ss:'银雪', am:'苍月', vw:'翠风' };
export const finalChapters = { cf:18, ss:21, am:22, vw:22 };
const origin = { cf:'be', ss:'be', am:'bl', vw:'gd' };
const own = (object, key) => Object.hasOwn(object, key ?? '') ? key : '';

/** Reject ambiguous, incompatible or out-of-range return addresses. A
 * pre-split Black Eagles bookmark never implies a future route. */
export function progress(query, hash = '') {
  const get = key => query.getAll(key).length === 1 ? query.get(key) : '';
  const chapter = get('chapter');
  const n = /^(?:0|[1-9]|1\d|2[0-2])$/.test(chapter) ? Number(chapter) : null;
  const branch = hash === '#black-eagles';
  const battle = own(wars, hash.slice(1).replace(/^case-/, ''));
  let route = own(wars, get('route'));
  let house = own(schools, get('house'));
  if (branch) return { n:11, house:'be', route:'', paid:get('dlc') === '1' };
  if (battle) {
    route = battle;
    house = '';
  } else if (house && route && origin[route] !== house) route = '';
  if (n !== null && n <= 12) {
    if (!house && route) house = origin[route];
    if (house === 'be' && n < 12) route = '';
    if (house === 'bl') route = 'am';
    if (house === 'gd') route = 'vw';
  }
  return { n, house, route, paid:get('dlc') === '1' };
}

export function validChapter({ n, route }) {
  return n !== null && (n <= 12 || (!!route && n <= finalChapters[route]));
}

export const chapterName = n => n ? '第 ' + n + ' 章' : '序章';

export function availableRoutes(states) {
  return states.filter(s=>s.value!=='—').map(s=>s.route).join(' ');
}

/** Search for chapter links or for a detail opened from that chapter. */
export function chapterQuery(state, detail = false) {
  const { n, house, route, paid } = state;
  const q = new URLSearchParams();
  if (!validChapter(state)) return q;
  if (detail) q.set('from', n <= 12 ? 'academy' : 'teams');
  if (n <= 12 && house) q.set('house', house);
  if (route && ((detail && n > 12) || (house === 'be' && n === 12))) q.set('route', route);
  q.set('chapter', String(n));
  if (paid) q.set('dlc', '1');
  return q;
}

export function chapterLabel(state) {
  const { n, house, route } = state;
  const label = n <= 12 ? (house === 'be' && route ? wars[route] : schools[house] || '学院') : wars[route];
  return label + ' · ' + chapterName(n);
}

export function chapterBack(teams, state) {
  const { n, route } = state;
  return {
    href: teams + '?' + chapterQuery(state) + '#' + (n <= 12 ? 'academy' : route),
    text: '← 返回' + chapterLabel(state),
  };
}

export function noFreeDay(route, n) {
  return (n === 13 && route !== 'cf') || (route === 'vw' && n === 20);
}

/** A record may be a preparatory action, not itself a paralogue.
 * A disputed month is searchable but never reported as playable.
 * Without a route only common dates and the selected class apply. */
export function calendarStatus(event, state, allRoutes = false) {
  const { n, house, route, paid } = state;
  if (event.paid && !paid) return null;
  const keys = allRoutes ? Object.keys(event.ranges) : ['all', route, house || origin[route]].filter(Boolean);
  const matches = keys.filter(key => event.ranges[key]);
  if (!matches.length) return null;
  if (n === null) return { status:'catalogue', keys:matches };
  const active = matches.filter(key => {
    const [first, last] = event.ranges[key];
    return first <= n && n <= last;
  });
  if (!active.length) {
    const verify = matches.filter(key => event.verify?.[key] === n);
    if (verify.length) return { status:'check', keys:verify };
    const passed = matches.filter(key => event.ranges[key][1] < n);
    return { status:passed.length === matches.length ? 'expired' : 'upcoming', keys:matches };
  }
  // A calendar window may span two consecutive missions without a free day.
  const playable = event.kind === '外传' ? active.filter(k=>!noFreeDay(k==='all' ? route : k,n)) : active;
  if (!playable.length) return { status:'blocked', keys:active };
  const first = Math.min(...playable.map(k => event.ranges[k][0]));
  const last = Math.max(...playable.map(k => event.ranges[k][1]));
  const status = n === last && playable.some(k => event.verify?.[k]) ? 'recommended'
    : n === last && event.kind !== '建议' ? 'deadline'
    : event.kind === '前置' || event.kind === '建议' ? 'prepare'
    : n === first ? 'starting' : 'active';
  return { status, keys:playable, first, last };
}

export const eventLabels = {
  deadline:'本章截止', starting:'本章开始', active:'仍可安排', prepare:'提前准备',
  recommended:'建议本章完成', expired:'已过窗口', upcoming:'尚未开始',
  blocked:'本章无自由出击日', check:'期限待核', catalogue:'全部日期',
};
