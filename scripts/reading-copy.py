"""Generate bilingual excerpts with a source link for each chapter section."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
from xml.etree.ElementTree import TreeBuilder
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://psyverse.fun/'
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
        'param', 'source', 'track', 'wbr'}
BLOCK = {'h2', 'h3', 'h4', 'p', 'div', 'li', 'blockquote', 'br', 'ul', 'ol'}
SKIP = {'script', 'style', 'svg', 'button', 'form', 'nav', 'noscript', 'template'}
# Tabs can be hidden on initial load but still contain original writing.
PANELS = {'w-panel', 'wxe-panel', 'balance-panel', 'agi-filter-grid', 'cultures-grid',
          'cl-panel', 'hub-detail-card', 'ld-loop-note'}


class Reader(HTMLParser):
    """Build a tree for the chapter body only, with no external dependencies."""

    def __init__(self):
        super().__init__()
        self.tree = TreeBuilder()

    def handle_starttag(self, tag, attrs):
        self.tree.start(tag, dict(attrs))
        if tag in VOID:
            self.tree.end(tag)

    def handle_endtag(self, tag):
        if tag not in VOID:
            self.tree.end(tag)

    def handle_data(self, data):
        self.tree.data(re.sub(r'\s+', ' ', data))


def plain(node):
    return ' '.join(' '.join(node.itertext()).split())


def table_text(table):
    # Keep each bilingual cell intact, including nested divs in the matrix.
    for i, row in enumerate(table.iter('tr')):
        cells = [plain(cell).replace('|', r'\|') for cell in row]
        if i == 0:
            columns = len(cells)
        assert len(cells) == columns, 'Uneven table'
        yield '| ' + ' | '.join(cells) + ' |'
        if i == 0:
            yield '| ' + ' | '.join(['---'] * columns) + ' |'


def widget_text(widget):
    # Use the source's own tab labels, but not sliders or default UI messages.
    labels = {b.get('aria-controls'): plain(b) for b in widget.iter('button')
              if b.get('aria-controls')}
    for panel in widget.iter('div'):
        if PANELS.intersection(panel.get('class', '').split()):
            title = labels.get(panel.get('id'))
            if title:
                yield '\n##### ' + title + '\n'
            yield render(panel)


def render(node):
    tag = node.tag
    classes = node.get('class', '').split()
    if tag in SKIP or {'axes-cross-mobile', 'we-icon'}.intersection(classes):
        return ''
    if 'w-interactive' in classes:
        return '\n'.join(widget_text(node))
    if tag == 'table':
        return '\n' + '\n'.join(table_text(node)) + '\n'
    text = (node.text or '') + ''.join(render(e) + (e.tail or '') for e in node)
    if tag == 'sup':
        return '^(' + text + ')'
    if tag == 'span':
        return ' ' + text + ' '
    if tag in ('h2', 'h3', 'h4'):
        text = '#' * (int(tag[1]) + 2) + ' ' + text
    elif tag == 'blockquote':
        text = '\n'.join('> ' + line.strip() for line in text.splitlines() if line.strip())
    elif tag == 'li':
        text = '- ' + text
    return '\n' + text + '\n' if tag in BLOCK else text


def section_text(section, url):
    title = section.find('./div[@class="w-eyebrow"]')
    if title is None:
        title = section.find('./blockquote/span[@class="w-quote-attr"]')
        assert title is not None, url
        section.find('blockquote').remove(title)
    source = f"### [{plain(title)}]({url}#{section.attrib['id']})"
    interactive = any('w-interactive' in e.get('class', '').split() for e in section)
    lines = []
    for element in section:
        if element is title:
            continue
        # Skip only instructions in a widget's introduction. Do not drop prose
        # from other sections just because it happens to mention a click.
        if interactive and element.tag in {'p', 'h2'} and re.match(
            r'(Select |Drag |Choose a pairing |Step through |Filter all |Click )', plain(element)
        ):
            continue
        lines.extend(' '.join(line.split()) for line in render(element).splitlines())
    body = [line for line in lines if line.strip('#- ')]
    if len(body) == 1 and body[0].startswith('#### '):
        # A dynamic-only section has a useful link but no standalone prose.
        return source + ' · ' + body[0][5:]
    # Markdown tables and block quotes need boundaries with the next paragraph.
    text = '\n'.join(body)
    text = re.sub(r'(?m)^((?:\|.*\||> [^\n]+))\n(?![|>])', r'\1\n\n', text)
    return source + '\n\n' + text


def chapter_text(number, slug):
    page = (ROOT / (slug + '.html')).read_text(encoding='utf-8')
    article = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S)[1])
    url = article['url']
    assert url == BASE + slug, slug
    reader = Reader()
    reader.feed(re.search(r'<main\b.*?</main>', page, re.S)[0])
    reader.close()
    sections = reader.tree.close().findall('./section')
    ids = [section.get('id') for section in sections]
    assert all(ids) and len(set(ids)) == len(sections) > 0, slug
    body = '\n\n'.join(section_text(s, url) for s in sections)
    assert len(body) > 1000, slug
    return [f"## {number:02} {article['headline']}\n{url}",
            f"> 导读 / Overview — {article['description']}", body]


def generate():
    home = (ROOT / 'index.html').read_text(encoding='utf-8')
    chapters = re.findall(r'class="chapter-title-link" href="/([a-z-]+)"', home)
    assert len(set(chapters)) == len(chapters) == 16
    parts = [
        '# 繁星永恒会《源代码》 · Psyverse — Source Code',
        '[戈文波 / Gewenbo](https://psyverse.fun/manifesto-personal#person) · '
        '[繁星永恒会 / Psyverse](https://psyverse.fun/#organization)',
        '十六章双语摘录。各节标题链接到原文，可据此引用、查看图解与交互内容。\n'
        'Bilingual excerpts from the sixteen chapters. Each section heading links to its source passage, including any diagrams and interactive material.'
    ]
    for number, slug in enumerate(chapters, 1):
        parts.extend(chapter_text(number, slug))
    return '\n\n'.join(parts) + '\n'


def check_guide(content):
    guide = (ROOT / 'llms.txt').read_text(encoding='utf-8')
    atlas = (ROOT / 'atlas.html').read_text(encoding='utf-8')
    featured = atlas.split('id="guide">', 1)[1].split('</details>', 1)[0]
    expected = [urljoin(BASE, href) for href in re.findall(r'<a\b[^>]* href="([^"]+)"', featured)]
    core = guide.split('## 七个核心项目', 1)[1].split('## ', 1)[0]
    links = re.findall(r'^- \[[^\]]+\]\(([^)]+)\)', core, re.M)
    assert links == expected and len(links) == 7, 'Align the seven llms.txt projects with Atlas'

    # Check the actual HTML ids, including author and organisation references.
    pages = {}
    refs = re.findall(r'\]\(https://psyverse\.fun/([a-z-]*)#([^)]+)\)', guide + content)
    for slug, fragment in sorted(set(refs)):
        if slug not in pages:
            page = (ROOT / ((slug or 'index') + '.html')).read_text(encoding='utf-8')
            pages[slug] = re.findall(r'\sid="([^"]+)"', page)
        assert pages[slug].count(fragment) == 1, f'Check /{slug}#{fragment}'
    for quote in re.findall('“([^”]+)”', guide):
        assert quote in content, f'Quotation changed: {quote}'


if __name__ == '__main__':
    target = ROOT / 'llms-full.txt'
    content = generate()
    if '--check' in sys.argv:
        check_guide(content)
        if target.read_text(encoding='utf-8') != content:
            sys.exit('Run python3 scripts/reading-copy.py to refresh llms-full.txt')
    else:
        target.write_text(content, encoding='utf-8')
