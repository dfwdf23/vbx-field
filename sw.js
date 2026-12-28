'use strict';
// 인터넷이 없어도 열리게 앱 파일만 휴대폰에 담아 둔다(대장·사진은 여기에 담지 않는다). 파일이 바뀌면 VER 도 바뀐다(tools/phoneapp.sh).
const VER = '3dac3acb4466', FILES = ['./', 'index.html', 'm.css', 'jsqr.js', 'vault.js', 'draw.js', 'm.js', 'app.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open('vbx-' + VER).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('vbx-') && k !== 'vbx-' + VER).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.open('vbx-' + VER).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
