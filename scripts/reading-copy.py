"""Generate the linked bilingual reading copy from the public chapter bodies."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
BLOCK = {'h2', 'h3', 'h4', 'p', 'div', 'section', 'tr', 'li', 'blockquote', 'br', 'ul', 'ol'}
SKIP = {'script', 'style', 'svg', 'button', 'form', 'nav', 'noscript', 'template'}


class Reader(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in SKIP:
            self.skip += 1
        if self.skip:
            return
        if tag == 'span' and 'cn' in dict(attrs).get('class', '').split():
            self.parts.append(' ')
        if tag in BLOCK:
            self.parts.append('\n')
        if tag in ('h2', 'h3', 'h4'):
            self.parts.append('#' * (int(tag[1]) + 1) + ' ')
        if tag == 'li':
            self.parts.append('- ')

    def handle_endtag(self, tag):
        if tag in SKIP:
            self.skip -= 1
        if not self.skip:
            if tag in BLOCK:
                self.parts.append('\n')
            elif tag in ('th', 'td'):
                self.parts.append(' | ')
            elif tag == 'span':
                self.parts.append(' ')

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(re.sub(r'\s+', ' ', data))

    def text(self):
        lines = [' '.join(line.split()).rstrip(' |') for line in ''.join(self.parts).splitlines()]
        prompts = re.compile(r'click (any|a |rung|or use)|arrow keys|select a (domain|tier|city)|select any cell|点击', re.I)
        return '\n'.join(line for line in lines if line.strip('#- ') and not prompts.search(line))


home = (ROOT / 'index.html').read_text()
chapters = re.findall(r'class="chapter-title-link" href="/([a-z-]+)"', home)
assert len(set(chapters)) == len(chapters) == 16
parts = ['# 繁星永恒会《源代码》 · Psyverse — Source Code',
         '十六章正文摘录，引用时请使用各章原文链接。\nBilingual reading copy. Cite the linked chapter pages for the original text and interactive material.']
for number, slug in enumerate(chapters, 1):
    page = (ROOT / (slug + '.html')).read_text()
    article = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S)[1])
    reader = Reader()
    reader.feed(re.search(r'<main\b[^>]*>(.*?)</main>', page, re.S)[1])
    body = reader.text()
    assert len(body) > 1000 and reader.skip == 0, slug
    parts.extend([f"## {number:02} {article['headline']}\n{article['url']}",
                  f"> 导读 / Overview — {article['description']}", body])
target = ROOT / 'llms-full.txt'
content = '\n\n'.join(parts) + '\n'
if '--check' in sys.argv:
    if target.read_text() != content:
        sys.exit('Run python3 scripts/reading-copy.py to refresh llms-full.txt')
else:
    target.write_text(content)
