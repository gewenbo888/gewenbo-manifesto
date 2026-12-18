// Edit the reviewed metadata in studio-links.json, then run node scripts/studio.mjs --write.
// Only the static HTML goes live. This script never fetches content or publishes.
import assert from 'node:assert/strict';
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
const items = JSON.parse(readFileSync(file('studio-links.json'), 'utf8'));
const platforms = new Set(), addresses = new Set(), titles = new Set(), ids = new Set(Object.keys(groups));
const fields = ['id','category','platform','title','titleEn','url','urlEn','links','blurb','blurbEn','expiresAt'];
function checkURL(value) {
  const u = new URL(value);
  assert.ok(u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash);
  assert.ok(/^[\w-]+(\.[\w-]+)*\.[a-z]{2,}$/.test(u.hostname) && !/\.(local|internal|localhost)$/.test(u.hostname));
  assert.ok(!u.search || (u.hostname === 'www.youtube.com' && /^\?(v|list|playlist_id)=[\w-]+$/.test(u.search)), value);
  assert.ok(!/\/(studio|assets|admin|login|edit|private|drafts?)(\/|$)|\.(mp[34]|mov|webm|wav|zip|pdf|png|jpe?g)$/i.test(u.pathname),value);
  const key = u.href.replace(/\/$/, '');
  assert.ok(!addresses.has(key), 'Duplicate original: ' + key);
  addresses.add(key);
}
for (const item of items) {
  assert.ok(Object.keys(item).every(k => fields.includes(k)));
  assert.ok(Object.hasOwn(groups, item.category));
  assert.ok(/^[a-z][a-z0-9-]+$/.test(item.id) && !ids.has(item.id), item.id);
  ids.add(item.id);
  for (const [locale,title] of [['zh',item.title],['en',item.titleEn]]) {
    const key = locale + title.normalize('NFKC').trim().toLowerCase();
    assert.ok(title && title.length <= 120 && !titles.has(key), title);
    titles.add(key);
  }
  if (item.expiresAt) assert.ok(Number.isFinite(Date.parse(item.expiresAt)));
  if (item.blurb || item.blurbEn) assert.ok(item.blurb?.length <= 90 && item.blurbEn?.length <= 130);
  for (const link of [item, ...(item.links || [])]) {
    if (link !== item) assert.deepEqual(Object.keys(link).sort(), ['platform','url']);
    assert.ok(/^[\w .-]{1,36}$/.test(link.platform));
    platforms.add(link.platform);
    checkURL(link.url);
  }
  if (item.urlEn) checkURL(item.urlEn);
}
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pair = (zh,en) => `<span lang="zh-CN">${esc(zh)}</span><span lang="en">${esc(en)}</span>`;
const source = p => p === 'BlueFruit' ? pair('蓝果短剧',p) : esc(p);
const anchor = ({url,urlEn,platform},body) => `<a data-source="${platform}" href="${esc(url)}"${urlEn ? ` data-en="${esc(urlEn)}"` : ''} target="_blank" rel="noopener noreferrer">${body}<i aria-hidden="true">↗</i></a>`;
function entry(item) {
  const line = item.blurb ? `<small>${pair(item.blurb,item.blurbEn)}</small>` : '';
  const main = anchor(item, `<b>${source(item.platform)}</b><strong>${pair(item.title,item.titleEn)}</strong>${line}`);
  const also = (item.links || []).map(l => anchor(l, source(l.platform))).join('');
  return `<li id="${item.id}"${item.expiresAt ? ` data-until="${Date.parse(item.expiresAt)}"` : ''}>${main}${also ? `<div class="also">${pair('另见','Also on')} ${also}</div>` : ''}</li>`;
}
const nav = [], sections = [];
for (const [id, names] of Object.entries(groups)) {
  const rows = items.filter(item => item.category === id);
  assert.ok(rows.length, id);
  const n = String(nav.length + 1).padStart(2,'0');
  nav.push(`<a href="#${id}">${pair(...names)}<small>${rows.length}</small></a>`);
  sections.push(`<section id="${id}" aria-labelledby="name-${id}">
<header><h2 id="name-${id}"><em>${n}</em>${pair(...names)}</h2><a class="more" href="#${id}" hidden>${pair('查看全部','See all')} <span aria-hidden="true">→</span></a></header>
<ul>
${rows.map(entry).join('\n')}
</ul>
</section>`);
}
const regions = {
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
assert.ok(addresses.has('https://psyverse.fun/shot-checker'));
assert.equal([...html.matchAll(/<li id="/g)].length, items.length);
if (process.argv.includes('--write')) writeFileSync(path,html);
else assert.ok(html === readFileSync(path,'utf8'), 'Stale directory. Run node scripts/studio.mjs --write');
console.log(`Studio: ${items.length} entries, ${platforms.size} sources, ${addresses.size} distinct links`);
