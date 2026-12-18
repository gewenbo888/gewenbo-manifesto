import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const root = 'https://psyverse.fun/';
const guide = read('llms.txt');
const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
assert.equal(new Set(urls).size, urls.length);
assert.ok(read('robots.txt').includes('Sitemap: ' + root + 'sitemap.xml'));
const chapters = [...read('index.html').matchAll(/class="chapter-title-link" href="\/([^"]+)"/g)].map(m => root + m[1]);
assert.equal(new Set(chapters).size, 16);
const titles = new Set();
for (const url of urls) {
  assert.ok(url.startsWith(root) && !url.includes('backup'));
  const page = read((url.slice(root.length) || 'index') + '.html');
  const head = page.split('</head>')[0];
  const one = pattern => {
    const matches = [...head.matchAll(pattern)];
    assert.equal(matches.length, 1, url + ' ' + pattern);
    return matches[0][1];
  };
  titles.add(one(/<title>(.+?)<\/title>/g));
  assert.equal(one(/rel="canonical" href="([^"]+)"/g), url);
  assert.equal(one(/property="og:url" content="([^"]+)"/g), url);
  const image = one(/property="og:image" content="([^"]+)"/g);
  assert.equal(one(/name="twitter:image" content="([^"]+)"/g), image);
  const data = JSON.parse(one(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g));
  assert.equal(data.url, url);
  assert.equal(data.image, image);
  assert.ok(data.description && one(/name="description" content="([^"]+)"/g));
  if (url === root || url === root + 'worlds') assert.deepEqual(data.hasPart.map(c => c.url), chapters);
  if (chapters.includes(url)) assert.ok(guide.includes('](' + url + '): ' + data.description), url);
  for (const project of data.mentions || []) {
    const linked = page.includes('href="' + project.url + '"') ||
      (project.url.startsWith(root) && page.includes('href="' + project.url.slice(root.length - 1) + '"'));
    assert.ok(linked && guide.includes(project.url), project.url);
  }
}
assert.equal(titles.size, urls.length);
assert.ok(chapters.every(url => urls.includes(url)));
console.log(urls.length + ' pages and ' + chapters.length + ' chapters verified');

for (const [i, url] of chapters.entries()) {
  const page = read(url.slice(root.length) + '.html');
  const nav = page.match(/<nav class="w-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  const links = [...nav.matchAll(/href="\/([^"]+)"/g)].map(m => root + m[1]);
  assert.deepEqual(links, [chapters.at(i - 1), chapters[(i + 1) % chapters.length]], url);
  const article = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(article.position, i + 1);
  const crumbs = article.mainEntityOfPage.breadcrumb.itemListElement;
  assert.deepEqual(crumbs.map(c => c.item), [root, root + 'worlds', url]);
  assert.deepEqual(crumbs.map(c => c.position), [1, 2, 3]);
}
console.log('Chapter links and breadcrumb paths verified');
assert.deepEqual(read('sitemap.txt').trim().split(/\r?\n/), urls, 'Keep both sitemap formats in sync');

// Studio has a single canonical page. Each work has one fragment, including
// the featured recording. Supporting media and translations share that entry.
const studio = read('studio.html');
const collection = JSON.parse(studio.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
const ids = [...studio.matchAll(/<(?:section|li) [^>]*id="([\w-]+)"[^>]*>/g)]
  .filter(m => m[0].includes('data-type=')).map(m => m[1]);
const unique = values => new Set(values).size === values.length;
assert.ok(ids.length && unique(ids), 'Duplicate Studio entry');
assert.deepEqual(collection.itemListElement.map(w => w.url), ids.map(id => root + 'studio#' + id));
assert.equal(collection.numberOfItems, ids.length);
assert.ok(unique(collection.itemListElement.map(w => w.name)), 'Duplicate Studio title');
const types = Array.from(studio.matchAll(/data-type="(\d+)"/g), m => m[1]);
assert.equal(types.length, ids.length);
const filters = Array.from(studio.matchAll(/data-filter="(all|\d+)"[^>]*>.*?<small>(\d+)<\/small>/g));
assert.deepEqual(filters.map(m => m[1]), ['all', ...[...new Set(types)].sort((a, b) => Number(a) - Number(b))]);
for (const [,group,count] of filters) {
  assert.equal(+count, types.filter(t => group === 'all' || group === t).length);
}
assert.ok(studio.includes('href="/shot-checker"') && urls.includes(root + 'shot-checker'));
assert.ok(!/file:\/\/|\/Users\/|\.codex\/|\.gemini\/|\.\.\//.test(studio), 'Private path in Studio');
console.log(ids.length + ' distinct Studio entries verified');
