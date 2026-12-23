/* Bedrock Toolkit service worker, written by build_public.py. Keeps the site working offline:
   pages and files come from the network when it's there (so updates show up straight away) and from the
   cache when it isn't. Fonts are kept once and reused. */
const VERSION='bt-ab2fae951e';
const FONTS='bt-fonts';
const PRECACHE=["./", "favicon.svg", "manifest.webmanifest", "icon-192.png", "farms", "world"];
async function clean(r){ if(!r.redirected) return r; return new Response(await r.arrayBuffer(),{status:200,statusText:'OK',headers:r.headers}); }
self.addEventListener('install',e=>{ e.waitUntil((async()=>{
  const c=await caches.open(VERSION);
  await Promise.all(PRECACHE.map(async u=>{ try{ const r=await fetch(u,{cache:'no-cache'}); if(r.ok) await c.put(u,await clean(r)); }catch(err){} }));
  await self.skipWaiting();
})()); });
self.addEventListener('activate',e=>{ e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k!==VERSION&&k!==FONTS) await caches.delete(k);
  await self.clients.claim();
})()); });
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const u=new URL(req.url);
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith((async()=>{ const c=await caches.open(FONTS); const hit=await c.match(req); if(hit) return hit;
      try{ const r=await fetch(req); if(r.ok) c.put(req,r.clone()); return r; }catch(err){ return Response.error(); } })());
    return;
  }
  if(u.origin!==self.location.origin) return;
  e.respondWith((async()=>{ const c=await caches.open(VERSION);
    try{ const r=await fetch(req); if(r.ok&&r.type==='basic') c.put(req,await clean(r.clone())); return r; }
    catch(err){ const hit=await c.match(req,{ignoreSearch:true}); if(hit) return hit;
      if(req.mode==='navigate'){ const home=await c.match('./'); if(home) return home; }
      return Response.error(); } })());
});
