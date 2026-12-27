// The site is isolated from the file:// reader and from every other game.
// A game revision gets fresh slots. Only an explicit preview crosses revisions.
export const edition = '2.2.0';
const book = 'FLi-SC',
  schema = 1;
export const slots = ['1', '2', '3'];
export const storageName = (slot, version = edition) =>
  'game-workshop:' + book + ':v' + schema + ':' + version + ':' + slot;
const make = () => Object.create(null);
const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const hasData = (v) => !!(v?.d || v?.n || v?.m);
const equal = (a, b) => a?.d === b?.d && a?.n === b?.n && a?.m === b?.m;
export const empty = () => ({ d: false, n: '', m: '' });
const validTag = (s) => /^[a-z]+\/[^\s/]{1,100}$/u.test(s);

function entry(v) {
  if (!object(v)) return;
  const { d = false, n = '', m = '' } = v;
  if (typeof d !== 'boolean' || typeof n !== 'string' || n.length > 18 || typeof m !== 'string' || m.length > 240)
    return;
  return { d, n, m };
}
function parse(raw) {
  const obj = JSON.parse(raw.replace(/^\uFEFF/, ''));
  if (!object(obj) || obj.book !== book || obj.schema !== schema || !object(obj.items))
    throw new Error('备份的游戏或格式不匹配');
  return obj;
}

export function preview(raw, available, existing) {
  const obj = parse(raw);
  const place = typeof obj.place === 'string' && available.has('sections/' + obj.place) ? obj.place : '';
  const plan = {
    place,
    added: [],
    conflicts: [],
    unknown: [],
    skipped: [],
    version: typeof obj.version === 'string' ? obj.version.slice(0, 32) : '',
  };
  for (const [tag, value] of Object.entries(obj.items)) {
    if (!available.has(tag)) {
      plan.unknown.push(tag);
      continue;
    }
    const item = entry(value);
    if (!hasData(item) || equal(existing[tag], item)) {
      plan.skipped.push(tag);
      continue;
    }
    (hasData(existing[tag]) ? plan.conflicts : plan.added).push({ tag, item });
  }
  return plan;
}

function decode(raw, version) {
  if (raw === null) return { items: make(), place: '' };
  const value = parse(raw);
  if (value.version !== version) throw new Error('资料版本不匹配');
  const items = make();
  for (const [key, v] of Object.entries(value.items)) {
    const item = entry(v);
    if (!validTag(key) || !hasData(item)) throw new Error('记录字段损坏');
    items[key] = item;
  }
  return { items, place: /^S\d{4}$/.test(value.place) ? value.place : '' };
}

export function createJourney(access = () => globalThis.localStorage, version = edition) {
  const prefix = storageName('settings', version);
  const sessions = new Map();
  let slot = '1',
    enabled = true,
    warning = '';
  try {
    const saved = access().getItem(prefix);
    if (saved) {
      const prefs = JSON.parse(saved);
      if (slots.includes(prefs?.slot)) slot = prefs.slot;
      enabled = prefs?.enabled !== false;
    }
  } catch {
    warning = '无法读取浏览器偏好。';
  }
  function prefs() {
    try {
      access().setItem(prefix, JSON.stringify({ slot, enabled }));
      warning = '';
    } catch {
      warning = '旅程选择和记录开关仅在本页生效。';
    }
  }
  function load() {
    if (!sessions.has(slot)) {
      const key = storageName(slot, version);
      let raw = null,
        mode = 'saved',
        state = decode(null, version);
      try {
        raw = access().getItem(key);
      } catch {
        mode = 'blocked';
      }
      if (raw !== null)
        try {
          state = decode(raw, version);
        } catch {
          mode = 'damaged';
        }
      sessions.set(slot, { ...state, key, raw, mode, revision: 0, last: null });
    }
    return sessions.get(slot);
  }
  function save(s, items, place, transaction = false) {
    if (!enabled || s.mode === 'damaged') return false;
    if (s.mode === 'saved' || s.mode === 'full') {
      try {
        if (access().getItem(s.key) !== s.raw) s.mode = 'changed';
        else {
          const next = JSON.stringify({ book, schema, version, items, place });
          access().setItem(s.key, next);
          s.raw = next;
          s.mode = 'saved';
        }
      } catch (e) {
        s.mode = e?.name === 'QuotaExceededError' ? 'full' : 'blocked';
      }
      // Atomic import and undo. Do not publish a failed write as a success.
      if (transaction && s.mode !== 'saved') return false;
    } else if (transaction && s.mode === 'changed') return false;
    s.items = items;
    s.place = place;
    s.revision++;
    return true;
  }
  const api = {
    get slot() {
      return slot;
    },
    get enabled() {
      return enabled;
    },
    get warning() {
      return warning;
    },
    get current() {
      return load();
    },
    select(next) {
      if (!slots.includes(next)) return;
      slot = next;
      prefs();
    },
    toggle(on) {
      enabled = on;
      prefs();
    },
    note(tag, value) {
      const s = load(),
        v = entry(value);
      if (!validTag(tag) || !v || !enabled || s.mode === 'damaged') return false;
      const next = Object.assign(make(), s.items);
      if (hasData(v)) next[tag] = v;
      else delete next[tag];
      return save(s, next, s.place);
    },
    remember(sid) {
      if (!/^S\d{4}$/.test(sid)) return false;
      const s = load();
      return save(s, s.items, sid);
    },
    backup() {
      const s = load();
      if (s.mode === 'damaged') return s.raw;
      return JSON.stringify(
        { book, schema, version, date: new Date().toISOString().slice(0, 10), items: s.items, place: s.place },
        null,
        1
      );
    },
    review(raw, tags) {
      const s = load();
      const plan = preview(raw, tags, s.items);
      if (s.place) plan.place = '';
      return { ...plan, slot, revision: s.revision };
    },
    merge(plan, replace = false) {
      const s = load();
      if (plan.slot !== slot || plan.revision !== s.revision || !enabled) return false;
      const changes = make(),
        before = s.items,
        next = Object.assign(make(), before);
      for (const { tag, item } of plan.added) changes[tag] = item;
      if (replace)
        for (const { tag, item } of plan.conflicts) {
          const old = before[tag];
          const combined = { d: item.d || old.d, n: item.n || old.n, m: item.m || old.m };
          if (!equal(old, combined)) changes[tag] = combined;
        }
      const keys = Object.keys(changes);
      const bookmark = s.place;
      if ((!keys.length && !plan.place) || !save(s, Object.assign(next, changes), plan.place || s.place, true))
        return false;
      s.last = { before, changes, bookmark, place: plan.place };
      return keys.length + Number(!!plan.place);
    },
    undo() {
      const s = load();
      if (!s.last) return false;
      const { before, changes } = s.last,
        next = Object.assign(make(), s.items);
      let count = 0;
      for (const [tag, value] of Object.entries(changes)) {
        if (!equal(next[tag], value)) continue;
        if (before[tag]) next[tag] = before[tag];
        else delete next[tag];
        count++;
      }
      const restore = s.last.place && s.place === s.last.place;
      if (!save(s, next, restore ? s.last.bookmark : s.place, true)) return false;
      s.last = null;
      return { count: count + Number(!!restore), kept: Object.keys(changes).length - count };
    },
  };
  return api;
}
