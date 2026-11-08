// Cache only this public offline notice. Never cache account pages, API data or photos.
const OFFLINE_CACHE='moc-public-offline-v1';
const offlineURL=new URL('./offline.html',self.location.href).href;
self.addEventListener('install',event=>{event.waitUntil(caches.open(OFFLINE_CACHE).then(cache=>cache.add(new Request(offlineURL,{cache:'reload'}))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim());});
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith(fetch(event.request).catch(async()=>await caches.match(offlineURL)||Response.error()));
});
