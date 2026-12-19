/* CepatKirim tracking PWA — service worker.
   Roles: (1) offline-capable shell so the lure survives flaky mobile data,
   (2) re-engagement notifications so the parcel lingers on the home screen
   even after the seller closes the tab. */
var CACHE = 'cepatkirim-v1';
var ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        return hit || caches.match('./index.html');
      });
    })
  );
});

/* Re-engagement: fire a nudge notification if the page asked for it and
   permission was granted. Keeps the "paket menunggu" story alive. */
self.addEventListener('message', function (e) {
  if (!e.data || e.data.type !== 'CK_NUDGE') return;
  self.registration.showNotification(e.data.title || 'CepatKirim', {
    body: e.data.body || 'Paket Anda menunggu konfirmasi alamat.',
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: 'ck-nudge',
    data: { url: './?source=nudge' }
  });
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf(self.location.origin) === 0) return list[i].focus();
      }
      return clients.openWindow('./?source=nudge');
    })
  );
});
