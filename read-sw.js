// Degrade to a recent public reading copy only on repeat visits.
// Keep payment, diagnostics, analytics, query strings and other sites out.
const CACHE = 'psyverse-reading-v1';
const pages = new Set(['/', '/studio']);
const assets = new Set([
  '/edition.css', '/chapter-restoration.css', '/society.css',
  '/edition.js', '/worldview.js', '/hero-motion.js', '/triangle-field.js',
  '/assets/brand/favicon.svg', '/assets/brand/psyverse-mark.svg',
  '/assets/potential-night.webp', '/assets/celestial-landscape.webp', '/assets/identity-worlds.webp', '/assets/orbital-mesh.svg'
]);
const marker = '<!-- reading-copy -->';
const day = 86400000;

async function remember(path, response) {
  if (response.status !== 200 || response.redirected || response.type !== 'basic' ||
      /private|no-store/i.test(response.headers.get('Cache-Control') || '') ||
      response.headers.has('Content-Range')) return;
  const type = response.headers.get('Content-Type') || '';
  const html = pages.has(path);
  const expected = html ? 'text/html' : path.endsWith('.css') ? 'text/css' :
    path.endsWith('.js') ? 'javascript' : 'image/';
  if (!type.includes(expected)) return;
  if (html) {
    const source = await response.clone().text();
    if (!source.includes(marker) || !source.includes(path === '/' ? 'id="book-title"' : 'id="archive"')) return;
  }
  const cache = await caches.open(CACHE);
  await cache.put(path, response);
}

self.addEventListener('install', event => {
  // Use the browser's HTTP cache where possible. An unavailable file must not
  // make the rest of the reading copy unusable.
  event.waitUntil(Promise.allSettled([...pages, ...assets].map(async path => {
    const response = await fetch(path, { cache: 'force-cache', credentials: 'omit',
      redirect: 'error', signal: AbortSignal.timeout(8000) });
    await remember(path, response);
  })));
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function recent(path) {
  const cache = await caches.open(CACHE);
  const entry = await cache.match(path);
  if (!entry) return;
  const age = Date.now() - Date.parse(entry.headers.get('Date'));
  if (Number.isFinite(age) && age >= -day && age < 7 * day) return entry;
  await cache.delete(path);
}

async function readingCopy(path, cached) {
  if (!pages.has(path)) return cached;
  const stamp = new Date(cached.headers.get('Date')).toISOString().slice(0, 16).replace('T', ' ');
  const banner = '<aside role="status" style="position:relative;top:var(--header-height,0px);z-index:10;padding:12px;background:#fff3d5;color:#243934;text-align:center;font:15px/1.6 system-ui">' +
    '连接暂时不可用 · Saved copy · ' + stamp + ' UTC · ' +
    '<a style="color:inherit;text-decoration:underline" href="' + path + '">重试 / Retry</a> · ' +
    '<a style="color:inherit;text-decoration:underline" href="https://manifesto.psyverse.fun' + path + '">备用入口 / Mirror</a></aside>';
  const html = (await cached.text()).replace(marker, banner)
    .replace(/<!-- online only -->[\s\S]*?<!-- end online -->/g, '');
  const headers = new Headers(cached.headers);
  for (const key of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) headers.delete(key);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Psyverse-Reading-Copy', '1');
  return new Response(html, { headers });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  const path = url.pathname;
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.search ||
      req.cache === 'no-store' || req.headers.has('Range') || req.headers.has('Authorization')) return;
  if (pages.has(path)) {
    if (req.mode !== 'navigate') return;
  } else if (!assets.has(path) || !['style','script','image'].includes(req.destination)) return;

  // Network first. Never replace a 4xx, redirect or a fresh online response with stale content.
  const saved = recent(path).catch(() => undefined);
  const online = fetch(req);
  event.waitUntil(online.then(response => {
    if (response.status === 404 || response.status === 410) {
      return caches.open(CACHE).then(cache => cache.delete(path));
    }
    if (response.status === 200) return remember(path, response.clone());
  }).catch(() => {}));
  event.respondWith((async () => {
    let timer;
    try {
      const timeout = new Promise(resolve => {
        timer = setTimeout(() => resolve(saved.then(entry => entry ? readingCopy(path, entry) : online)), 4500);
      });
      const response = await Promise.race([online, timeout]);
      if (response.status < 500) return response;
      const cached = await saved;
      return cached ? readingCopy(path, cached) : response;
    } catch (error) {
      const cached = await saved;
      if (cached) return readingCopy(path, cached);
      throw error;
    } finally { clearTimeout(timer); }
  })());
});
