// scripts/build-offline.mjs prepends the versioned asset list at build time.
const scope = self.registration.scope
const prefix = 'gh900-study:' + scope + ':'
const cacheName = prefix + precache.version

self.addEventListener('install', event => {
  const requests = precache.urls.map(path => new Request(new URL(path, scope), { cache: 'reload' }))
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)))
})

// Let open tabs finish their quizzes with the previous version. Other Pages
// sites on this origin have independent caches, which must not be removed.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    // Only this build's static files are in this cache. Module requests can
    // carry Origin even when the install request omitted it (Vary: Origin).
    return await cache.match(request, { ignoreSearch: true, ignoreVary: true }) ?? fetch(request)
  })())
})
