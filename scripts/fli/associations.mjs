// The offline book's record() rules, ported to typed destinations. They
// run only at import time. A browser never loads the entire cross-reference
// graph to show a row, nor does it have to interpret offline button markup.
import { shelves } from './shelves.mjs';
export function associations(db) {
  const { ledgers, bySlug, mapNotes, byCell } = shelves(db);
  const byKey = new Map();
  for (const i of [109, 101])
    for (const r of db[i].rows) {
      if (r[6] && r[7] && Number.isFinite(+r[6]) && Number.isFinite(+r[7])) byKey.set(r[0], { z: r[1] });
    }
  const selectable = [...new Set([...byKey.values()].map((x) => x.z))];
  const recipes = new Set(db[50].rows.filter((r) => r[10] === '可排用料').map((r) => r[0]));
  const mats = new Set(db[56].rows.filter((r) => recipes.has(r[4])).map((r) => r[4]));
  const reverse = new Set(db[53].rows.map((r) => r[0]));
  const prices = new Set(db[44].rows.filter((r) => +r[5] > 0 && Number.isFinite(+r[5])).map((r) => r[3]));
  const bookTitles = Object.fromEntries(db[350].rows.map((r) => [r[0].toLowerCase(), r[3]]));
  // Reuse column membership for the common equality joins.
  const domains = new Map();
  function has(i, c, value) {
    const key = i + '.' + c;
    if (!domains.has(key)) domains.set(key, new Set(db[i].rows.map((row) => row[c])));
    return domains.get(key).has(value);
  }
  function record(i, j) {
    const r = db[i].rows[j],
      trail = new Set(),
      seen = new Set(),
      out = [];
    const action = (...a) => {
      const k = JSON.stringify(a);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(a);
      }
    };
    const jump = (key, label) => out.push(['read', key, label]);
    const noteAction = (o) => action('notes', o.k, o.id);
    const add = (n, q = '', label = '', c = -1) => {
      const token = n + '@' + q;
      if (!trail.has(token)) {
        trail.add(token);
        action('table', n, q, c, label);
      }
    };
    if (i === 19 || (i >= 18 && i <= 23 && /^B\d\d$/.test(r[0]))) {
      const person = db[19].rows.find((b) => b[0] === r[0]);
      if (person) {
        jump(r[0], person[2] + '的个人页');
        for (const id of [19, 20, 21, 22, 23]) if (i !== id) add(id, r[0]);
      }
    }
    if ([15, 16, 67, 68].includes(i)) {
      const code = r[0];
      action('pack', code);
      if (i !== 67) add(67, code, '整单总表', 0);
      if (i !== 68) add(68, code, '逐料报价', 0);
    }
    if (i === 42) action('pack', r[0]);
    if ([0, 2, 3].includes(i)) {
      const job = i ? r[2] : r[1],
        s = i ? r[1] : r[4];
      jump(s.toLowerCase(), job + '正文');
      action(
        'points',
        db[0].rows.findIndex((x) => x[1] === job)
      );
      if (i !== 2) add(2, job, '技能盘', 2);
      if (i !== 3) add(3, job, '全部试炼', 2);
    }
    if (i === 4) add(5, r[0], '数值分档');
    if (i === 43 || i === 44 || i === 46) {
      const store = i === 44 ? r[1] : r[0];
      if (i !== 43) add(43, store, '门店说明');
      if (i !== 44 && has(44, 1, store)) add(44, store, '店内商品', 1);
      if (i !== 46 && has(46, 0, store)) add(46, store, '本店补列配方', 0);
    }
    if (i === 70) {
      jump(r[2], r[3] + '的个人页');
      add(20, r[2], '信赖技能');
    }
    if ([38, 39, 40, 41, 69, 70, 71].includes(i)) {
      const map = { P1: '0705', P2: '0706', P3: '0707', A: '0710', B: '0711', C: '0712' }[r[0]];
      if (map) jump('s' + map, '查看图纸');
      if (['A', 'B', 'C'].includes(r[0])) {
        for (const n of [69, 70, 71]) if (n !== i) add(n, r[0], '', 0);
      }
      for (const id of [38, 39, 40, 41])
        if (id !== i && db[id].rows.some((x) => x[0] === r[0])) add(id, r[0], '', 0);
    }
    const rid = r.find((x) => /^R\d\d-\d{3}$/.test(x));
    if (rid && has(50, 0, rid)) {
      if (i !== 50) add(50, rid, '查看配方');
      if (recipes.has(rid)) action('recipe', rid);
      if (i !== 56 && mats.has(rid)) add(56, rid, '逐项用料');
      if (i !== 51 && has(51, 0, rid)) add(51, rid, '用料异记');
    }
    const item = {
      6: 2,
      7: 3,
      11: 1,
      12: 0,
      13: 2,
      15: 4,
      21: 3,
      22: 4,
      32: 1,
      34: 3,
      42: 3,
      44: 3,
      46: 2,
      47: 2,
      50: 2,
      53: 0,
      54: 2,
      55: 2,
      56: 0,
      60: 1,
      61: 0,
      64: 2,
      68: 2,
      69: 3,
    }[i];
    if (item !== undefined) {
      const key = r[item];
      if (i !== 53 && reverse.has(key)) add(53, key, '原料去向', -2);
      if (i !== 50 && has(50, 2, key)) add(50, key, '成品各档', -2);
      if (i !== 44 && prices.has(key)) add(44, key, '出售此物的商店', -2);
      if (i !== 12 && has(12, 0, key)) add(12, key, '品质对照', -2);
      if (i !== 56 && reverse.has(key)) add(56, key, '用到它的配方', -2);
    }
    const ledger = byCell.get(i + '.' + j);
    if (ledger) for (const o of ledger) noteAction(o);
    if ([110, 112].includes(i) && mapNotes.has(r[0])) noteAction(mapNotes.get(r[0]));
    if (i === 128 && /^Q|^A/.test(r[0])) {
      const found = bySlug.get((r[0][0] === 'Q' ? 'quests' : 'games') + '/' + r[0]);
      if (found) noteAction(found);
    }
    const exact = (k, id, col = 0, label = '') => {
      if (id && id !== '—' && db[k] && has(k, col, id)) add(k, id, label, -10 - col);
    };
    const ref = (ix, col) => {
      const id = r[col];
      if (/^\d\d\.\d\d$/.test(id)) jump('s' + id.replace('.', ''), '读 ' + id);
    };
    const linked = (key, caption = '定位') => {
      const g = byKey.get(key);
      if (g) action('map', g.z, key, caption);
    };
    if ([101, 109, 110, 112].includes(i)) linked(r[0]);
    if (i === 102) linked(r[7]);
    if (i === 113) linked(r[0].slice(0, 3));
    if ([108, 111, 115, 116, 117].includes(i)) linked('塔' + r[0].slice(1), '看区域');
    if (i === 104 && selectable.includes(r[0])) action('map', r[0]);
    if (i === 109) {
      if (r[3] === '木叶灵') exact(110, r[0]);
      if (r[3] === '神祠') {
        exact(112, r[0]);
        add(113, r[0], '逐轮走法');
      }
      if (r[3] === '入口') exact(104, r[0].slice(0, 3));
      if (/^B\d\d/.test(r[5])) exact(135, r[5].slice(0, 3));
      if (/^N\d{3}$/.test(r[5])) exact(130, r[5]);
      if (/^G\d/.test(r[5])) exact(133, r[5]);
      if (r[3] === '宝箱') exact(119, r[1], 1, '本区内容表');
    }
    if (i === 101 || i === 102) {
      exact(104, r[1]);
      if (i === 101) exact(102, r[0], 7, '查看箱记');
    }
    if ([104, 111, 128].includes(i)) ref(i, 2);
    if ([123, 124, 125].includes(i)) ref(i, 1);
    if (i === 143) ref(i, 7);
    const x = r[0];
    if (i === 128) {
      if (/^Q/.test(x)) exact(123, x);
      if (/^A/.test(x)) exact(126, x);
      if (/^L/.test(x)) exact(3, x);
    }
    if (i === 123 || i === 124) {
      exact(i === 123 ? 124 : 123, x);
      exact(125, r[2]);
      exact(128, x);
      if (i === 123) exact(123, r[17], 0, '下一单');
    }
    if (i === 125) exact(123, x, 2, '此人的全部委托');
    if (i === 126) {
      exact(130, r[6]);
      exact(128, x);
    }
    if (i === 127) exact(50, r[6]);
    if (i === 130) {
      exact(131, x, 1);
      exact(132, x);
    }
    if (i === 131) {
      exact(130, r[1]);
      exact(133, r[3], 2);
    }
    if (i === 132) {
      exact(130, x);
      exact(131, x, 1);
    }
    if (i === 134) {
      ref(i, 3);
      exact(135, r[4]);
      exact(125, r[6]);
      exact(130, r[7]);
    }
    if (i === 135) {
      jump(x, r[1] + '的个人页');
      exact(19, x);
      exact(138, x, 5);
      exact(112, x, 14);
      exact(139, r[11], 1, '纪念物');
      linked(x);
    }
    if (i === 137 || i === 139) {
      for (const id of [...new Set(r[8].match(/R\d\d-\d{3}/g) || [])].slice(0, 6))
        if (recipes.has(id)) action('recipe', id, '算用料 · ' + id);
      if (i === 139 && r[3] !== '—') exact(139, r[3], 3, '同系列');
    }
    if (i === 138) exact(135, r[5]);
    if (i === 140) exact(139, r[0] + ' ' + r[1], 3, '查看全部成员');
    if (i === 141) {
      exact(139, r[1], 1);
      exact(142, r[1], 2);
      exact(131, r[1], 3);
    }
    if (i === 142) {
      exact(139, r[2], 1);
      exact(138, r[1], 4);
      exact(141, r[2], 1);
    }
    if (i === 19) exact(135, x);
    if (i === 50) {
      exact(137, r[2], 3);
      exact(139, r[2], 1);
    }

    if (i >= 201 && i < 300) {
      const follow = {
        201: 'age',
        207: 'age',
        208: 'age',
        209: 'age',
        212: 'tablet',
        213: 'tablet',
        215: 'tablet',
        218: 'forge',
        219: 'forge',
        220: 'forge',
        221: 'forge',
        237: 'fuel',
        239: 'fuel',
        244: 'settle',
        245: 'shop',
        247: 'settle',
        248: 'luck',
        249: 'supply',
        250: 'forge',
        253: 'craft',
        254: 'craft',
        255: 'craft',
      };
      if (follow[i]) action('calc', follow[i], i + '.' + j);
      if ([203, 212, 235, 238, 243].includes(i)) {
        const id = r[{ 203: 3, 212: 2, 235: 0, 238: 0, 243: 3 }[i]];
        exact(130, id);
        exact(131, id, 1);
        exact(133, id);
        if (i !== 235) exact(235, id);
        if (i === 243) exact(236, id);
      }
      if (i === 207) exact(208, r[1], 4, '可用装备');
      if (i === 208) exact(207, r[4], 1, '九档候选');
      if (i === 209 || i === 220 || i === 254) exact(53, r[i === 254 ? 0 : 1]);
      if (i === 202) linked(r[3]);
      if (i === 211) ref(i, 8);
      if (i === 215) {
        exact(104, r[1]);
        ref(i, 14);
      }
      if (i === 218) {
        exact(208, r[17]);
        exact(208, r[18]);
        exact(219, r[1], 1);
      }
      if (i === 219) exact(218, r[1], 1);
      if (i === 223) {
        ref(i, 2);
        exact(224, r[1], 2);
      }
      if (i === 224) {
        exact(3, r[1]);
        exact(128, r[1]);
        const o = bySlug.get('trials/' + r[1]);
        if (o) noteAction(o);
      }
      if (i === 225 || i === 233) {
        exact(135, x);
        exact(21, x);
        jump(x, '人物页');
      }
      if (i === 228) ref(i, 4);
      if (i === 229) ref(i, 6);
      if (i === 237) {
        exact(239, r[4], 1);
        exact(236, r[1], 6);
      }
      if (i === 239) exact(237, r[1], 4);
      if (i === 245) {
        exact(245, r[13], 0, '对柜报价');
        exact(253, r[2], 1);
      }
      if (i === 249) exact(53, r[1]);
      if (i === 252) exact(218, r[5]);
      if (i === 253) {
        exact(245, r[1], 2);
        ref(i, 15);
      }
      if (i === 256) exact(245, r[6]);
      const id = r[{ 213: 1, 215: 8, 218: 4, 245: 12, 249: 10, 252: 6, 253: 10 }[i]];
      if (id && recipes.has(id)) {
        exact(50, id);
        action('recipe', id, '算一批用料 · ' + id);
      }
    }
    if (i === 50) {
      exact(218, x, 4);
      exact(245, x, 12);
      exact(213, x, 1);
    }
    if (i === 135) {
      exact(225, x);
      exact(233, x);
    }
    if (i === 141) action('calc', 'settle', '141.' + j);
    if (i === 137) exact(208, r[3], 1);
    if (i >= 301 && i <= 350) {
      const n = i - 300,
        code = r[0],
        obj = new Set(),
        secSet = new Set(),
        sub = (k) => {
          const t = /^([CDEF])(\d\d)$/.exec(k);
          return t ? { C: 0, D: 100, E: 200, F: 300 }[t[1]] + Number(t[2]) : null;
        };
      const names = (s, pat) => [...new Set((s || '').match(pat) || [])];
      const jumps = (s) => {
        for (const a of names(s, /\b(?:0\d|1[0-5])\.\d\d\b/g)) {
          const y = 's' + a.replace('.', '');
          if (!secSet.has(y) && bookTitles[y]) {
            jump(y, a + ' ' + bookTitles[y]);
            secSet.add(y);
          }
        }
      };
      const at = {
        1: [5],
        2: [6],
        3: [5],
        4: [4],
        5: [3],
        6: [6, 7],
        7: [8],
        8: [4],
        9: [5],
        10: [6, 8],
        11: [5],
        12: [7],
        13: [3, 4, 5],
        14: [3],
        15: [3],
        16: [5],
        17: [8],
        18: [3],
        19: [3],
        20: [3],
        21: [3, 4],
        22: [2],
        23: [3],
        24: [2],
        25: [2],
        26: [4],
        27: [3],
        28: [3],
        29: [11],
        30: [3],
        31: [4],
        32: [4],
        33: [11],
        34: [8],
        35: [5],
        37: [7],
        40: [3],
        41: [6],
        42: [10, 11],
        43: [6],
        44: [3],
        46: [7],
        48: [10],
        49: [2],
        50: [1],
      };
      if (n === 11 || (n === 32 && /^E\d{3}$/.test(code))) jump(code, '到本篇事件 ' + code);
      for (const pos of at[n] || []) jumps(r[pos]);
      const more = (b, k, p, label) => {
        if (k && k !== '—' && db[b] && b !== i && db[b].rows.some((o) => o[p]?.includes(k))) add(b, k, label);
      };
      const materials = (s) => {
        for (const id of names(s, /P[34]\d-\d{4}/g)) obj.add(id);
      };
      const lookup = (k, v = code, col = 0, label = '') => {
        if (i !== k || v !== code || col !== 0) exact(k, v, col, label);
      };
      if (n === 1) {
        lookup(sub(r[6]), r[7], 0, r[6] + ' · ' + r[7] + ' 详表');
        lookup(307, r[1], 1, '辨认同名');
        lookup(309, code, 0, '考证与对照');
        lookup(330, code, 5, '按物号找掉落');
        for (const [b, c, label] of [
          [306, 12, '成品物号与配方'],
          [331, 9, '箱中取得'],
          [335, 14, '商店与兑换'],
          [337, 5, '暗号赠送'],
          [339, 4, '权益或更新'],
        ])
          more(b, code, c, label);

        for (const id of names(r[11], /R\d\d-\d{3}/g).slice(0, 4)) lookup(306, id, 0, '配方 ' + id);
        if (r[6] === 'F03') lookup(53, r[1], 0, '加工去向');
        if (r[6] === 'D37') lookup(208, r[1], 1, '熟成档');
      }
      if (n === 2) {
        lookup(301, r[1], 2, '查看这一类');
        more(348, r[0], 6, '分组记数');
      }
      if (n >= 3 && n <= 5) {
        lookup(301);
        lookup(330, code, 5);
        more(331, code, 9, '箱中内容');
        more(335, code, 14, '可买货架');
        lookup(53, r[1], 0, '用到它的地方');
        if (n === 4) {
          lookup(301, r[7], 0, '对应普通品');
          lookup(304, code, 7, '对应极品');
        }
      }
      if (n === 6) {
        materials(r[12]);
        lookup(50);
        lookup(56, code, 0, '原料分解');
        more(335, code, 16, '配方购入');
        more(331, code, 8, '图纸所在箱记');
        lookup(218, code, 4);
        lookup(213, code, 1);
        lookup(245, code, 12);
      }
      if (n === 7) materials(r[7]);
      if (n === 8) {
        lookup(350, r[4], 1, '所属章节');
        lookup(340, '词' + code);
        lookup(341, r[4], 6, '情境动作');
      }
      if (n === 9) {
        lookup(301);
        if (r[3] !== '—') lookup(309, r[3], 0, '同名对照 ' + r[3]);
        const detail = { P31: 137, P35: 139, P40: 142 }[code.slice(0, 3)];
        if (detail) lookup(detail, r[4], 0, '详表 ' + r[4]);
        jumps(r[22]);
        for (const pid of r[21].split('、')) {
          const item = db[301].rows.find((t) => t[0] === pid);
          if (item) lookup(301, pid, 0, '辨认 · ' + item[1]);
        }
      }
      if (n === 10) {
        lookup(311, code, 4, '本段事件 · 展开剧情');
        lookup(312, r[6], 7, '本段开放');
      }
      if (n === 11) {
        lookup(310, r[4]);
        lookup(332);
        lookup(326, r[9]);
        lookup(312, code, 1);
        for (const id of names(r[10] + ' ' + r[15], /E\d{3}/g)) lookup(311, id, 0, '事件 ' + id);
      }
      if (n === 12) {
        for (const id of names(r[1], /E\d{3}/g)) lookup(311, id);
        for (const c of names(r[8], /[CDEF]\d\d/g)) if (db[sub(c)]) add(sub(c));
      }
      if (n === 13 || n === 14 || n === 15) {
        const life = code.slice(0, 3),
          jname = n === 15 ? r[2] : r[1];
        lookup(313, life);
        lookup(314, jname, 1, '各阶辉星');
        lookup(315, jname, 2, '整张技能盘');
        lookup(332, jname, 5, '本职试炼');
        lookup(223, life);
        lookup(319, jname, 2, '同职业伙伴');
        if (n === 13) {
          lookup(318, r[7], 0, '职业大师');
          linked(r[9]);
          lookup(306, r[1], 2);
        }
        if (n === 15) lookup(2);
        action('points', Number(life.slice(1)) - 1);
      }
      if (n === 16) {
        lookup(4);
        lookup(5, code, 0, '按档查看');
        lookup(62, code);
      }
      if (n === 17) materials(r[6]);
      if (n === 18) {
        lookup(319, r[4]);
        lookup(320, r[4]);
        lookup(313, code, 7, '师傅与职业');
        lookup(125, r[7]);
        lookup(327, r[8]);
      }
      if (n === 19 || n === 20) {
        if (/^B\d\d$/.test(code)) {
          jump(code, r[1] + '的个人页');
          lookup(135);
          lookup(225);
          lookup(19);
          lookup(21);
          lookup(23);
          linked(code);
        }
        lookup(319);
        lookup(320);
        if (n === 19) {
          lookup(318, r[4]);
          lookup(326, r[10]);
          materials(r[21]);
          for (const id of names(r[11], /S\d\d/g)) {
            lookup(112, id);
            linked(id);
          }
        }
        if (n === 20) {
          lookup(139, r[8], 1, '交往纪念物');
          lookup(34, r[2], 2, '住户的工作台');
        }
      }
      if (n >= 21 && n <= 25) {
        const k = [22, 25].includes(n) ? code : r[1];
        lookup(322, k);
        lookup(325, k);
        lookup(321, k, 1, '图上逐件核对');
        lookup(323, k, 1, '步行回路');
        lookup(324, k, 1, '陈列与用料');
        lookup(38, k);
        if (n === 21) for (const id of names(r[5], /J\d\d/g)) lookup(33, id, 0, '工程 ' + id);
        if (n === 24) {
          lookup(139, r[6]);
          materials(r[7]);
        }
        const id = {
          P1: '1504b',
          P2: '1504c',
          P3: '1504d',
          A: '1504e',
          B: '1504f',
          C: '1504g',
          I1: '1504h',
          I2: '1504i',
          I3: '1504j',
          I0: '1504k',
        }[k];
        if (id) action('figure', id);
      }
      if (n === 26 || n === 29 || n === 31) {
        const areaId = n === 31 ? r[2] : n === 29 ? r[1] : code;
        lookup(326, areaId);
        lookup(329, areaId, 1, '本图物产与分室');
        lookup(331, areaId, 2, '本图箱记');
        if (selectable.includes(areaId)) action('map', areaId);
        lookup(106, areaId, 1);
        lookup(108, areaId, 0, '区域七档');
        lookup(111, areaId);
      }
      if ([27, 28, 29, 30].includes(n)) {
        const enemy = n === 29 ? r[7] : n === 30 ? r[1] : code;
        lookup(327, enemy);
        lookup(328, enemy);
        lookup(329, enemy, 7, '查分布与楼层');
        lookup(330, enemy, 1, '全部掉落');
        lookup(130, enemy);
        lookup(133, enemy);
        lookup(235, enemy);
        lookup(236, enemy);
        if (n === 30) {
          materials(r[5]);
          lookup(131, code);
        }
      }
      if (n === 31) {
        materials(r[9]);
        lookup(102);
        lookup(119);
        lookup(206);
        if (r[1] === '诸岛与深坑') for (const id of names(r[10], /[MH]\d\d箱\d+/g)) linked(id);
        if (r[1] === '无垠大陆') lookup(109, r[2], 1, '本区图标 · 分开核对');
      }
      if (n === 32) {
        lookup(128);
        lookup(311);
        lookup(3);
        lookup(123);
        lookup(124);
        lookup(126);
        lookup(333, r[5], 2, '查看该组小计');
        for (const v of names(r[14], /板\d{3}|Q\d{3}|E\d{3}|A\d{2}/g))
          if (v !== code && !r[14].includes('C28')) lookup(332, v, 0, '下一项 ' + v);
        if (r[2] === '公告栏') {
          lookup(28, 'Q' + code.slice(1));
          lookup(29, r[5], 0, '逐级奖励');
        }
        if (r[2] === '职业试炼') lookup(313, code.slice(0, 3));
        for (const id of names(r[10], /[HRM]\d\d/g)) lookup(326, id, 0, '图 ' + id);
        lookup(125, r[17]);
        lookup(327, r[17]);
      }
      if (n === 33) {
        for (const area of code === '卷23' ? ['遥樱岛', '悦夏群岛', '勇健岛'] : [r[2]]) {
          const q = r[1] + ' · ' + area,
            t = db[332],
            sets = t.presets ?? (t.presets = {});
          sets[q] ??= t.rows.flatMap((o, j) => (o[2] === r[1] && o[5] === area ? [j] : []));
          if (sets[q].length) add(332, q, area + '逐项回报', -3);
        }
        lookup(332, r[7], 0, '从 ' + r[7] + ' 起');
        lookup(332, r[8], 0, '最后一行');
      }
      if (n === 34) {
        const k = sub(r[9]);
        if (k != null && db[k]) add(k);
        lookup(243);
        lookup(215);
        lookup(117, r[4]);
        for (const id of names(r[7], /Q\d{3}/g)) lookup(332, id, 0, '委托 ' + id);
      }
      if (n === 35) {
        materials(r[14]);
        lookup(43, r[3]);
        lookup(44, code);
        lookup(245, code);
        for (const id of names(r[16], /R\d\d-\d{3}/g)) lookup(306, id, 0, '制 ' + id);
      }
      if (n === 36) lookup(337, r[2], 1, '这批逐件清单');
      if (n === 37) {
        materials(r[5]);
        lookup(336, r[1], 2);
      }
      if (n === 38) lookup(339, code, 1, '领取清单');
      if (n === 39) {
        materials(r[4]);
        lookup(338, r[1]);
        if (r[1] === '界12') lookup(336, '礼06');
      }
      if (n === 40) {
        const a = r[11];
        if (/^G\d\d-\d\d$/.test(a)) lookup(308, a);
        if (/^人/.test(code)) lookup(318);
        if (/^职L/.test(code)) lookup(313, code.slice(1));
        if (/^阶/.test(code)) lookup(314, r[1], 2);
        materials(a);
      }
      if (n === 41) lookup(344, r[0], 7);
      if (n === 42) {
        linked(r[4]);
        lookup(sub(r[1]), r[2], 3, '查看该图层');
        lookup(326, r[5].slice(0, 3));
      }
      if (n === 43) lookup(344, code, 7);
      if (n === 44) {
        lookup(343, r[7]);
        lookup(341, r[7]);
        materials(r[5]);
      }
      if (n === 45) for (const a of names(r[5], /第\d\d篇/g)) jumps(a.slice(1, 3) + '.01');
      if (n === 46) {
        const shelf = ledgers.get(r[11]);
        if (shelf) action('notes', r[11]);
        if (db[sub(r[10])]) add(sub(r[10]));
        lookup(347, code, 8, '相关走读段落');
      }
      if (n === 47) {
        lookup(346, r[8]);
        lookup(347, r[12], 0, '接着走 · ' + r[12]);

        jumps(r[11]);
      }
      if (n === 48) {
        lookup(301, r[1], 4, '本组逐件记录');
        materials(r[11]);
      }
      if (n === 49) lookup(349, r[7], 0, '同类下一笔');
      if (n === 50) {
        for (const k of [r[11], r[12]])
          if (/^S\d{4}$/.test(k)) jump(k.toLowerCase(), k === r[11] ? '上一节' : '下一节');
        lookup(308, r[1], 4, '本节指南');
        for (const k of names(r[8], /读\d-\d\d/g)) lookup(347, k, 0, k + ' 走读');
      }
      for (const id of [...obj].slice(0, 12)) lookup(301, id, 0, '物号 ' + id);
    } else {
      if (i === 128 || i === 123 || i === 124 || i === 126 || i === 3) exact(332, r[0]);
      if (i === 28) exact(332, '板' + r[0].slice(1));
      if (i === 0) exact(313, r[0]);
      if (i === 2) exact(315, r[0]);
      if (i === 19 || i === 135 || i === 225) exact(320, r[0]);
      if (i === 101 || i === 109) exact(326, r[1]);
      if (i === 130 || i === 133) exact(i === 130 ? 327 : 328, r[0]);
      if (i === 131) exact(330, r[0]);
      if (i === 137 || i === 139 || i === 141 || i === 142 || i === 136) exact(301, r[0], 7, '六语物号');
      if (i === 137 || i === 139 || i === 142 || i === 32) exact(309, r[0], 4, '考证与对照');
      if (i === 50) exact(306, r[0]);
      if (i === 44) exact(335, r[0]);
      if (i === 143) exact(346, r[0]);
    }

    return out;
  }
  return { record, ledgers, bySlug, byCell };
}
