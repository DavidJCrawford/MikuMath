// Offline support: network first for fresh updates, cache fallback when offline.
// Every GitHub Pages site of this account shares one origin, and so one set of caches (the old /Mathu/
// site included). Name ours with a prefix and only ever delete our own old versions.
const PREFIX = 'mikumath-';
const CACHE = PREFIX + 'v1';
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/store.js', 'js/game.js', 'js/learn.js', 'js/sound.js', 'js/skills.js', 'js/facts.js', 'js/util.js', 'js/visuals.js', 'js/songs.js', 'js/characters.js', 'js/arcade.js', 'js/cruiser.js', 'js/device.js', 'js/gen/q.js', 'js/gen/y5.js', 'js/gen/y6.js', 'js/gen/y7.js', 'js/gen/y8.js', 'js/gen/y9.js', 'assets/chars/miku-face.webp', 'assets/chars/haru-face.webp', 'assets/chars/yuki-face.webp', 'assets/chars/kenji-face.webp', 'assets/chars/suki-face.webp', 'assets/chars/ryo-face.webp', 'assets/chars/lyra-face.webp', 'assets/chars/jun-face.webp', 'assets/chars/zuzu-face.webp', 'assets/chars/dex-face.webp', 'assets/chars/dex.webp', 'assets/chars/haru.webp', 'assets/chars/jun.webp', 'assets/chars/kenji.webp', 'assets/chars/lyra.webp', 'assets/chars/miku.webp', 'assets/chars/ryo.webp', 'assets/chars/suki.webp', 'assets/chars/yuki.webp', 'assets/chars/zuzu.webp', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// On a slow network, use the cached copy after this long (patchy school or home Wi-Fi). With nothing
// cached yet (the very first visit) it keeps waiting for the network instead.
const NETWORK_WAIT = 4000;

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const req = e.request;
  const cached = () => caches.match(req).then((m) => m || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
  // Revalidate with the server each time so a new release never mixes fresh and stale files.
  const net = fetch(new URL(req.url).origin === location.origin ? req.url : req, { cache: 'no-cache' }).then((res) => {
    // Only keep good answers: a 404 or a server error mid-deploy must not replace a working copy.
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  });
  net.catch(() => {});
  const fresh = net.then((res) => (res.ok ? res : cached().then((m) => m || res)));
  const slow = new Promise((r) => setTimeout(r, NETWORK_WAIT)).then(cached).then((m) => m || fresh);
  e.respondWith(Promise.race([fresh, slow]).catch(() => cached().then((m) => m || Response.error())));
});
