"""Version-independent route and checklist keys. Only the offline V2 audit reads HTML."""
from __future__ import annotations

import csv
import hashlib
import json
import re
from html import unescape
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_BOOK = HERE.parents[3] / 'games' / 'Rune Factory Guardians of Azuma'
EDITION = json.loads((HERE / 'edition.json').read_text('utf-8'))
PREFIX = f"/games/{EDITION['gameId']}/"
CHECK = re.compile(r'<input type="checkbox" class="tick" data-check="([^"]+)" aria-label="完成　([^"]*)">')
KEY = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')


def require(ok, *details):
    if not ok:
        raise ValueError(' '.join(map(str, details)))


def digest(path):
    return hashlib.sha256(path.read_bytes().replace(b'\r\n', b'\n')).hexdigest()


def read(path):
    return path.read_text(encoding='utf-8-sig')


def table(file):
    with (HERE / file).open(encoding='utf-8-sig', newline='') as rows:
        return list(csv.DictReader(rows, delimiter='\t'))


def routes(entries=None):
    result, urls, titles = {}, set(), set()
    for row in entries if entries is not None else table('routes.tsv'):
        name, file = row['id'], row['file']
        require(name not in result, name, '章节编号重复')
        require(file and all(KEY.fullmatch(x) for x in file.split('/')), name, '路径格式错误', file)
        secret = name == 'C1'
        require(secret == (row['level'] == '选择结果') == (file == 'spoilers/choices'), name, '剧透分区错误')
        url = PREFIX + ('' if secret else 'guide/') + file.removesuffix('/index') + '/'
        require(url not in urls, name, '路径重复', url)
        require(row['title'] and row['title'] not in titles, name, '标题重复', row['title'])
        urls.add(url)
        titles.add(row['title'])
        result[name] = dict(row, href=url, order=int(row['order']))
    return result


def migration():
    legacy, indices = {}, {}
    for row in table('legacy-checks.tsv'):
        old, stable = row['legacy'], row['stable']
        signature = (row['chapter'], row['label'])
        require(old not in legacy and old.startswith('line-'), '旧编号重复或格式错误', old)
        require(signature not in indices and KEY.fullmatch(stable), '任务名重复或新编号无效', signature)
        legacy[old] = row
        indices[signature] = stable
    require(len(indices) == len(set(indices.values())) == 122, 'V2 迁移表不完整')
    return legacy, indices


LEGACY, BY_LABEL = migration()


def label_of(key, match):
    # Multiple fish in the same row have identical aria-labels in the book.
    if key == '8.12.4' and match[1].startswith('line-'):
        return unescape(match.string[match.end():].split('<', 1)[0].strip())
    return unescape(match[2])


def stable_checks(html, key, seen, *, compare_legacy=False):
    """Use text to resolve an unnumbered goal even if its paragraph was moved."""
    def replace(match):
        old, label = match[1], label_of(key, match)
        stable = old
        if old.startswith('line-'):
            stable = BY_LABEL.get((key, label))
            require(stable, key, '请核对勾选文字并登记稳定编号', label)
            if compare_legacy:
                require(LEGACY.get(old, {}).get('stable') == stable, key, '旧勾选编号发生变化', old)
        require(stable not in seen, key, '重复勾选', stable)
        seen.add(stable)
        from html import escape
        return (f'<input type="checkbox" class="tick" data-check="{stable}" '
                f'aria-label="完成　{escape(label, quote=True)}">')
    return CHECK.sub(replace, html)
