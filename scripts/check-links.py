"""Check the crawlable pages, their internal links, and fragment targets offline."""
from collections import Counter
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parent.parent
ORIGIN = 'https://psyverse.fun/'
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'


class Page(HTMLParser):
    def __init__(self, url):
        super().__init__()
        self.ids = set()
        self.tags = Counter()
        self.refs = set()
        self.url = url
        self.feed((ROOT / ((url[len(ORIGIN):] or 'index') + '.html')).read_text(encoding='utf-8'))
        self.close()
        for tag in ['main', 'h1']:
            assert self.tags[tag] == 1, (self.url, tag, self.tags[tag])

    def handle_starttag(self, tag, attrs):
        self.tags[tag] += 1
        el = dict(attrs)
        if 'id' in el:
            assert el['id'] not in self.ids, (self.url, 'duplicate id', el['id'])
            self.ids.add(el['id'])
        if tag == 'meta' and el.get('name', '').lower() in ('robots', 'googlebot'):
            assert 'noindex' not in el.get('content', '').lower(), self.url
        if tag == 'a' and el.get('href'):
            self.refs.add(urljoin(self.url, el['href']))
        if tag == 'img':
            assert 'alt' in el, (self.url, el.get('src'))
        if tag in ('img', 'script') and el.get('src'):
            self.refs.add(urljoin(self.url, el['src']))
        if tag == 'link' and el.get('rel') in ('stylesheet', 'author', 'icon', 'alternate'):
            self.refs.add(urljoin(self.url, el['href']))


def load_pages():
    root = ElementTree.parse(ROOT / 'sitemap.xml').getroot()
    assert root.tag == NS + 'urlset'
    policy = RobotFileParser()
    policy.parse((ROOT / 'robots.txt').read_text().splitlines())
    pages = {}
    for node in root:
        assert node.tag == NS + 'url'
        url = node.findtext(NS + 'loc')
        assert url.startswith(ORIGIN) and url not in pages, url
        assert not urlsplit(url).query and not urlsplit(url).fragment, url
        assert policy.can_fetch('Googlebot', url) and policy.can_fetch('OAI-SearchBot', url), url
        lastmod = node.findtext(NS + 'lastmod')
        if lastmod:
            date.fromisoformat(lastmod)
        pages[url] = Page(url)
    return pages


def check(pages):
    seen, pending = set(), {ORIGIN}
    while pending:
        url = pending.pop()
        seen.add(url)
        for ref in pages[url].refs:
            if not ref.startswith(ORIGIN):
                continue
            target = urlsplit(ref)
            dest = ORIGIN + target.path.lstrip('/')
            if dest in pages:
                fragment = unquote(target.fragment)
                if fragment:
                    assert fragment in pages[dest].ids, (url, 'broken fragment', ref)
                if dest not in seen:
                    pending.add(dest)
            else:
                asset = (ROOT / unquote(target.path).lstrip('/')).resolve()
                assert (asset.is_relative_to(ROOT) and asset.is_file()
                        and asset.suffix not in ('.py', '.mjs')
                        and (asset.suffix != '.html' or target.path.startswith('/downloads/'))), (url, 'missing or noncanonical', ref)
    assert not (set(pages) - seen), ('orphan pages', set(pages) - seen)
    print(f'{len(seen)} sitemap pages reachable from home. Internal links, anchors, robots and assets verified.')


if __name__ == '__main__':
    check(load_pages())
