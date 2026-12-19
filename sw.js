const CACHE='ruh-yasmin-retired-v23';

self.addEventListener('install',event=>{self.skipWaiting();});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('ruh-yasmin-')).map(k=>caches.delete(k)));
    await self.clients.claim();
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    await self.registration.unregister();
    await Promise.all(clients.map(client=>client.navigate(client.url).catch(()=>{})));
  })());
});

self.addEventListener('fetch',()=>{});
