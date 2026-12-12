'use strict';

const scope = new URL(self.registration.scope);
const cachePrefix = 'parklibre-shell:'+scope.pathname+':';
const cacheName = cachePrefix+'v077';
const shell = [
 './','./index.html','./favicon.ico','./data-policy.js','./parking-model.js','./static-data.js','./offline-map.js',
 './sources.html','./vendor/leaflet.js','./vendor/leaflet.css','./vendor/leaflet.markercluster.js',
 './vendor/MarkerCluster.css','./vendor/MarkerCluster.Default.css',
 './vendor/images/layers.png','./vendor/images/layers-2x.png','./vendor/images/marker-icon.png',
 './vendor/images/marker-icon-2x.png','./vendor/images/marker-shadow.png'
];
const shellUrls = new Set(shell.map(file=>new URL(file,scope).href));

self.addEventListener('install',event=>{
 event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(
  [...shellUrls].map(url=>new Request(url,{cache:'reload'}))
 )));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys()){
   if(key.startsWith(cachePrefix) && key!==cacheName) await caches.delete(key);
  }
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const {request}=event;
 if(request.method!=='GET' || !shellUrls.has(request.url)) return;
 // Keep the installed shell coherent offline and let a rollback win as soon as the network responds.
 const savedShell=async()=>{
  const cache=await caches.open(cacheName);
  const saved=await cache.match(request);
  if(!saved || request.mode!=='navigate') return saved || Response.error();
  const headers=new Headers(saved.headers);
  headers.append('Server-Timing','parklibre-offline-shell');
  return new Response(saved.body,{status:saved.status,statusText:saved.statusText,headers});
 };
 event.respondWith(self.navigator.onLine===false ? savedShell() : fetch(request).catch(savedShell));
});
