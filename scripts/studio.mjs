// Edit the reviewed metadata in studio-links.json, then run node scripts/studio.mjs --write.
// Only the static HTML goes live. This script never fetches content or publishes.
import assert from 'node:assert/strict';
import { isCheckout } from './public-links.mjs';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const file = path => new URL(path, import.meta.url);
const groups = {
  screen: ['短剧与分镜', 'Drama & storyboards'],
  audio: ['有声与播客', 'Audio & podcasts'],
  games: ['游戏', 'Games'],
  writing: ['文章与书籍', 'Essays & books'],
  ai: ['AI 商业实践', 'AI for business'],
  tools: ['工具与开源', 'Tools & open source'],
  learning: ['知识与研究', 'Learning & research'],
  notes: ['出版笔记', 'Publishing notes'],
  channels: ['频道与主页', 'Channels & profiles']
};
const catalog = JSON.parse(readFileSync(file('studio-links.json'), 'utf8'));
// Pipe a JSON array of reviewed public entries to --check for an offline dry run.
const args = process.argv.slice(2);
assert.ok(!args.length || (args.length === 1 && ['--check','--write'].includes(args[0])), 'Use --check OR --write');
const checking = args[0] === '--check';
const pending = checking ? JSON.parse(readFileSync(0,'utf8')) : [];
assert.ok(Array.isArray(pending) && (!checking || pending.length), 'Expected a nonempty JSON array');
const archived = {
  'morning-transfer':'audio', 'one-second':'audio', 'conversion-rate':'screen', 'a-light-please':'screen',
  'tide-pilot':'games', 'shot-timer':'tools', 'locale-check':'tools', 'merged-fix':'learning',
  'model-cost':'learning', 'ticket-routing':'ai', 'bundle-check':'ai', 'seven-days':'ai',
  // Retired store bookmarks still open their original category.
  'reality-book':'writing', 'store-privaterag':'tools',
  'store-solofoundry':'tools', 'store-whisper-gui':'tools',
  'store-handdrawn-factory':'tools', 'sovereign-tools':'tools',
  'store-agent-cost-routing':'learning', 'store-mcp-security-kit':'learning',
  'store-sovereign-ai-monetization':'learning', 'store-local-rag-foundry':'learning',
  'store-syndicate-os':'learning', 'store-longevity-protocol':'learning',
  'store-dopamine-reset':'learning', 'store-cbt-resilience':'learning',
  'store-gemini-pro-guide':'learning', 'channel-gumroad':'channels'
};
const addresses = new Set(), titles = new Set();
const ids = new Set([...Object.keys(groups), ...Object.keys(archived)]);
const fields = ['id','category','platform','title','titleEn','url','urlEn','links','blurb','blurbEn','expiresAt'];
// Validate before rendering. Escaping markup alone would still expose it as text.
const hidden = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/u;
const privatePath = /\bfile:|~[\\/]|[a-z]:[\\/]|[\\/](?:users|home|tmp|private|var[\\/]folders|studio-methods|studio-sales|\.codex|\.gemini|\.ssh|\.env)(?:[\\/.]|$)/i;
function checkText(value, limit) {
  assert.ok(typeof value === 'string' && value.length <= limit && value === value.trim(), 'Expected short public text');
  const text = value.normalize('NFKC');
  assert.ok(text && !hidden.test(text) && !privatePath.test(text) &&
    !/(?:https?:\/\/|\.codex[\\/]|\.gemini[\\/]|[<>]|%[a-f\d]{2}|&#(?:x[\da-f]+|\d+);)/i.test(text),
    'Expected visible text without markup, URLs or local paths');
  return text.replace(/\s+/gu,' ').toLowerCase();
}
// Only collapse aliases with known routing. Keep language paths, watch IDs,
// RSS feeds and playlists distinct, and never rewrite the published href.
const aliases = new Map([
  ['www.psyverse.fun','psyverse.fun'], ['languoduanju.psyverse.fun','bluefruit.psyverse.fun'],
  ...['vibeearning.psyverse.fun','aiformoney.fun','www.aiformoney.fun','vibeearning.fun','www.vibeearning.fun']
    .map(host => [host,'ai-for-money.psyverse.fun']),
  ['graph.org','telegra.ph'], ['www.github.com','github.com'],
  ['youtube.com','www.youtube.com'], ['m.youtube.com','www.youtube.com'],
  ['www.x.com','x.com'], ['twitter.com','x.com'], ['www.twitter.com','x.com'], ['mobile.twitter.com','x.com']
]);
function workKey(u, path) {
  const host = aliases.get(u.hostname) || u.hostname;
  let route = path.normalize('NFC').replace(/\/+$/, '');
  if (host === 'www.youtube.com' || host === 'youtu.be' || host === 'www.youtube-nocookie.com') {
    const match = host === 'youtu.be' ? route.match(/^\/([\w-]+)$/) : route.match(/^\/(?:shorts|live|embed|v)\/([\w-]+)$/);
    if (match) return 'https://www.youtube.com/watch?v=' + match[1];
  }
  if (host === 'x.com') {
    const post = route.match(/^\/(?:i\/web|[\w]+)\/status(?:es)?\/(\d+)(?:\/(?:photo|video)\/\d+)?$/i);
    if (post) return 'https://x.com/i/status/' + post[1];
    if (/^\/\w+$/.test(route)) route = route.toLowerCase();
  }
  if (host === 'github.com') {
    route = route.replace(/^\/([^/]+)(?:\/([^/]+))?/, s => s.toLowerCase());
    if (/^\/[^/]+\/[^/]+\.git$/.test(route)) route = route.slice(0,-4);
  }
  if (host === 'psyverse.fun') route = route.replace(/\.html$/, '');
  if (host === 'psyverse.fun' || host.endsWith('.psyverse.fun')) route = route.replace(/\/index(?:\.html)?$/, '');
  return 'https://' + host + route + u.search;
}
function checkURL(value) {
  assert.ok(typeof value === 'string' && /^https:\/\/[^/?#@]+(?:[/?]|$)/i.test(value) && !/[\s\\#]/u.test(value));
  // Check the input too, before URL removes dot segments or control characters.
  const raw = decodeURIComponent(value.slice(8)).normalize('NFKC');
  assert.ok(!hidden.test(raw) && !privatePath.test(raw) && !/(?:^|\/)\.{1,2}(?:\/|$)/.test(raw), 'Private or ambiguous URL');
  const u = new URL(value);
  const path = decodeURIComponent(u.pathname);
  assert.ok(!/[%\\?#<>]|\/\//.test(path), 'Invalid URL path');
  assert.ok(u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash);
  assert.ok(/^[\w-]+(\.[\w-]+)*\.[a-z]{2,}$/.test(u.hostname) && !/\.(local|internal|localhost)$/.test(u.hostname));
  if (u.search) {
    const param = new Map([['/watch','v'],['/playlist','list'],['/feeds/videos.xml','playlist_id']]).get(path.replace(/\/$/, ''));
    assert.ok((aliases.get(u.hostname) || u.hostname) === 'www.youtube.com' && param &&
      /^\?\w+=[\w-]+$/.test(u.search) && u.searchParams.has(param), 'Unapproved URL parameters');
  }
  assert.ok(!/\/(studio|assets|admin|login|edit|private|drafts?)(?:\/|\.html?$|$)|\.(mp[34]|mov|webm|wav|zip|pdf|png|jpe?g)\/*$/i.test(path.normalize('NFKC')), 'Expected a public reader page');
  assert.ok(!isCheckout(u), 'Studio lists works, not payment or store links');
  const key = workKey(u,path);
  assert.ok(!addresses.has(key), 'Duplicate original or alias');
  addresses.add(key);
}
// Validate even retired entries so that old IDs and original URLs stay reserved.
const now = Date.now();
const items = [], expired = [];
for (const item of [...catalog, ...pending]) {
  assert.ok(typeof item.id === 'string' && typeof item.category === 'string');
  if ('links' in item) assert.ok(Array.isArray(item.links));
  assert.ok(Object.keys(item).every(k => fields.includes(k)));
  assert.ok(Object.hasOwn(groups, item.category));
  assert.ok(/^[a-z][a-z0-9-]+$/.test(item.id) && !ids.has(item.id), 'Invalid or reserved entry ID');
  ids.add(item.id);
  for (const [locale,title] of [['zh',item.title],['en',item.titleEn]]) {
    const key = locale + checkText(title,120);
    assert.ok(!titles.has(key), 'Duplicate title');
    titles.add(key);
  }
  if ('expiresAt' in item) {
    assert.ok(typeof item.expiresAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(item.expiresAt)
      && Number.isFinite(Date.parse(item.expiresAt)), 'Expected a timestamp with timezone');
  }
  if ('blurb' in item || 'blurbEn' in item) {
    checkText(item.blurb,90);
    checkText(item.blurbEn,130);
  }
  for (const link of [item, ...(item.links || [])]) {
    if (link !== item) assert.deepEqual(Object.keys(link).sort(), ['platform','url']);
    checkText(link.platform,36);
    assert.ok(/^[\w .-]{1,36}$/.test(link.platform));
    checkURL(link.url);
  }
  if ('urlEn' in item) checkURL(item.urlEn);
  if (item.expiresAt && Date.parse(item.expiresAt) <= now) {
    assert.ok(!pending.includes(item), 'A proposed link has already expired');
    expired.push(item);
  } else items.push(item);
}
const platforms = new Set(items.flatMap(item => [item.platform, ...(item.links || []).map(l => l.platform)]));
const canonical = 'https://psyverse.fun/studio';
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pair = (zh,en) => `<span lang="zh-CN">${esc(zh)}</span><span lang="en">${esc(en)}</span>`;
const names = (zh,en) => `<span lang="zh-CN" itemprop="name">${esc(zh)}</span><span lang="en" itemprop="alternateName">${esc(en)}</span>`;
const source = (p,label=pair) => p === 'BlueFruit' ? label('蓝果短剧',p) : esc(p);
const anchor = ({url,platform},body,lang='') => `<a data-source="${platform}" href="${esc(url)}" itemprop="url"${lang ? ` lang="${lang}" hreflang="${lang}"` : ''} target="_blank" rel="noopener noreferrer">${body}<i aria-hidden="true">↗</i></a>`;
function entry(item, index) {
  const until = item.expiresAt && new Date(item.expiresAt).toISOString().slice(0,16).replace('T',' ');
  // Give each translation a crawlable, titled link, while counting the work once.
  const mainLink = (lang = '') => {
    const label = (zh, en) => lang ? esc(lang === 'en' ? en : zh) : pair(zh,en);
    const line = item.blurb ? `<small>${label(item.blurb,item.blurbEn)}</small>` : '';
    const expiry = until ? `<small>${label('有效期至','Expires')} <time datetime="${item.expiresAt}">${until} UTC</time></small>` : '';
    const title = lang ? `<strong itemprop="${lang === 'en' ? 'alternateName' : 'name'}">${label(item.title,item.titleEn)}</strong>`
      : `<strong>${names(item.title,item.titleEn)}</strong>`;
    const body = `<b>${source(item.platform,label)}</b>${title}${line}${expiry}`;
    return anchor({url:lang === 'en' ? item.urlEn : item.url, platform:item.platform},body,lang);
  };
  const main = item.urlEn ? mainLink('zh-CN') + mainLink('en') : mainLink();
  const also = (item.links || []).map(l => anchor(l, source(l.platform))).join('');
  return `<li id="${item.id}" itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem" itemid="${canonical}#${item.id}"${item.expiresAt ? ` data-until="${Date.parse(item.expiresAt)}"` : ''}><meta itemprop="position" content="${index+1}">${main}${also ? `<div class="also">${pair('另见','Also on')} ${also}</div>` : ''}</li>`;
}
const nav = [], sections = [], categories = [];
for (const [id, labels] of Object.entries(groups)) {
  const rows = items.filter(item => item.category === id);
  assert.ok(rows.length, id);
  const n = String(nav.length + 1).padStart(2,'0');
  categories.push({
    '@type':'ListItem', position:categories.length+1,
    name:labels[0], alternateName:labels[1], url:canonical+'#'+id, item:{'@id':canonical+'#'+id}
  });
  nav.push(`<a href="#${id}">${pair(...labels)}<small>${rows.length}</small></a>`);
  const legacy = Object.keys(archived).filter(key => archived[key] === id)
    .map(key => `<span class="legacy" id="${key}"></span>`).join('');
  const retired = expired.filter(item => item.category === id)
    .map(item => `<span class="legacy" id="${item.id}" data-expired></span>`).join('');
  // Mark up the visible source links directly instead of repeating the full catalog in JSON.
  sections.push(`<section id="${id}" aria-labelledby="name-${id}" itemscope itemtype="https://schema.org/ItemList" itemid="${canonical}#${id}">
${legacy}${retired}<header><h2 id="name-${id}"><em>${n}</em>${names(...labels)}</h2><a class="more" href="#${id}" hidden>${pair('查看全部','See all')} <span aria-hidden="true">→</span></a></header>
<ul>
${rows.map(entry).join('\n')}
</ul>
</section>`);
}
// Each category's identifier points to its native ItemList in the document.
const collection = {
  '@context':'https://schema.org', '@type':'CollectionPage', '@id':canonical+'#page',
  name:'Psyverse Studio · 跨平台作品目录', alternateName:'Psyverse Studio · Work Directory',
  url:canonical, inLanguage:['zh-CN','en'], image:'https://psyverse.fun/og.png',
  description:'按类别和平台浏览 Psyverse 的短剧、播客、游戏、文章、工具和创作者主页。点击条目前往原站。Explore Psyverse works and channels on their original platforms.',
  isPartOf:{'@id':'https://psyverse.fun/#website'},
  publisher:{'@id':'https://psyverse.fun/#organization'},
  breadcrumb:{'@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Psyverse',item:'https://psyverse.fun/'},
    {'@type':'ListItem',position:2,name:'Psyverse Studio',item:canonical}
  ]},
  relatedLink:'https://psyverse.fun/shot-checker',
  mainEntity:{'@type':'ItemList',name:'作品类别 · Categories',numberOfItems:categories.length,itemListElement:categories}
};
const regions = {
  collection: `<script type="application/ld+json">
${JSON.stringify(collection,null,2).replaceAll('<','\\u003c')}
</script>`,
  stats: pair(`${items.length} 个条目，来自 ${platforms.size} 个来源`,`${items.length} entries from ${platforms.size} sources`),
  options: [...platforms].sort((a,b) => a.localeCompare(b,'en')).map(p =>
    `<option value="${p}">${p === 'BlueFruit' ? '蓝果短剧 · BlueFruit' : p}</option>`).join('\n'),
  groups: nav.join('\n'),
  entries: sections.join('\n')
};
const path = file('../studio.html');
let html = readFileSync(path,'utf8');
for (const [key, value] of Object.entries(regions)) {
  const start = `<!-- ${key} -->`, end = `<!-- /${key} -->`;
  assert.equal(html.split(start).length,2);
  assert.equal(html.split(end).length,2);
  html = html.split(start)[0] + start + '\n' + value + '\n' + end + html.split(end)[1];
}
assert.ok(!/file:\/\/|\/Users\/|\.codex\/|\.gemini\/|assets\/studio|<(video|audio|iframe|object|embed|template)\b/i.test(html));
const folder = file('../assets/studio/');
assert.ok(!existsSync(folder) || !readdirSync(folder).length,'Keep works on their original platforms');
const anchors = [...html.matchAll(/<[a-z][^<>]*?\sid\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)].map(m => m[1] || m[2] || m[3]);
assert.equal(new Set(anchors).size, anchors.length, 'Duplicate HTML anchor');
const anchorSet = new Set(anchors);
for (const item of expired) assert.ok(anchorSet.has(item.id), 'Missing expired link destination');
for (const [,target] of html.matchAll(/<a [^>]*href="#([^"]+)"/g)) {
  assert.ok(anchorSet.has(target), 'Unknown Studio destination: ' + target);
}
assert.equal([...html.matchAll(/<li id="/g)].length, items.length);
const itemIds = [...html.matchAll(/\sitemid="([^"]+)"/g)].map(m => m[1]);
const visibleIds = [...Object.keys(groups), ...items.map(item => item.id)];
assert.deepEqual(itemIds.sort(), visibleIds.map(id => canonical + '#' + id).sort(), 'Every category and live entry needs its own citation URL');
const links = [...html.matchAll(/<a data-source="[^"]+" href="([^"]+)"/g)].map(m=>m[1]);
const expected = items.flatMap(item=>[item.url, ...(item.urlEn ? [item.urlEn] : []), ...(item.links || []).map(l=>l.url)]);
assert.ok(expected.includes(collection.relatedLink), 'Related tool must be listed in the live directory');
assert.deepEqual(links.sort(),expected.map(esc).sort(), 'Every original, translation and alternate source needs a native link');
if (checking) console.log(`Dry run for ${pending.length} reviewed entries. No writes or requests.`);
else if (args[0] === '--write') writeFileSync(path,html);
else assert.ok(html === readFileSync(path,'utf8'), 'Stale directory. Run node scripts/studio.mjs --write');
console.log(`Studio: ${items.length} entries, ${platforms.size} sources, ${links.length} distinct links, ${expired.length} expired`);
