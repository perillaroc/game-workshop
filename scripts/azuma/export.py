"""Export the local manuscript into a temporary, validated input for the site importer."""
import argparse
import csv
import hashlib
import json
import re
import sys
from collections import Counter
from html import escape, unescape
from html.parser import HTMLParser
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

from identity import CHECK, DEFAULT_BOOK, EDITION, HERE, LEGACY, digest, read, require, routes, stable_checks

BASE = '/guides/azuma/'
ANCHOR = re.compile(r'\bid="([^"]+)"')
INTERNAL = re.compile(r'<a href="[^"]*?#([^"]+)"(?: class="other-book")?>')
EMBED = re.compile(r'(<figure data-fig="([^"]+)"[^>]*><button[^>]*>.*?)src="data:image/svg\+xml;base64,[^"]+"')
SAFE_TAGS = set(('a b strong em i p pre code span div br ul ol li h2 h3 h4 h5 table thead tbody tr '
                 'td th details summary figure figcaption img input button hr blockquote s').split())
ATTRIBUTES = set(('id href rel target class tabindex type aria-label src alt width height decoding '
                  'loading data-fig data-zoom data-check data-pagefind-ignore scope start').split())


class CheckMarkup(HTMLParser):
    def handle_starttag(self, tag, attrs):
        require(tag in SAFE_TAGS, '未登记 HTML 元素', tag)
        for name, value in attrs:
            require(name in ATTRIBUTES, tag, '未登记属性', name)
            if name == 'href':
                require(value.startswith(('https://', 'http://', '/games/', '#')), '未登记链接', value)
            if name == 'src':
                require(value.startswith(BASE), '未登记图表', value[:80])

    def handle_comment(self, data):
        raise ValueError('正文中不应有内部注释')


def illustration(path):
    text = read(path)
    require('<!ENTITY' not in text and '<!DOCTYPE' not in text, path.name, '不支持的 SVG 声明')
    tree = ET.fromstring(text)
    require(tree.tag == '{http://www.w3.org/2000/svg}svg' and 'viewBox' in tree.attrib, path.name, '无法识别图表')
    for item in tree.iter():
        tag = item.tag.split('}')[-1]
        require(tag in ('svg', 'title', 'desc', 'rect', 'path', 'g', 'circle', 'text', 'defs',
                        'linearGradient', 'stop', 'ellipse', 'polygon', 'clipPath', 'line', 'use'), path.name, tag)
        for k, v in item.attrib.items():
            prop = k.rsplit('}', 1)[-1].lower()
            require(not prop.startswith('on') and prop != 'style', path.name, '不允许 SVG 脚本或样式', k)
            if prop == 'href':
                require(v.startswith('#'), path.name, '外部引用', v)
            if 'url(' in v:
                require(re.fullmatch(r'url\(#[\w-]+\)', v), path.name, '外部填充', v)
    return text


def index_targets(plan, meta, active, api):
    owners = {}
    for key, src in active.items():
        for tag in [api.slug(key), *meta[key]['aliases'], *api.ID.findall(src)]:
            require(tag not in owners, key, '重复锚点', tag)
            owners[tag] = key
    return owners


def render_page(row, text, root, parse, meta, owners, plan, api, seen, assets):
    key = row['id']
    hidden = key == 'C1'
    html, page = api.mapped_html(text, key, root, parse, meta)
    html, count = re.subn(r'<h1>.*?</h1>', '', html, count=1)
    require(count == 1, key, '缺少章标题')
    html = ''.join(api.anchor(a) for a in meta['aliases']) + html
    html = re.sub(r'<!-- catch:(?:start|end) -->', '', html)
    html = stable_checks(html, key, seen)
    stats = Counter()

    def figure(m):
        name = m[2] + '.svg'
        require(re.fullmatch(r'[a-zA-Z0-9-]+\.svg', name), key, '图名无效', name)
        folder = 'choices/' if hidden else 'figures/'
        stats['figures'] += 1
        assets[folder + name] = illustration(root / '图片与图表' / name)
        return f'{m[1]}src="{BASE}{folder}{name}"'

    def link(m):
        fragment = unescape(m[1])
        dest = owners.get(fragment)
        require(dest in plan, key, '未知片段', fragment)
        stats['links'] += 1
        target = '' if dest == key else plan[dest]['href']
        attr = ''
        if (dest == 'C1') != hidden:
            stats['cross'] += 1
            attr = ' class="other-book" data-pagefind-ignore="all"'
        return f'<a href="{target}#{escape(fragment)}"{attr}>'

    html = EMBED.sub(figure, html)
    html = INTERNAL.sub(link, html)
    require(stats['figures'] == len(page['figs']), key, '图表未完全替换')
    if not hidden:
        html = re.sub(r'(<a href="[^"]+/spoilers/choices/#[^"]+"[^>]*>)[^<]*(</a>)',
                      r'\1查看选择结果〔剧透〕\2', html)
    # A raw HTML block in .md must not be interrupted by a CommonMark blank line.
    html = re.sub(r'\n(?:[ \t]*\n)+', '\n', html.strip())
    html = html.replace(' style="text-align:right"', ' class="numeric"')
    html = re.sub(r'<th(?=[ >])', '<th scope="col"', html)
    verify = CheckMarkup()
    verify.feed(html)
    verify.close()
    counts = dict(stats, tables=html.count('<table>'), details=html.count('<details>'),
                  narrow=html.count('class="mini-fig '), sources=html.count('class="source"'))
    title = row['title']
    summary = next((caption for _, caption, _ in page['rows'] if len(caption) >= 8), title)
    if len(summary) > 118:
        summary = summary[:114].rstrip('，、。 ') + '…'
    tags = ANCHOR.findall(html)
    require(len(set(tags)) == len(tags), key, '页面 ID 冲突')
    checks = [[m[1], unescape(m[2]).removeprefix('完成　')] for m in CHECK.finditer(html)]
    return dict(key=key, code=api.slug(key), summary=summary, html=html, toc=page['toc'],
                counts=counts, checks=checks, tags=tags, rows=page['rows'])


def bookmarks(page, original):
    """A changed numeric row only migrates on a unique text match. No identity by position."""
    values = {}
    for tag, text, _ in page['rows']:
        h = hashlib.sha256(text.encode()).hexdigest()[:20]
        values.setdefault(h, []).append(tag)
    converted = {}
    for old, h in original['generated'].items():
        hits = values.get(h, [])
        if len(hits) == 1:
            converted[old] = hits[0]
        elif old in hits and page['source'] == original['source']:
            converted[old] = old
        else:
            converted[old] = None
    return converted


def party_options(root, active, plan, bundle):
    """Read author recommendations, including stages where a free party is unavailable."""
    def clean(s):
        return re.sub(r'\[([^\]]+)\]\((?:<[^>]+>|https?://[^)]+)\)', r'\1', s).replace('**', '').strip()

    def tables(key):
        rows = clean(active[key]).splitlines()
        return [line.strip('| ').split(' | ') for line in rows if line.startswith('| ') and not line.startswith('| ---')]

    roles = bundle['roles']
    for row in tables('5.0'):
        if row[0] in roles:
            role = roles[row[0]]
            role.update(when=row[1], cheap=row[2], purpose=row[3], growth=[],
                        href=plan[role['key']]['href'], visitHref=plan[role['visit']]['href'])
    with (root / '工作资料/角色成长对照.tsv').open(encoding='utf-8-sig') as fp:
        for r in csv.DictReader(fp, delimiter='\t'):
            role = roles[r['角色']]
            role['growth'].append([r['条件'], int(r['级数（0 初始）']), r['技能或奖励'], r['类别'], r['效果摘要']])
    for name, role in roles.items():
        require(role.get('growth') and role['when'] and role['gear'], name, '缺成长或加入条件')

    for key, team in bundle['teams'].items():
        src = clean(active[key])
        def hint(start):
            return next((line[len(start):].strip() for line in src.splitlines() if line.startswith(start)), '')
        team.update(unlock=hint('进度'), lead=hint('主角做什么'), href=plan[key]['href'])
    stages = []
    for i in range(1, 11):
        key = '6.2.' + str(i)
        text = clean(active[key])
        stages.append(dict(title=plan[key]['title'].split(' · ')[0], href=plan[key]['href'],
                           lead=text.split('\n\n')[1], teams=sorted(set(re.findall(r'T\d\d', text)))))
    bundle.update(stages=stages, styles=[r for r in tables('6.4') if r[0] not in ['主角主力', '神器']],
                  elements=[r for r in tables('6.5') if r[0] != '需要'],
                  battles=[r for r in tables('6.6') if r[0] not in ['关卡', '入口']])
    require([len(bundle[k]) for k in ['stages', 'styles', 'elements', 'battles']] == [10, 11, 7, 21],
            '阶段、流派、属性或关卡行数变化')


def export(root):
    # Reuse the game's link and table grammar. No import from the published HTML.
    from markdown_it import MarkdownIt
    sys.path.insert(0, str(root / '工具'))
    from 合订 import BOOK, EXTRA, compile_book
    import 阅读版 as api
    plan = routes()
    src = root / '攻略源文档'
    base = json.loads(read(HERE / 'v2-baseline.json'))
    meta = {p['id']: p for p in json.loads(read(src / '目录.json'))['pages']}
    require(list(plan) == list(meta), '目录与路由表不同，请核对增删章节及旧地址去向')
    active = {k: read(src / p['path']) for k, p in meta.items()}
    owners = index_targets(plan, meta, active, api)
    seen, chapters, assets, ticks = set(), [], {}, []
    reader = MarkdownIt('commonmark', {'html': True, 'linkify': False}).enable('table')
    migrated, extra = {}, {}
    with TemporaryDirectory(prefix='azuma-source-') as tmp:
        compile_book(root=root, out=tmp)
        for hidden, filename in [(False, BOOK), (True, EXTRA)]:
            group = [p for p in meta.values() if (p['part'] == 11) == hidden]
            for p, text in api.pages_in(read(Path(tmp) / (filename + '.md')), group):
                key = p['id']
                require(plan[key]['level'] == p['level'], key, '阅读层次错误')
                page = render_page(plan[key], text, root, reader, p, owners, plan, api, seen, assets)
                page['source'] = digest(src / p['path'])
                old = base['chapters'].get(key)
                if old:
                    missing = set(old['anchors']) - {page['code'], *page['tags']}
                    require(not missing, key, 'V2 锚点缺失，请登记旧地址去向', sorted(missing)[:5])
                    (extra if hidden else migrated).update(bookmarks(page, old))
                page.pop('rows')
                if not hidden:
                    ticks.extend([[stable, key, text] for stable, text in page['checks']])
                chapters.append(page)
    require(len(ticks) == 910 and len(seen) == 910, '检查项数量或分区变化')
    require(set(m['stable'] for m in LEGACY.values()) <= seen, '有未定位的 V2 勾选项')
    data = api.toolbox(root, active, {k for k, v in owners.items() if v != 'C1'})
    # Explicit publication allow-list. No workbooks, personal data or private appendices.
    bundles = {name: {k: data[k] for k in fields} for name, fields in [
        ('names', ['names', 'direct']), ('map', ['points']), ('party', ['roles', 'teams']),
        ('food', ['menu', 'potion', 'mats', 'cost']), ('village', ['build', 'plans', 'mats', 'cost']),
        ('skills', ['sp'])]}
    party_options(root, active, plan, bundles['party'])
    bundles['checks'] = dict(items=ticks, legacy={k: v['stable'] for k, v in LEGACY.items()})
    bundles['bookmarks'] = migrated
    assets['cover.svg'] = illustration(root / '工具/阅读/四季.svg')
    return dict(schema=EDITION['schema'], chapters=chapters, assets=assets,
                bundles=bundles, choicesBookmarks=extra)


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('output', type=Path)
    args.add_argument('--source', type=Path, default=DEFAULT_BOOK)
    opt = args.parse_args()
    output = export(opt.source.resolve())
    with opt.output.open('x', encoding='utf-8', newline='\n') as fp:
        json.dump(output, fp, ensure_ascii=False, separators=(',', ':'))
