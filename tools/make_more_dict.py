"""从开源词典 ECDICT（MIT 许可，github.com/skywind3000/ECDICT）筛出常用词，写成 static/more.txt。

用法：python3 -I tools/make_more_dict.py <ecdict.csv 路径>
每行：单词<Tab>词性<Tab>中文
"""
import csv
import re
import sys
from pathlib import Path

MAX_RANK = 30000  # 词频排名在前 3 万，或带考试标签的词才收
MAX_LENGTH = 14   # 释义最多 14 个字，再长表格放不下
POS_ALIASES = {
    'n': 'n.', 'v': 'v.', 'vt': 'v.', 'vi': 'v.', 'a': 'adj.', 'adj': 'adj.', 's': 'adj.', 'j': 'adj.',
    'ad': 'adv.', 'adv': 'adv.', 'r': 'adv.', 'prep': 'prep.', 'pron': 'pron.', 'num': 'num.',
    'conj': 'conj.', 'interj': 'int.', 'int': 'int.', 'art': 'phr.',
}
LINE = re.compile(r'^([a-z]+)\.\s*(.+)$')
WORD = re.compile(r"^[A-Za-z][A-Za-z' .-]*$")


def is_common(row):
    ranks = [int(row[field] or 0) for field in ('bnc', 'frq')]
    return bool(row['tag']) or any(0 < rank <= MAX_RANK for rank in ranks)


def main_pos(row):
    """pos 字段形如 n:90/v:10，取占比最高的词性"""
    pairs = [part.split(':') for part in row['pos'].split('/') if ':' in part]
    if not pairs:
        return None
    return POS_ALIASES.get(max(pairs, key=lambda pair: int(pair[1]))[0])


def shorten(text):
    cleaned = re.sub(r'\[[^\]]*\]|<[^>]*>|\([^)]*\)|（[^）]*）', '', text)
    senses = [s.strip() for s in re.split(r'[,，;；]', cleaned)]
    senses = [s for s in senses if re.search(r'[\u4e00-\u9fff]', s) and len(s) <= MAX_LENGTH]
    if not senses:
        return ''
    pair = '；'.join(senses[:2])
    return pair if len(pair) <= MAX_LENGTH else senses[0]


def entry(row):
    lines = [LINE.match(line.strip()) for line in row['translation'].replace('\\n', '\n').split('\n')]
    options = [(POS_ALIASES.get(m[1]), shorten(m[2])) for m in lines if m]
    options = [(pos, meaning) for pos, meaning in options if pos and meaning]
    if not options:
        return None
    wanted = main_pos(row)
    return next((option for option in options if option[0] == wanted), options[0])


def main(source):
    with open(source, encoding='utf-8', newline='') as handle:
        rows = [row for row in csv.DictReader(handle) if WORD.match(row['word']) and is_common(row)]
    found = {row['word']: entry(row) for row in rows}
    lines = [f'{word}\t{value[0]}\t{value[1]}' for word, value in sorted(found.items()) if value]
    target = Path(__file__).resolve().parent.parent / 'static' / 'more.txt'
    target.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'{len(lines)} 词，{target.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    main(sys.argv[1])
