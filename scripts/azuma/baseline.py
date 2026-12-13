"""Audit the frozen local edition. Do not use a published HTML book to import chapters."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from identity import DEFAULT_BOOK, HERE, LEGACY, CHECK, digest, read, require, routes, stable_checks

BASELINE = HERE / 'v2-baseline.json'


def audit(root):
    edition = root / '发布版'
    desk = root / '工作资料'
    sources = root / '攻略源文档'
    ledger = desk / 'V2-发布清单.sha256'
    files = {}
    for entry in read(ledger).splitlines():
        expected, path = entry.split('  ', 1)
        file = (edition / path).resolve()
        require(file.is_relative_to(edition) and file.is_file(), '文件缺失或未登记', path)
        require(hashlib.sha256(file.read_bytes()).hexdigest() == expected, '发布清单不符', path)
        files[path] = expected
    require(len(files) == 325, '发布清单应有 325 项')
    illustrations = set(re.findall(r'图片与图表/([A-Za-z0-9-]+\.svg)>', read(desk / 'V2-图表来源与图例.md')))
    require(len(illustrations) == 321, '图例未覆盖 321 张插图')
    for name in illustrations:
        require(digest(root / '图片与图表' / name) == digest(edition / '图片与图表' / name), '源图不同', name)
    catalog = json.loads(read(sources / '目录.json'))
    pages = {p['id']: p for p in catalog['pages']}
    planning = routes()
    require(len(pages) == len(catalog['pages']) == 381 and list(planning) == list(pages), '原稿顺序或页数不同')
    owners, checks, chapters, images = {}, set(), {}, set()
    for file in sorted(edition.glob('*.html')):
        html = read(file)
        data = json.loads(re.search(r'<script type="application/json" id="r-data">(.*?)</script>', html, re.S)[1])
        for page in data['pages']:
            key = page['key']
            src = pages[key]
            require(key not in chapters and src['level'] == planning[key]['level'], key, '分区或编号不同')
            require(data['secret'] == (key == 'C1'), key, '附录边界错误')
            code = page['id']
            start = html.index(f'<template id="leaf-{code}">')
            body = html[start:html.index('</template>', start)]
            ids = re.findall(r' id="([^"]+)"', body)
            require(ids.pop(0) == 'leaf-' + code, key, '模板异常')
            path = sources / src['path']
            fixed = [code, *src['aliases'], *re.findall(r'<a\s+id="([^"]+)"></a>', read(path))]
            for id_ in ids:
                require(id_ not in owners, key, 'ID 重复', id_, owners.get(id_))
                owners[id_] = key
            require(set(fixed).issubset(ids), key, '正文锚点丢失')
            require([m[1] for m in CHECK.finditer(body)] == page['checks'], key, '勾选标识丢失')
            stable_checks(body, key, checks, compare_legacy=True)
            images.update(page['figs'])
            # Store exact old row/section targets together with the owner. Text hashes
            # let an importer avoid silently assigning shifted paragraphs to a bookmark.
            rowhash = {k: hashlib.sha256(text.encode()).hexdigest()[:20] for k, text, _ in page['rows']
                       if k.startswith(('line-', 'sec-'))}
            chapters[key] = dict(source=digest(path), anchors=fixed, generated=rowhash,
                                 figures=page['figs'], checks=page['checks'])
    require(len(chapters) == 381 and len(images) == 321 and len(checks) == 910, '出版数据总数错误')
    require({t for p in chapters.values() for t in p['checks'] if t.startswith('line-')} == set(LEGACY),
            '有未登记的行号型勾选项')
    require(sum(len(p['anchors']) for p in chapters.values()) == 9666, '章首、兼容、正文锚点应有 9666 个')
    parts = {str(i): ['toc', *('volume-' + str(n) for n in group)]
             for i, group in enumerate([range(11), [11]])}
    inputs = [sources/'目录.json', desk/'四村布局.json', desk/'V2-图表来源与图例.md',
              root/'工具/阅读/四季.svg', root/'工具/阅读/预算.js', *sorted(desk.glob('*.tsv'))]
    print('发布清单', len(files), '图例', len(images), '主册与独立附录', len(chapters),
          '勾选', dict(Counter(t.split('-')[0] for t in checks)))
    return dict(edition='V2', base='cdf360b', books=parts, hashes=files,
                inputs={f.name: digest(f) for f in inputs}, chapters=chapters)


def regression():
    a, b = list(LEGACY.values())[:2]
    make = lambda n, r: f'<input type="checkbox" class="tick" data-check="line-v2-0-3-{n}" aria-label="完成　{r["label"]}">'
    before = stable_checks(make(3, a) + make(4, b), '0.3', set())
    after = stable_checks('<p>前插说明</p>' + make(4, a) + make(5, b), '0.3', set())
    require(after.endswith(before) and a['stable'] != b['stable'], '插入段落改变了勾选位置')
    for text in (make(4, a) + make(8, a), make(6, dict(a, label='无此任务'))):
        try:
            stable_checks(text, '0.3', set())
        except ValueError:
            continue
        raise AssertionError('重复或未知任务应拒绝')


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('root', type=Path, nargs='?', default=DEFAULT_BOOK)
    args.add_argument('--freeze', action='store_true', help='首次登记 V2 只读基线')
    opt = args.parse_args()
    regression()
    result = audit(opt.root.resolve())
    if opt.freeze:
        with BASELINE.open('x', encoding='utf-8', newline='\n') as out:
            json.dump(result, out, ensure_ascii=False, indent=1)
            out.write('\n')
    else:
        require(json.loads(read(BASELINE)) == result, '当前源文件与 V2 基线不同，请先检查变更')
