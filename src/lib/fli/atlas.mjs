import {
  el,
  block,
  p,
  btn,
  select,
  options,
  strong,
  data,
  field,
  facts,
  chapterLink,
  tableLink,
  link,
  total,
  retry,
} from './ui.mjs';
import { normalize, tableUrl } from './shared.mjs';

function printFigures(rows) {
  return block(
    'atlas-figures',
    rows.map((f) =>
      el(
        'figure',
        {},
        f.image
          ? el(
              'a',
              { href: f.image },
              el('img', { width: f.width, height: f.height, src: f.image, alt: f.title, loading: 'lazy' })
            )
          : null,
        el('figcaption', {}, chapterLink('fig-' + f.code, f.title + ' →'))
      )
    )
  );
}

function gallery() {
  const panel = el('section', {}),
    body = el('details', {}, el('summary', {}, '查看全书图册 · 385 张'), panel);
  let ready = false;
  async function load() {
    try {
      panel.replaceChildren(p('正在读取图册…'));
      const figures = await data('maps/figures');
      const parts = [...new Set(figures.map((f) => f.chapter.slice(0, 2)))];
      const part = select('atlas-part', [['', '全书'], ...parts.map((k) => [k, '第 ' + k + ' 篇'])]);
      const grid = block('atlas-wall');
      const q = el('input', { id: 'atlas-title', type: 'search', placeholder: '图号、图名或章节' });
      const count = el('p', { role: 'status' });
      let n = 12;
      function draw(restart) {
        if (restart) n = 12;
        const s = normalize(q.value);
        const subset = figures.filter(
          (f) => f.chapter.startsWith(part.value) && normalize(f.code + ' ' + f.chapter + ' ' + f.title).includes(s)
        );
        count.textContent = '共 ' + subset.length + ' 张，已显示 ' + Math.min(n, subset.length) + ' 张';
        grid.replaceChildren(printFigures(subset.slice(0, n)));
        if (n < subset.length)
          grid.append(
            btn('再看 12 张', () => {
              n += 12;
              draw(false);
            })
          );
      }
      q.oninput = part.onchange = () => draw(true);
      panel.replaceChildren(block('folio-tools', field('按篇查图', part), field('图册内查找', q)), count, grid);
      draw(true);
    } catch {
      retry(panel, load);
    }
  }
  body.ontoggle = () => {
    if (body.open && !ready) {
      ready = true;
      load();
    }
  };
  return body;
}

const hue = (i) => [159, 18, 219, 321, 42, 248, 194, 75, 345, 115][i % 10];
const geolocated = (x) => x.x !== null && x.y !== null;
const coordinates = (x) => (geolocated(x) ? x.x + ' / ' + x.y : '仅文字');
function plot(points, layers, seek) {
  const pins = points.filter(geolocated);
  const xs = pins.map((x) => x.x),
    ys = pins.map((x) => x.y);
  const minX = Math.min(...xs),
    minY = Math.min(...ys);
  const width = Math.max(...xs) - minX,
    height = Math.max(...ys) - minY;
  const scale = Math.max(width, height, 5) * 1.14;
  const plane = el('div', { class: 'atlas-plane', 'aria-hidden': 'true' });
  const viewport = el(
    'div',
    {
      class: 'atlas-viewport',
      tabindex: 0,
      role: 'region',
      'aria-label': '点位分布图，可滚动。亦可用图标列表选择。',
    },
    plane
  );
  let zoom = 1,
    selection;
  const byButton = new Map();
  function fill(visible, current) {
    const visibleSet = new Set(visible);
    for (const [x, b] of byButton) {
      b.hidden = !visibleSet.has(x);
      b.toggleAttribute('data-current', x === current);
    }
    selection = byButton.get(current);
  }
  function focus() {
    if (!selection) return;
    viewport.scrollLeft = selection.offsetLeft - viewport.clientWidth / 2;
    viewport.scrollTop = selection.offsetTop - viewport.clientHeight / 2;
  }
  for (const pin of pins) {
    const dot = el('span', { class: 'atlas-pin', title: pin.key + ' ' + pin.name, onclick: () => seek(pin) });
    dot.style.left = 50 + (100 * (pin.x - minX - width / 2)) / scale + '%';
    dot.style.top = 50 + (100 * (pin.y - minY - height / 2)) / scale + '%';
    dot.style.setProperty('--hue', hue(layers.indexOf(pin.layer)));
    byButton.set(pin, dot);
    plane.append(dot);
  }
  const plus = btn('放大', () => resize(zoom + 1)),
    minus = btn('缩小', () => resize(zoom - 1)),
    reset = btn('全图', () => resize(1));
  const level = el('span', {}, '');
  function resize(n) {
    zoom = Math.min(5, Math.max(1, n));
    plane.style.width = zoom * 100 + '%';
    level.textContent = zoom + ' 倍';
    plus.disabled = zoom === 5;
    minus.disabled = zoom === 1;
    if (zoom > 1) focus();
  }
  resize(1);
  return {
    fill,
    focus,
    view: block('atlas-plot', viewport, block('folio-actions', minus, level, plus, reset, btn('居中', focus))),
  };
}

function display(zone, start, remember) {
  const { points, id, chapter, info, figures } = zone;
  const mainland = id.startsWith('R'),
    code = mainland ? 'D09' : 'D01';
  const headings = block(
    'folio-actions',
    chapterLink(chapter, '阅读 ' + chapter + ' 路线'),
    tableLink(mainland ? 'D11' : 'D04', '区域与入口', id, 0)
  );
  if (points.length) headings.append(tableLink(code, '区域全部图标', id, 1));
  const intro = el(
    'details',
    { open: points.length === 0 && id !== 'H02' },
    el('summary', {}, id === 'H02' ? '展开后期剧情地点' : '入口、回程与本节图纸'),
    facts(info),
    printFigures(figures)
  );
  if (!points.length)
    return block('atlas-region', headings, p('这一处按楼层、出入口与路线图寻路，原表未提供定位点。'), intro);
  const layers = [...new Set(points.map((x) => x.layer))];
  const hasNotes = points.some((x) => !geolocated(x));
  const layer = select(
    'atlas-layer',
    [
      ['', '全部图层'],
      ...(hasNotes ? [['text', '仅文字提示']] : []),
      ...layers.map((l) => [l, l + ' · ' + points.filter((x) => x.layer === l).length]),
    ],
    start.layer
  );
  const q = el('input', {
    type: 'search',
    id: 'atlas-find',
    placeholder: '查找编号、地标或对象',
    value: start.q || '',
  });
  const list = el('div', { class: 'atlas-list', role: 'group', 'aria-label': '本区图标列表' });
  const infoBox = el('section', { class: 'folio-panel', 'aria-label': '当前点位' });
  const message = el('p', { role: 'status' });
  const legend = block(
    'atlas-legend',
    layers.map((l, i) => {
      const chip = el('span', {}, l);
      chip.style.setProperty('--hue', hue(i));
      return chip;
    })
  );
  let current, visible, buttons;
  const diagram = plot(points, layers, (p) => choose(p, true));
  function choose(item, scroll) {
    current = item;
    diagram.fill(visible, item);
    for (const [pin, button] of buttons) button.setAttribute('aria-pressed', String(pin === item));
    if (scroll && item) {
      const b = buttons.get(item);
      list.scrollTop = b.offsetTop - (list.clientHeight - b.offsetHeight) / 2;
    }
    remember({ area: id, layer: layer.value, q: q.value, pick: item?.key });
    infoBox.hidden = !item;
    if (item)
      infoBox.replaceChildren(
        el('h3', {}, item.key + '　' + item.name),
        p(strong(item.layer + '　' + coordinates(item)), '　', item.detail),
        block(
          'folio-actions',
          link(tableUrl(code, item.key, 0, undefined, item.index), '查图标原表和关联'),
          chapterLink(chapter, '回到 ' + chapter + ' 正文')
        )
      );
    else infoBox.replaceChildren();
  }
  function filter(first) {
    const words = normalize(q.value).split(/\s+/);
    visible = points.filter(
      (x) =>
        (!layer.value || (layer.value === 'text' ? !geolocated(x) : x.layer === layer.value)) &&
        words.every((w) => normalize([x.key, x.layer, x.name, x.detail].join(' ')).includes(w))
    );
    buttons = new Map(
      visible.map((x) => [
        x,
        btn(
          [strong(x.key), el('span', {}, x.name), el('small', {}, x.layer + ' · ' + coordinates(x))],
          () => {
            choose(x, false);
            diagram.focus();
          },
          { 'data-point': x.key }
        ),
      ])
    );
    list.replaceChildren(...buttons.values());
    list.hidden = !visible.length;
    const placed = visible.filter(geolocated).length;
    message.textContent = visible.length
      ? '本区 ' +
        total(points.length) +
        ' 条，当前 ' +
        placed +
        ' 个点位、' +
        (visible.length - placed) +
        ' 条文字提示。'
      : '本区未找到匹配记录，请更换图层或清空关键词。';
    diagram.view.hidden = placed === 0;
    legend.hidden = placed === 0;
    list.parentElement.classList.toggle('text-only', placed === 0);
    const desired = first ? start.pick : current?.key;
    choose(visible.find((x) => x.key === desired) || visible[0], true);
    diagram.focus();
  }
  const display = block(
    'atlas-region',
    headings,
    intro,
    block('folio-tools', field('图层', layer), field('在本区查找', q)),
    message,
    block('atlas-work', diagram.view, list),
    infoBox,
    legend,
    p('北向上，左上为原点。图中仅比较同一区域的相对位置。重叠的点位可由列表逐个查看。')
  );
  layer.onchange = q.oninput = () => filter(false);
  filter(true);
  requestAnimationFrame(() => {
    if (current && buttons.get(current))
      list.scrollTop = buttons.get(current).offsetTop - (list.clientHeight - buttons.get(current).offsetHeight) / 2;
  });
  return display;
}
export async function atlas(params) {
  const regions = await data('maps/areas');
  return (root) => {
    const start = history.state?.fliMap || { area: params.get('area'), pick: params.get('pick') };
    const area = select('atlas-area', []);
    for (const group of new Set(regions.map((x) => x.group))) {
      area.append(
        el(
          'optgroup',
          { label: group },
          options(
            regions
              .filter((r) => r.group === group)
              .map((x) => [x.id, x.id + '　' + x.name + ' · ' + (x.count || '路线')]),
            start.area || 'M11'
          )
        )
      );
    }
    const region = block('atlas-output');
    root.replaceChildren(block('folio-tools', field('区域与楼层', area)), region, gallery());
    let version = 0;
    const remember = (state) => history.replaceState({ ...history.state, fliMap: state }, '');
    async function load(init) {
      const rev = ++version;
      const id = area.value;
      region.replaceChildren(el('p', { role: 'status' }, '正在读取 ' + id + ' 地图…'));
      try {
        const zone = await data('maps/' + id);
        if (rev === version) region.replaceChildren(display(zone, init, remember));
      } catch {
        if (rev !== version) return;
        retry(region, () => load(init), '地图暂时无法载入。也可直接阅读区域章节。');
        region.append(chapterLink(regions.find((x) => x.id === id).chapter, '阅读本区正文'));
      }
    }
    area.onchange = () => {
      remember({ area: area.value });
      load({});
    };
    load(start);
  };
}
