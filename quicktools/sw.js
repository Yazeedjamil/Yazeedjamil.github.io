// Quick Tools remote - the service worker (PLAN Section 38 D20). It keeps the page itself (the shell) so the page
// opens without a connection and says so; it never touches a call to the server (another origin) and never queues
// anything. A new version is a new cache name: the next open installs it and drops the old one.
'use strict';
var VERSION = 'qt-remote-0.28.0-test-sets-13';   // the number is also index.html's ?v= of app.css and app.js: change them together. (13): the browser's own kept copies of the page's files are never used unasked, and an open page takes a new version by itself; (12): models at once in the run's headline; (11): calmer headlines; (10): the header with its pages and the theme as an icon; (9) the picker's Back; (8): Export moves to the run page at once, the run page follows the run (state line, bar, times), the new look, two areas on a wide window, the OneDrive folder; PLAN 40.24 item 142 (7): a folder chosen for one run, the picker, the run says its background Revit is starting; PLAN 40.24 item 107: the export set page; (2) the sets table at phone width, "Partly exported"; (3) the history's When on two lines; (4) part 3a: a sign-out the server did not hear said plainly, the sign-in limits' waits in hours and minutes; (5) part 3b: a stopped run reads Stopped, set_running, one line for a wrong code; (6) part 3c: a refusal shows its plain line only, no code word
var SHELL = [
  './', './index.html', './app.css', './app.js', './config.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png',
  './fonts/Manrope-400.woff', './fonts/Manrope-600.woff', './fonts/Manrope-800.woff', './fonts/IBMPlexMono-400.woff'
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // the server's calls go straight to the network
  // The shell: the network first (a fresh page when online), the kept copy when not. 'no-cache' asks the site each time whether the file
  // changed: without it the browser may answer from its own cache for hours, and a new page ran with the old styles and code.
  event.respondWith(fetch(req, { cache: 'no-cache' }).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(VERSION).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error());
    });
  }));
});
