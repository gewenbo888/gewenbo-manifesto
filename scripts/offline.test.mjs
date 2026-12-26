// Exercise the public reader with an isolated, in-memory service worker cache.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const origin = 'https://psyverse.fun';
const read = path => readFileSync(new URL('..' + path, import.meta.url), 'utf8');

function worker(network) {
  const events = {};
  const copies = new Map();
  const deleted = [];
  const cache = {
    match: key => copies.get(key)?.clone(),
    put: (key, value) => copies.set(key, value),
    delete: key => copies.delete(key)
  };
  runInNewContext(read('/read-sw.js'), {
    self: {location: {origin}, clients: {claim: async () => {}}, addEventListener: (key, fn) => { events[key] = fn; }},
    caches: {open: async () => cache, delete: async key => deleted.push(key)}, fetch: network,
    URL, Response, Headers, AbortSignal, setTimeout, clearTimeout
  });
  return {events, copies, deleted};
}

function page(body, age = 0) {
  const response = new Response(body, {headers: {
    'Content-Type': 'text/html', Date: new Date(Date.now() - age).toUTCString()
  }});
  Object.defineProperty(response, 'type', {value: 'basic'});
  return response;
}

async function navigate(events, path) {
  let reply;
  const work = [];
  events.fetch({
    request: {url: origin + path, method: 'GET', headers: new Headers(), mode: 'navigate'},
    waitUntil: task => work.push(task),
    respondWith: result => { reply = result; }
  });
  await Promise.all(work);
  return reply;
}

test('install limits concurrency, tolerates a missing asset and saves real pages', async () => {
  let active = 0, peak = 0;
  const {events, copies} = worker(async path => {
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    if (path === '/edition.css') throw new Error('offline');
    if (path === '/' || path === '/studio') return page(read(path === '/' ? '/index.html' : '/studio.html'));
    return new Response('', {status: 404});
  });
  let task;
  events.install({waitUntil: p => { task = p; }});
  await task;
  assert.ok(peak <= 3);
  assert.deepEqual([...copies.keys()].sort(), ['/', '/studio']);
});

test('the old reading cache is retired without touching unrelated caches', async () => {
  const {events, deleted} = worker();
  let task;
  events.activate({waitUntil: p => { task = p; }});
  await task;
  assert.deepEqual(deleted, ['psyverse-reading-v1']);
});

test('fallback is labelled, expires, and never hides a deletion', async () => {
  let status = 503;
  const {events, copies} = worker(async () => new Response('online', {status}));
  copies.set('/', page(read('/index.html')));
  const copy = await navigate(events, '/');
  assert.equal(copy.headers.get('X-Psyverse-Reading-Copy'), '1');
  const html = await copy.text();
  assert.match(html, /Saved copy/);
  assert.doesNotMatch(html, /tracker\.js/);
  copies.set('/', page('stale', 8 * 86400000));
  assert.equal((await navigate(events, '/')).status, 503);
  assert.ok(!copies.has('/'));
  copies.set('/', page('removed'));
  status = 404;
  assert.equal((await navigate(events, '/')).status, 404);
  assert.ok(!copies.has('/'));
});

test('checkout, account data, crawlers and parameterized pages bypass reading copies', async () => {
  const {events} = worker(() => assert.fail('unexpected intercept'));
  for (const path of ['/payment', '/payment.json', '/pay', '/atlas', '/?lang=en', '/studio?draft',
    '/robots.txt', '/sitemap.xml', '/llms.txt', '/llms-full.txt', '/api/stats']) {
    assert.equal(await navigate(events, path), undefined, path);
  }
});
