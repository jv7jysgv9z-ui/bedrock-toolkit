/* The old Bedrock Toolkit offline copy. The site is now Hotbar Tools at https://hotbar-tools.pages.dev: this empties the old
   offline caches, removes itself and reloads open pages, which then forward to the new address. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{ e.waitUntil((async()=>{
  for(const k of await caches.keys()) await caches.delete(k);
  await self.clients.claim();
  await self.registration.unregister();
  for(const c of await self.clients.matchAll({type:'window'})){ try{ c.navigate(c.url); }catch(err){} }
})()); });
