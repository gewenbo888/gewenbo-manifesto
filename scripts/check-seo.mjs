import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { isCheckout } from './public-links.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const linkedData = page => JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const root = 'https://psyverse.fun/';
const person = root + '#person';
const guide = read('llms.txt');
// Keep the original document available to bookmarks, without promoting it elsewhere.
for (const file of readdirSync(new URL('../', import.meta.url))) {
  if (!/\.(?:html|js|txt|xml|json)$/.test(file) || /backup.*\.html$/.test(file)) continue;
  const source = read(file);
  const content = file === 'manifesto-personal.html' ? source.split('</head>')[1] : source;
  assert.doesNotMatch(content, /manifesto-personal/i, file + ' exposes the old homepage');
}
const favicon = readFileSync(new URL('../favicon.ico', import.meta.url));
assert.equal(favicon.readUInt32LE(0), 0x00010000, 'Invalid fallback icon');
assert.ok(favicon.readUInt16LE(4) > 0, 'Missing favicon sizes');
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
  assert.doesNotMatch(head, /<meta[^>]+noindex/i, url);
  assert.equal(data.image, image);
  assert.ok(data.description && one(/name="description" content="([^"]+)"/g));
  if (url === root || url === root + 'worlds') assert.deepEqual(data.hasPart.map(c => c.url), chapters);
  if (chapters.includes(url)) assert.ok(guide.includes('](' + url + '): ' + data.description), url);
  for (const project of data.mentions || []) {
    // A referral code changes attribution, but not the linked project.
    const linked = [...page.matchAll(/<a\b[^>]* href="([^"]+)"/g)].some(([, href]) => {
      const dest = new URL(href, url);
      dest.searchParams.delete('src');
      return dest.href === project.url;
    });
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
  assert.equal(article.author['@id'], person);
  assert.equal(article.author.url, person);
  assert.equal(article.publisher['@id'], root + '#organization');
  const sections = page.match(/<section class="w-section"[^>]*>/g) || [];
  assert.ok(sections.length, url);
  for (const section of sections) assert.match(section, / id="[^"]+"/, url);
  for (const page of ['index.html', 'worlds.html']) {
    const entry = linkedData(read(page)).hasPart[i];
    assert.equal(entry.name, article.headline);
    assert.equal(entry['@id'], article['@id']);
  }
  const crumbs = article.mainEntityOfPage.breadcrumb.itemListElement;
  assert.deepEqual(crumbs.map(c => c.item), [root, root + 'worlds', url]);
  assert.deepEqual(crumbs.map(c => c.position), [1, 2, 3]);
}
console.log('Chapter links and breadcrumb paths verified');
assert.deepEqual(read('sitemap.txt').trim().split(/\r?\n/), urls, 'Keep both sitemap formats in sync');

// The chapter index and project directory must work before JavaScript runs.
const hrefs = block => [...block.matchAll(/<a\b[^>]* href="([^"]+)"/g)].map(m => m[1]);
const home = read('index.html');
const book = linkedData(home);
assert.equal(book.author['@id'], person);
assert.equal(book.author.url, person);
assert.deepEqual(linkedData(read('worlds.html')).author, book.author);
assert.equal(book.mainEntity.author['@id'], book.author['@id']);
assert.deepEqual(book.mainEntity.hasPart.map(c => c['@id']), book.hasPart.map(c => c['@id']));
assert.match(home, /<div class="coda-seal" id="person"[^>]*>戈 文 波<\/div>/);
assert.doesNotMatch(home.split('class="coda-sig">')[1].split('</div>')[0], /<a\b/);
assert.match(read('gewenbo.html'), /<meta name="robots" content="noindex/);
const toc = hrefs(home.split('id="contents">')[1].split('</details>')[0]);
assert.equal(new Set(toc).size, chapters.length);
assert.deepEqual(toc, hrefs(home.split('id="chapters"')[1].split('</nav>')[0]).filter(href => href.startsWith('#')));
for (const anchor of toc) assert.ok(home.includes('id="' + anchor.slice(1) + '"'), anchor);
const directory = read('atlas.html');
const list = linkedData(directory).mainEntity;
const projects = hrefs(directory.split('id="guide">')[1].split('</details>')[0]).map(href => new URL(href, root).href);
const potential = 'https://potential.psyverse.fun/';
assert.deepEqual(projects, [
  potential,
  'https://sovereignty.psyverse.fun/',
  'https://ai-for-money.psyverse.fun/',
  'https://bluefruit.psyverse.fun/',
  'https://platforms.psyverse.fun/',
  root + 'studio',
  'https://github.com/gewenbo888/psyverse-continuity',
]);
assert.deepEqual(book.mentions.map(c => c.url), projects);
assert.deepEqual(linkedData(directory).mentions.map(c => c.url).filter(url => projects.includes(url)), projects);
const catalog = directory.split('id="link-index">')[1].split('</details>')[0];
const destinations = hrefs(catalog);
assert.ok(destinations.length > 0);
assert.equal(new Set(destinations).size, destinations.length, 'Duplicate Atlas link');
for (const dest of destinations) {
  const url = new URL(dest);
  assert.ok(url.protocol === 'https:' && !projects.includes(url.href), dest);
}
assert.ok(home.indexOf('class="mission-flagship"') < home.indexOf('class="mission-projects edition"'));
assert.ok(home.includes('class="mission-flagship" href="' + potential + '"'));
assert.equal(hrefs(home).filter(href => href === potential).length, 3);
// Project introductions explain the mission. Prices belong on product pages.
const promotion = /[$¥￥€£]\s*\d|\b(?:USD|CNY|HKD|USDC)\s*\d|\d\s*(?:元|美元|USDC\b)|自贩机|即时解锁|限时折扣|instant unlock/i;
const opening = home.slice(home.indexOf('<a class="mission-flagship"')).split('<section')[0];
const [mission, bridge] = opening.split('<aside class="blueprint-bridge">');
assert.ok(bridge, 'The blueprint belongs after the seven core projects');
assert.deepEqual(hrefs(bridge), ['/blueprint']);
const blueprint = read('blueprint.html');
assert.ok(urls.includes(root + 'blueprint'));
assert.equal(hrefs(read('visions.html')).filter(href => href === '/blueprint').length, 1);
assert.equal(linkedData(blueprint).publisher['@id'], root + '#organization');
assert.equal(linkedData(blueprint).hasPart.length, 5);
assert.equal(blueprint.match(/<section class="layer"/g)?.length, 5);
const ideaIds = [...blueprint.matchAll(/<details id="(idea-\d+)"/g)].map(m => m[1]);
assert.deepEqual(ideaIds.sort(), Array.from({length: 9}, (_, i) => 'idea-' + (i+1)));
for (const id of ideaIds) assert.ok(hrefs(blueprint).includes('#' + id));

const grid = mission.split('class="mission-projects edition">')[1].split('</div>')[0];
assert.deepEqual(hrefs(grid).map(href => new URL(href, root).href), projects.slice(1));
assert.equal(hrefs(opening).length, projects.length + 1, 'One reading link outside the project grid');
for (const anchor of ['', '#strategy', '#pilot']) {
  assert.ok(guide.includes('](' + root + 'blueprint' + anchor + ')'), 'Blueprint citation ' + anchor);
}
const closing = home.split('class="closing edition"')[1].split('</nav>')[0];
const footer = home.split('<footer')[1].split('</footer>')[0];
assert.deepEqual(hrefs(footer).map(href => new URL(href, root).href).filter(url => projects.includes(url)), projects);
for (const block of [mission, closing]) {
  assert.deepEqual(hrefs(block).map(href => new URL(href, root).href), projects);
}
// Include the chapter metadata, reader copies and generated listings, not just the footer.
function checkPublicLinks(name, source) {
  const attributes = /\b(?:href|src|action)\s*=\s*["']?([^\s"'<>]+)/gi;
  const references = /["'(\x60]((?:https?:\/\/[\w.-]+|\/)[^\s<>"'()\x60]*)/gi;
  for (const [, href] of [...source.matchAll(attributes), ...source.matchAll(references)]) {
    assert.ok(!isCheckout(new URL(href, root)), name + ' links to a checkout: ' + href);
  }
}
for (const blocked of ['/pay?src=chapter', '/payment', 'https://psyverse.fun/payment#support', 'https://store.psyverse.fun/']) {
  assert.throws(() => checkPublicLinks('test', '<a href="' + blocked + '">'), /links to a checkout/);
}
for (const url of urls) {
  assert.ok(!isCheckout(new URL(url)), url);
  checkPublicLinks(url, read((url.slice(root.length) || 'index') + '.html'));
}
for (const file of ['whisper.html', 'llms.txt', 'llms-full.txt', 'edition.js', 'publication.js']) {
  checkPublicLinks(file, read(file));
}
const siteHeaders = JSON.parse(read('vercel.json')).headers;
for (const path of ['/pay', '/payment', '/payment.json', '/wechat_pay_qrcode.jpg', '/alipay_qrcode.jpg']) {
  assert.ok(siteHeaders.some(rule => rule.source === path && rule.headers.some(h =>
    h.key === 'X-Robots-Tag' && h.value === 'noindex')), path + ' must not be indexed');
}
for (const [label, block] of [
  ['Mission', opening],
  ['Closing links', closing],
  ['Footer links', footer],
  ['Atlas catalog', catalog],
  ['Atlas project titles', directory.split('const TITLE_OVERRIDES = {')[1].split('};')[0]],
]) {
  assert.doesNotMatch(block.replace(/<[^>]*>/g, ''), promotion, label + ' contains sales copy');
}
assert.equal(list.numberOfItems, projects.length);
assert.deepEqual(list.itemListElement.map(item => item.url), projects);
for (const [index, item] of list.itemListElement.entries()) {
  assert.equal(item.position, index + 1);
  assert.ok(guide.includes('](' + item.url + ')'), item.url);
}
// BlueFruit links to this section from its footer and bilingual source guide.
assert.equal([...read('pay.html').matchAll(/\bid="arsenal"/g)].length, 1, root + 'pay#arsenal');
const publisherId = root + '#organization';
for (const file of ['index', 'worlds', 'atlas', 'studio', 'shot-checker', 'sovereignty']) {
  assert.equal(linkedData(read(file + '.html')).publisher['@id'], publisherId, file);
}
const article = read('sovereignty.html');
const origin = 'https://sovereignty.psyverse.fun/';
const resource = linkedData(article);
assert.equal(resource.url, origin);
assert.equal(resource.image, origin + 'og.png');
assert.ok(article.includes('rel="canonical" href="' + origin + '"'));
assert.ok(read('sovereignty-robots.txt').includes('Sitemap: ' + origin + 'sitemap.xml'));
assert.ok(read('sovereignty-sitemap.xml').includes('<loc>' + origin + '</loc>'));
for (const section of resource.hasPart) {
  const fragment = new URL(section.url).hash;
  assert.ok(fragment && article.includes('id="' + fragment.slice(1) + '"') && read('sovereignty-llms.txt').includes(fragment), fragment);
}
const routes = JSON.parse(read('vercel.json')).routes;
for (const [slug, base] of [['sovereignty', origin], ['potential', potential]]) {
  const routeFor = (path, lang) => routes.find(route =>
    (!route.has || route.has.every(test => test.type === 'host' ? test.value === new URL(base).host :
      test.type === 'query' && test.key === 'lang' && test.value === lang)) &&
    new RegExp(route.src).test('/' + path));
  for (const path of ['', 'index', 'index.html']) {
    assert.equal(routeFor(path).dest, '/' + slug);
    assert.ok(routeFor(path).override);
    assert.equal(routeFor(path, 'en').dest, slug === 'potential' ? '/potential-en' : '/' + slug);
    assert.equal(routeFor(path, 'zh').dest, '/' + slug);
  }
  for (const path of ['robots.txt', 'sitemap.xml', 'llms.txt', 'og.png']) {
    const route = routeFor(path);
    assert.equal(route.dest, '/' + slug + '-' + path);
    assert.ok(readFileSync(new URL('..' + route.dest, import.meta.url)).length > 0);
  }
  for (const path of ['atlas', 'README.md', 'payment', 'missing']) {
    assert.equal(routeFor(path).status, 404);
    assert.equal(routeFor(path).headers['X-Robots-Tag'], 'noindex');
  }
}
// Main-host aliases must not serve a second indexable copy of a subdomain.
for (const slug of ['potential', 'sovereignty']) {
  for (const suffix of ['', '-robots.txt', '-sitemap.xml', '-llms.txt', '-og.png']) {
    const path = '/' + slug + suffix;
    const rule = routes.find(r => r.has?.some(h => h.type === 'host' && h.value === 'psyverse.fun') &&
      new RegExp(r.src).test(path));
    assert.equal(rule?.status, 308, path);
    assert.equal(path.replace(new RegExp(rule.src), rule.headers.Location),
      'https://' + slug + '.psyverse.fun/' + suffix.slice(1));
  }
}
const flagship = read('potential.html');
const english = read('potential-en.html');
assert.ok(english.includes('rel="canonical" href="' + potential + '?lang=en"'));
assert.ok(english.includes('<html lang="en">'));
assert.equal(english.split('<script>').at(-1), flagship.split('<script>').at(-1), 'Both locales must run the same app');
const graph = linkedData(flagship)['@graph'];
assert.ok(graph.some(item => item['@id'] === publisherId));
assert.ok(graph.some(item => item.url === potential && item['@type'].includes('WebApplication')));
assert.ok(flagship.includes('rel="canonical" href="' + potential + '"'));
assert.ok(flagship.includes('property="og:image" content="' + potential + 'og.png"'));
assert.ok(read('potential-robots.txt').includes('Sitemap: ' + potential + 'sitemap.xml'));
assert.ok(read('potential-llms.txt').includes(potential));
for (const href of [potential, potential + '?lang=en']) {
  assert.ok(read('potential-sitemap.xml').includes('<loc>' + href + '</loc>'));
}
console.log('Static navigation, seven core projects, publisher and independent site routes verified');

await import('./studio.mjs');
