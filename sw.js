/* ろかぽり：ホーム画面に追加したときの動き
   いつもネットを優先して最新を出し、つながらないときだけ、前に開いた画面を出します。 */
const C="locapoli-v1";
const CORE=["kokumin/my/","kokumin/my/tasks.js","kokumin/news.js","kokumin/data.js","kokumin/fol.js","kokumin/icons.js","kokumin/kit/elections.js","assets/site.css","assets/icon-192.png"];
self.addEventListener("install",e=>{
  e.waitUntil(caches.open(C).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})))));
  self.skipWaiting();
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("locapoli-")&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  const u=new URL(r.url),scope=new URL(self.registration.scope);
  if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
  e.respondWith(
    fetch(r).then(res=>{
      if(res&&res.ok&&res.type==="basic"){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp)).catch(()=>{})}
      return res;
    }).catch(async()=>{
      const m=await caches.match(r,{ignoreSearch:r.mode==="navigate"});
      if(m)return m;
      if(r.mode==="navigate"){const h=await caches.match(new URL("kokumin/my/",self.registration.scope).href);if(h)return h}
      return Response.error();
    })
  );
});
