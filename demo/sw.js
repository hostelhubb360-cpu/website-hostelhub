/* Hostel Hub360 service worker: caches the app shell so it opens fast and offline.
   Data from Supabase is never cached. Bump VERSION when you change files. */
const VERSION = 'hh360-demo-v18';
const SHELL = ['./', 'index.html', 'config.js', 'css/app.css', 'fonts/archivo-wdth.woff2', 'fonts/inter.woff2',
  'vendor/supabase.js', 'js/util.js', 'js/i18n.js', 'js/art.js', 'js/api-demo.js', 'js/api-supabase.js', 'js/ui.js',
  'js/views-public.js', 'js/views-auth.js', 'js/views-account.js', 'js/views-team.js', 'js/app.js',
  'favicon.svg', 'img/topo.svg', 'img/topo-light.svg', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/_vercel/')) return; // Supabase & others: network only
  // network first (so updates show up), cache as fallback
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
